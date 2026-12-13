import raw from './foods.json'

// Catálogo baseado na Tabela Brasileira de Composição de Alimentos (TACO, NEPA/Unicamp),
// valores por 100 g. Itens sem dados completos na fonte (ex.: leite, iogurte) ficam de fora
// de propósito: o app não inventa números. Cadastre-os pelo rótulo em "Meus alimentos".

export interface Food {
  id: string
  name: string
  group: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number | null // null = fibra não informada
  custom?: boolean
  liquid?: boolean // medido em ml
  lf?: boolean // versão sem lactose (só nos preparos prontos)
  note?: string // aviso mostrado ao escolher o alimento
}

export interface CustomFood {
  id: string
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number | null
  updatedAt: number
  deleted?: boolean
}

interface RawFood { i: number; n: string; g: string; k: number; p: number; c: number; l: number; f: number | null }

export const CATALOG: Food[] = (raw as unknown as RawFood[]).map(r => ({
  id: 't' + r.i,
  name: r.n,
  group: r.g,
  kcal: r.k,
  protein: r.p,
  carbs: r.c,
  fat: r.l,
  fiber: r.f,
}))

export const customToFood = (c: CustomFood): Food => ({
  id: c.id, name: c.name, group: 'Meus alimentos',
  kcal: c.kcal, protein: c.protein, carbs: c.carbs, fat: c.fat, fiber: c.fiber, custom: true,
})

/** Laticínios (a pessoa "sem lactose" usa a versão sem lactose; macros praticamente iguais). */
export const isDairy = (f: Food): boolean => f.group === 'Leite e derivados' || /^manteiga/i.test(f.name)

// Preparos prontos: composição calculada a partir da TACO (café infusão 10% e açúcar refinado)
// e do valor típico de rótulo do leite integral (a TACO traz o leite sem energia e macros).
type Comp = { k: number; p: number; c: number; l: number }
const CAFE: Comp = { k: 9, p: 0.7, c: 1.5, l: 0.1 } // TACO 471
const ACUCAR: Comp = { k: 387, p: 0.3, c: 99.5, l: 0 } // TACO 494
const LEITE: Comp = { k: 61, p: 3.1, c: 4.6, l: 3.3 } // rótulo típico, leite integral (por 100 ml)
const mix = (parts: [Comp, number][]): Comp => {
  const r = { k: 0, p: 0, c: 0, l: 0 }
  for (const [c, w] of parts) { r.k += c.k * w; r.p += c.p * w; r.c += c.c * w; r.l += c.l * w }
  return { k: Math.round(r.k * 10) / 10, p: Math.round(r.p * 100) / 100, c: Math.round(r.c * 100) / 100, l: Math.round(r.l * 100) / 100 }
}
const NOTE_PREP = 'Estimativa por 100 ml: café coado 10% (TACO), açúcar refinado (TACO, 1 colher de chá = 5 g a cada 100 ml) e leite integral pelo rótulo típico (a TACO não traz as calorias do leite). Se o seu for diferente, cadastre pelo rótulo em “Cadastrar alimento”.'
const prep = (id: string, name: string, c: Comp, lf?: boolean): Food => ({
  id, name, group: 'Preparos prontos (estimativa)', kcal: c.k, protein: c.p, carbs: c.c, fat: c.l, fiber: 0,
  liquid: true, note: NOTE_PREP, ...(lf === undefined ? {} : { lf }),
})
const cafeComLeite = mix([[CAFE, 0.5], [LEITE, 0.5]])
const cafeComLeiteAcucar = mix([[CAFE, 0.475], [LEITE, 0.475], [ACUCAR, 0.05]])
export const PRESETS: Food[] = [
  prep('p_cafe_sa', 'Café coado, sem açúcar', CAFE),
  prep('p_cafe_ca', 'Café coado, com açúcar', mix([[CAFE, 0.95], [ACUCAR, 0.05]])),
  prep('p_cafeleite_sa', 'Café com leite, sem açúcar', cafeComLeite, false),
  prep('p_cafeleite_ca', 'Café com leite, com açúcar', cafeComLeiteAcucar, false),
  prep('p_cafeleite_sl_sa', 'Café com leite sem lactose, sem açúcar', cafeComLeite, true),
  prep('p_cafeleite_sl_ca', 'Café com leite sem lactose, com açúcar', cafeComLeiteAcucar, true),
  prep('p_leite', 'Leite integral', LEITE, false),
  prep('p_leite_sl', 'Leite integral sem lactose', LEITE, true),
]

export interface Macros { kcal: number; protein: number; carbs: number; netCarbs: number; fat: number; fiber: number }
export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, netCarbs: 0, fat: 0, fiber: 0 }

/** Carboidrato líquido por 100 g. Sem dado de fibra, vale o carboidrato total (conservador). */
export const netCarbsPer100 = (f: Food) => Math.max(0, f.carbs - (f.fiber ?? 0))

export function macrosFor(f: Food, grams: number): Macros {
  const m = grams / 100
  return {
    kcal: f.kcal * m,
    protein: f.protein * m,
    carbs: f.carbs * m,
    netCarbs: netCarbsPer100(f) * m,
    fat: f.fat * m,
    fiber: (f.fiber ?? 0) * m,
  }
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(
    (a, b) => ({
      kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs,
      netCarbs: a.netCarbs + b.netCarbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber,
    }),
    ZERO,
  )
}

export type CarbClass = 'baixo' | 'medio' | 'alto'
/** Por 100 g de alimento: até 5 g líquidos = baixo; até 15 g = médio; acima = alto. */
export function carbClass(f: Food): CarbClass {
  const n = netCarbsPer100(f)
  return n <= 5 ? 'baixo' : n <= 15 ? 'medio' : 'alto'
}

/** Bebidas e preparos líquidos: informados em ml (1 ml ≈ 1 g para esses itens). */
export const isLiquid = (f: Food): boolean => {
  if (f.liquid === true) return true
  if (/concentrado|(^|[\s,])pó($|[\s,])|tablete|condensado|mistura|canjica|coco/i.test(f.name)) return false
  return f.group.startsWith('Bebidas') || /\b(infus[aã]o|suco|[aá]gua|refrigerante|cerveja|vinho)\b/i.test(f.name) || /^leite,/i.test(f.name)
}
export const unitOf = (f: Food): 'ml' | 'g' => (isLiquid(f) ? 'ml' : 'g')

/** Avisos de uso para itens que costumam ser escolhidos errado. */
export function foodHint(f: Food): string | null {
  if (f.note) return f.note
  if (isDairy(f) && f.group === 'Leite e derivados' && !f.custom) return null
  const n = f.name.toLowerCase()
  if (n.startsWith('café') && /(^|[\s,])pó($|[\s,])|torrado/.test(n))
    return 'Atenção: isto é café em PÓ, seco. Para o café já coado (o que você bebe), escolha “Café, infusão 10%” e informe em ml.'
  return null
}

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Busca sem acento, todas as palavras precisam aparecer. Alimentos próprios vêm primeiro. */
export function searchFoods(foods: Food[], query: string, limit = 30, lactoseFree = false): Food[] {
  const tokens = norm(query).split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const hits: { f: Food; s: number }[] = []
  for (const f of foods) {
    const n = norm(f.name)
    if (tokens.every(t => n.includes(t)))
      hits.push({ f, s: (f.custom ? -5000 : 0) + (f.group.startsWith('Preparos') ? -3000 : 0) + (f.lf !== undefined && f.lf !== lactoseFree ? 200 : 0) + (n.startsWith(tokens[0]) ? 0 : 1000) + n.length })
  }
  return hits.sort((a, b) => a.s - b.s).slice(0, limit).map(h => h.f)
}
