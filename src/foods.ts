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

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Busca sem acento, todas as palavras precisam aparecer. Alimentos próprios vêm primeiro. */
export function searchFoods(foods: Food[], query: string, limit = 30): Food[] {
  const tokens = norm(query).split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const hits: { f: Food; s: number }[] = []
  for (const f of foods) {
    const n = norm(f.name)
    if (tokens.every(t => n.includes(t)))
      hits.push({ f, s: (f.custom ? -5000 : 0) + (n.startsWith(tokens[0]) ? 0 : 1000) + n.length })
  }
  return hits.sort((a, b) => a.s - b.s).slice(0, limit).map(h => h.f)
}
