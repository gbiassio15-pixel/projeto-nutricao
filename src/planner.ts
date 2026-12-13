import { computePlan, type Profile } from './nutrition'
import { isDairy, macrosFor, sumMacros, type Food, type Macros } from './foods'
import { shiftDate, slotsFor, type MealId } from './diary'
import {
  RECIPES, RECIPE_INDEX, allowedBy, mergeRestrictions, parseRestrictions, restrictionTerms, slotKind,
  type Recipe, type Restrictions,
} from './recipes'

// Planejador semanal. Funções puras e determinísticas (mesma semente, mesmo cardápio),
// para poder testar sem tela. Nenhuma IA entra aqui: os números vêm da tabela TACO.

/** Fatia das calorias do dia que cada refeição representa, conforme refeições por dia. */
const SHARES: Record<number, Partial<Record<MealId, number>>> = {
  3: { cafe: 0.25, almoco: 0.4, jantar: 0.35 },
  4: { cafe: 0.25, almoco: 0.35, lanche_tarde: 0.1, jantar: 0.3 },
  5: { cafe: 0.22, lanche_manha: 0.08, almoco: 0.33, lanche_tarde: 0.09, jantar: 0.28 },
  6: { cafe: 0.2, lanche_manha: 0.08, almoco: 0.3, lanche_tarde: 0.09, jantar: 0.27, ceia: 0.06 },
}
export const shareOf = (mealsPerDay: number, slot: MealId): number | undefined =>
  (SHARES[mealsPerDay] ?? SHARES[4])[slot]

const SCALE_MIN = 0.5
const SCALE_MAX = 2.2
const KCAL_TOLERANCE = 0.15 // porção precisa ficar a ±15% da meta da refeição
const CARB_TOLERANCE = 1.1 // carboidrato líquido até 10% acima do teto da refeição

export interface PortionIngredient { foodId: string; grams: number }
export interface Portion {
  personId: string
  ingredients: PortionIngredient[]
  macros: Macros
  targetKcal?: number
  carbCeiling?: number
  fits: boolean // dentro das tolerâncias (ou sem meta para comparar)
  hasTargets: boolean
}

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5)

export function personTargets(p: Profile) {
  const plan = computePlan(p)
  return plan.status === 'ok' ? plan.targets : null
}

/** Porção da receita para uma pessoa numa refeição: só proteína e gordura variam. */
export function portionFor(recipe: Recipe, p: Profile, slot: MealId, index: Map<string, Food>): Portion {
  const t = personTargets(p)
  const share = shareOf(p.mealsPerDay, slot)
  const kcalOf = (foodId: string, g: number) => { const f = index.get(foodId); return f ? macrosFor(f, g).kcal : 0 }

  let s = 1
  let targetKcal: number | undefined
  let carbCeiling: number | undefined
  if (t && share !== undefined) {
    targetKcal = t.kcal * share
    carbCeiling = t.carbsG * share
    const fixed = recipe.ingredients.filter(i => !i.scale).reduce((a, i) => a + kcalOf(i.foodId, i.grams), 0)
    const scalable = recipe.ingredients.filter(i => i.scale).reduce((a, i) => a + kcalOf(i.foodId, i.grams), 0)
    if (scalable > 0) s = Math.min(SCALE_MAX, Math.max(SCALE_MIN, (targetKcal - fixed) / scalable))
  }
  const ingredients = recipe.ingredients.map(i => ({ foodId: i.foodId, grams: i.scale ? round5(i.grams * s) : i.grams }))
  const macros = sumMacros(ingredients.map(i => { const f = index.get(i.foodId); return f ? macrosFor(f, i.grams) : sumMacros([]) }))
  const hasTargets = targetKcal !== undefined
  const fits = !hasTargets ||
    (Math.abs(macros.kcal - targetKcal!) <= targetKcal! * KCAL_TOLERANCE && macros.netCarbs <= carbCeiling! * CARB_TOLERANCE)
  return { personId: p.id, ingredients, macros, targetKcal, carbCeiling, fits, hasTargets }
}

// ——— Plano da semana ———

export interface PlanMeal { recipeId: string; mode: 'hora' | 'marmita'; cookDate: string }

export interface WeekPlan {
  id: string
  startDate: string
  seed: number
  batchSlots: MealId[]
  batchDays: number
  days: Record<string, Partial<Record<MealId, PlanMeal>>>
  checked: string[] // itens da lista de compras já marcados
  updatedAt: number
}

export const WEEK_DAYS = 7

/** Refeições do casal: união das refeições de cada um. Quem não faz aquela refeição, pula. */
export function householdSlots(profiles: Profile[]): MealId[] {
  const order: MealId[] = ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar', 'ceia']
  const set = new Set(profiles.flatMap(p => slotsFor(p.mealsPerDay)))
  return order.filter(m => set.has(m))
}

export const eatsSlot = (p: Profile, slot: MealId) => slotsFor(p.mealsPerDay).includes(slot)

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface PlanWarnings { unrecognized: string[]; noTargets: string[]; unfilled: string[]; tight: string[] }

export function householdRestrictions(profiles: Profile[]): Restrictions {
  return mergeRestrictions(profiles.map(p => parseRestrictions(restrictionTerms(p))))
}

/** A receita serve a todos que comem nessa refeição? */
export function feasible(recipe: Recipe, slot: MealId, profiles: Profile[], index: Map<string, Food>): boolean {
  return profiles.filter(p => eatsSlot(p, slot)).every(p => portionFor(recipe, p, slot, index).fits)
}

export function candidatesFor(slot: MealId, profiles: Profile[], index: Map<string, Food>, restrictions: Restrictions): Recipe[] {
  const kind = slotKind(slot)
  return RECIPES.filter(r => r.kinds.includes(kind) && allowedBy(r, restrictions) && feasible(r, slot, profiles, index))
}

export function generatePlan(opts: {
  profiles: Profile[]
  index: Map<string, Food>
  startDate: string
  seed: number
  batchSlots: MealId[]
  batchDays: number
  id: string
}): { plan: WeekPlan; warnings: PlanWarnings } {
  const { profiles, index, startDate, seed, batchSlots, batchDays } = opts
  const rnd = mulberry32(seed)
  const restrictions = householdRestrictions(profiles)
  const slots = householdSlots(profiles)
  const dates = Array.from({ length: WEEK_DAYS }, (_, i) => shiftDate(startDate, i))
  const days: WeekPlan['days'] = Object.fromEntries(dates.map(d => [d, {}]))
  const used = new Map<string, number>()
  const unfilled = new Set<string>()
  let lastMain = new Map<MealId, string>()

  const cand = new Map<MealId, Recipe[]>(slots.map(s => [s, candidatesFor(s, profiles, index, restrictions)]))

  const pick = (slot: MealId, di: number, pool: Recipe[]): Recipe | undefined => {
    if (!pool.length) return undefined
    const sameDay = new Set(Object.values(days[dates[di]]).map(m => m!.recipeId))
    const yesterday = di > 0 ? new Set(Object.values(days[dates[di - 1]]).map(m => m!.recipeId)) : new Set<string>()
    let best: Recipe | undefined, bestScore = Infinity
    for (const r of pool) {
      let score = rnd() * 2
      score += (used.get(r.id) ?? 0) * 3
      if (sameDay.has(r.id)) score += 50
      if (yesterday.has(r.id)) score += 6
      if (lastMain.get(slot) === r.main) score += 2
      if (score < bestScore) { bestScore = score; best = r }
    }
    return best
  }

  for (let di = 0; di < WEEK_DAYS; di++) {
    for (const slot of slots) {
      if (days[dates[di]][slot]) continue // já preenchido por um bloco de marmita
      const isBatch = batchSlots.includes(slot)
      const block = isBatch ? Math.min(batchDays, WEEK_DAYS - di) : 1
      let pool = cand.get(slot) ?? []
      if (isBatch) pool = pool.filter(r => r.fridgeDays >= block)
      let r = pick(slot, di, pool)
      let mode: PlanMeal['mode'] = isBatch ? 'marmita' : 'hora'
      let len = block
      if (!r && isBatch) { r = pick(slot, di, cand.get(slot) ?? []); mode = 'hora'; len = 1 } // sem receita que dure: cozinha na hora
      if (!r) { unfilled.add(slot); continue }
      for (let k = 0; k < len; k++) {
        const date = dates[di + k]
        if (days[date][slot]) continue
        days[date][slot] = { recipeId: r.id, mode: len > 1 ? mode : 'hora', cookDate: dates[di] }
      }
      used.set(r.id, (used.get(r.id) ?? 0) + 1)
      lastMain.set(slot, r.main)
    }
  }

  const noTargets = profiles.filter(p => !personTargets(p)).map(p => p.name || 'Sem nome')
  const tight = slots.filter(s => (cand.get(s)?.length ?? 0) > 0 && (cand.get(s)?.length ?? 0) < 3)
  return {
    plan: { id: opts.id, startDate, seed, batchSlots, batchDays, days, checked: [], updatedAt: Date.now() },
    warnings: { unrecognized: restrictions.unrecognized, noTargets, unfilled: [...unfilled], tight },
  }
}

/** Troca a receita de um dia/refeição. A troca é só daquele dia, então volta a ser "na hora". */
export function swapMeal(plan: WeekPlan, date: string, slot: MealId, recipeId: string): WeekPlan {
  return {
    ...plan,
    days: { ...plan.days, [date]: { ...plan.days[date], [slot]: { recipeId, mode: 'hora', cookDate: date } } },
    updatedAt: Date.now(),
  }
}

// ——— Lista de compras ———

export interface ShoppingItem { foodId: string; grams: number; lf?: boolean }

export function shoppingList(plan: WeekPlan, profiles: Profile[], index: Map<string, Food>): ShoppingItem[] {
  // Laticínios de quem usa versão sem lactose entram em linha separada na lista.
  const total = new Map<string, ShoppingItem>()
  for (const [, meals] of Object.entries(plan.days)) {
    for (const [slot, m] of Object.entries(meals) as [MealId, PlanMeal][]) {
      const recipe = RECIPE_INDEX.get(m.recipeId)
      if (!recipe) continue
      for (const p of profiles) {
        if (!eatsSlot(p, slot)) continue
        for (const i of portionFor(recipe, p, slot, index).ingredients) {
          const f = index.get(i.foodId)
          const lf = !!p.lactoseFree && !!f && isDairy(f)
          const key = i.foodId + (lf ? '|lf' : '')
          const cur = total.get(key)
          if (cur) cur.grams += i.grams
          else total.set(key, { foodId: i.foodId, grams: i.grams, ...(lf ? { lf: true } : {}) })
        }
      }
    }
  }
  return [...total.values()].sort((a, b) => b.grams - a.grams)
}
