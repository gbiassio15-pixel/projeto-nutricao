import { macrosFor, sumMacros, ZERO, type Food, type Macros } from './foods'

export interface DiaryEntry {
  id: string
  personId: string
  date: string // AAAA-MM-DD no fuso do aparelho
  meal: MealId
  foodId: string
  grams: number
  updatedAt: number
  deleted?: boolean // exclusão lógica, para a sincronização futura não "ressuscitar" registros
}

export type MealId = 'cafe' | 'lanche_manha' | 'almoco' | 'lanche_tarde' | 'jantar' | 'ceia'

export const MEAL_LABEL: Record<MealId, string> = {
  cafe: 'Café da manhã',
  lanche_manha: 'Lanche da manhã',
  almoco: 'Almoço',
  lanche_tarde: 'Lanche da tarde',
  jantar: 'Jantar',
  ceia: 'Ceia',
}

const SLOTS: Record<number, MealId[]> = {
  3: ['cafe', 'almoco', 'jantar'],
  4: ['cafe', 'almoco', 'lanche_tarde', 'jantar'],
  5: ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar'],
  6: ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar', 'ceia'],
}
const ORDER: MealId[] = ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar', 'ceia']

export const slotsFor = (mealsPerDay: number): MealId[] => SLOTS[mealsPerDay] ?? SLOTS[4]

/** Refeições exibidas: as do plano mais qualquer uma que já tenha registro no dia. */
export function visibleSlots(mealsPerDay: number, used: MealId[]): MealId[] {
  const set = new Set<MealId>([...slotsFor(mealsPerDay), ...used])
  return ORDER.filter(m => set.has(m))
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Data local do aparelho (toISOString usaria UTC e viraria o dia à noite no Brasil). */
export const dateKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const shiftDate = (k: string, days: number) => {
  const d = parseKey(k)
  d.setDate(d.getDate() + days)
  return dateKey(d)
}

export function labelDate(k: string): string {
  const today = dateKey()
  if (k === today) return 'Hoje'
  if (k === shiftDate(today, -1)) return 'Ontem'
  if (k === shiftDate(today, 1)) return 'Amanhã'
  return parseKey(k).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export interface DayView {
  entries: DiaryEntry[]
  totals: Macros
  mealsWithEntries: number
}

export function dayView(entries: DiaryEntry[], index: Map<string, Food>, personId: string, date: string): DayView {
  const day = entries.filter(e => e.personId === personId && e.date === date && !e.deleted)
  const totals = sumMacros(day.map(e => { const f = index.get(e.foodId); return f ? macrosFor(f, e.grams) : ZERO }))
  return { entries: day, totals, mealsWithEntries: new Set(day.map(e => e.meal)).size }
}
