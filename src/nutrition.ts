// Motor de metas nutricionais. Funções puras: nenhuma IA entra aqui.
// Toda conta (energia, macros, travas de segurança) é determinística e testável.

export type Sex = 'F' | 'M'
export type ActivityLevel = 'sedentario' | 'leve' | 'moderado' | 'intenso'
export type CarbMode = 'moderado' | 'low' | 'keto'
export type HealthFlag =
  | 'diabetes'
  | 'hipertensao'
  | 'doenca_renal'
  | 'doenca_hepatica'
  | 'gestante_lactante'
  | 'historico_transtorno_alimentar'

export interface Profile {
  id: string
  name: string
  updatedAt: number // base da sincronização futura (última alteração vence)
  sex?: Sex
  age?: number
  heightCm?: number
  weightKg?: number
  targetWeightKg?: number
  weeksToGoal?: number
  activity?: ActivityLevel
  carbMode: CarbMode
  flags: HealthFlag[]
  allergies: string[]
  dislikes?: string[] // grupos de alimentos de que a pessoa não gosta (ids de DISLIKE_GROUPS)
  lactoseFree?: boolean // usa versões sem lactose de leite, queijos, iogurte e manteiga
  mealsPerDay: number
}

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentario: 1.2,
  leve: 1.375,
  moderado: 1.55,
  intenso: 1.725,
}

export const KCAL_PER_KG_FAT = 7700
const MAX_DEFICIT_PCT = 0.25 // nunca mais de 25% abaixo do gasto
const DEFAULT_DEFICIT_PCT = 0.2 // sem meta/prazo definidos
const MAX_WEEKLY_LOSS_PCT = 0.01 // até 1% do peso por semana
const KCAL_FLOOR: Record<Sex, number> = { F: 1200, M: 1500 }
const PROTEIN_G_PER_KG = 1.6 // preserva massa magra em déficit e low carb
const FIBER_G = 25

export interface Targets {
  bmr: number
  tdee: number
  kcal: number
  deficitKcal: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
  weeklyLossKg: number
}

export type PlanResult =
  | { status: 'incomplete'; missing: string[]; warnings: string[] }
  | { status: 'blocked'; reasons: string[]; warnings: string[] }
  | { status: 'ok'; targets: Targets; warnings: string[] }

const round = (n: number, step = 1) => Math.round(n / step) * step
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Mifflin-St Jeor */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'M' ? 5 : -161)
}

export function missingFields(p: Profile): string[] {
  const m: string[] = []
  if (!p.sex) m.push('sexo')
  if (!p.age) m.push('idade')
  if (!p.heightCm) m.push('altura')
  if (!p.weightKg) m.push('peso atual')
  if (!p.activity) m.push('nível de atividade')
  return m
}

/** Travas que impedem o app de prescrever. Nesses casos, só um profissional. */
export function blockReasons(p: Profile): string[] {
  const r: string[] = []
  if (p.age !== undefined && p.age < 18) r.push('O app não monta plano para menores de 18 anos.')
  if (p.flags.includes('gestante_lactante'))
    r.push('Gestação e amamentação exigem acompanhamento profissional. O app não monta plano de emagrecimento.')
  if (p.flags.includes('historico_transtorno_alimentar'))
    r.push('Com histórico de transtorno alimentar, o plano precisa ser feito com profissional de saúde.')
  return r
}

export function carbWarnings(p: Profile): string[] {
  const w: string[] = []
  const strict = p.carbMode === 'keto' || p.carbMode === 'low'
  if (p.flags.includes('diabetes') && strict)
    w.push('Diabetes: reduzir carboidratos pode exigir ajuste de insulina ou medicação. Converse com seu médico antes de começar.')
  if (p.flags.includes('doenca_renal') && strict)
    w.push('Doença renal: dieta com mais proteína pode ser inadequada. Só siga com orientação médica.')
  if (p.flags.includes('doenca_hepatica') && p.carbMode === 'keto')
    w.push('Doença hepática: dieta cetogênica não é recomendada sem acompanhamento.')
  if (p.flags.includes('hipertensao') && strict)
    w.push('Hipertensão: se usa remédio para pressão, a perda de peso pode exigir reavaliação da dose.')
  if (p.carbMode === 'keto')
    w.push('Modo cetogênico é restritivo. Prefira períodos definidos e reavalie com um profissional.')
  return w
}

export function carbTarget(mode: CarbMode, kcal: number): number {
  switch (mode) {
    case 'keto':
      return clamp(round(kcal * 0.05 / 4, 5), 20, 35) // carboidrato líquido
    case 'low':
      return clamp(round(kcal * 0.12 / 4, 5), 50, 100)
    case 'moderado':
      return clamp(round(kcal * 0.25 / 4, 5), 100, 150)
  }
}

export function computePlan(p: Profile): PlanResult {
  const reasons = blockReasons(p)
  const warnings = carbWarnings(p)
  if (reasons.length) return { status: 'blocked', reasons, warnings }

  const missing = missingFields(p)
  if (missing.length) return { status: 'incomplete', missing, warnings }

  const sex = p.sex!
  const weight = p.weightKg!
  const b = bmr(sex, weight, p.heightCm!, p.age!)
  const tdee = b * ACTIVITY_FACTOR[p.activity!]

  // Déficit: pela meta e prazo, se houver; senão 20%. Sempre limitado.
  let deficit = tdee * DEFAULT_DEFICIT_PCT
  if (p.targetWeightKg && p.weeksToGoal && p.targetWeightKg < weight) {
    const wanted = ((weight - p.targetWeightKg) * KCAL_PER_KG_FAT) / (p.weeksToGoal * 7)
    if (wanted > tdee * MAX_DEFICIT_PCT)
      warnings.push('O prazo escolhido exigiria um déficit agressivo demais. O plano usa o limite seguro, então a meta levará mais tempo.')
    deficit = wanted
  } else if (p.targetWeightKg && p.targetWeightKg >= weight) {
    deficit = 0
    warnings.push('O peso-alvo não é menor que o atual. O plano está em manutenção.')
  }
  deficit = clamp(deficit, 0, tdee * MAX_DEFICIT_PCT)
  // limite de perda semanal (1% do peso)
  const maxByWeekly = (weight * MAX_WEEKLY_LOSS_PCT * KCAL_PER_KG_FAT) / 7
  deficit = Math.min(deficit, maxByWeekly)

  let kcal = tdee - deficit
  if (kcal < KCAL_FLOOR[sex]) {
    kcal = KCAL_FLOOR[sex]
    warnings.push(`O plano foi limitado ao piso de ${KCAL_FLOOR[sex]} kcal/dia. Abaixo disso, só com acompanhamento profissional.`)
  }
  kcal = round(kcal, 10)
  const realDeficit = Math.max(0, tdee - kcal)

  const refWeight = p.targetWeightKg && p.targetWeightKg < weight ? Math.max(p.targetWeightKg, weight * 0.8) : weight
  const proteinG = round(PROTEIN_G_PER_KG * refWeight, 5)
  const carbsG = carbTarget(p.carbMode, kcal)
  const fatKcal = kcal - proteinG * 4 - carbsG * 4
  const fatG = Math.max(0, round(fatKcal / 9, 5))

  if (fatKcal < 0.2 * kcal)
    warnings.push('Gordura ficou abaixo de 20% das calorias. Reveja o peso-alvo ou o modo de carboidrato.')

  return {
    status: 'ok',
    warnings,
    targets: {
      bmr: round(b),
      tdee: round(tdee),
      kcal,
      deficitKcal: round(realDeficit),
      proteinG,
      carbsG,
      fatG,
      fiberG: FIBER_G,
      weeklyLossKg: Math.round(((realDeficit * 7) / KCAL_PER_KG_FAT) * 100) / 100,
    },
  }
}
