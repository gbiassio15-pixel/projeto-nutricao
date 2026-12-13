import { dateKey, shiftDate } from './diary'

// Peso e água: registros leves, por pessoa e por dia, com id + updatedAt para sincronizar.

export interface WeightEntry { id: string; personId: string; date: string; kg: number; updatedAt: number; deleted?: boolean }
export interface WaterDay { id: string; personId: string; date: string; ml: number; updatedAt: number }

export const waterId = (personId: string, date: string) => `${personId}:${date}`
export const WATER_STEP = 250

/** Meta de água: ~35 ml por kg, arredondada a copos de 250 ml (mínimo 1,5 L, máximo 4 L). */
export function waterGoalMl(weightKg?: number): number {
  if (!weightKg || weightKg < 30) return 2000
  return Math.min(4000, Math.max(1500, Math.round((weightKg * 35) / WATER_STEP) * WATER_STEP))
}

export const validKg = (kg: number) => Number.isFinite(kg) && kg >= 20 && kg <= 400

/** Série do peso de uma pessoa: um ponto por dia (o último registrado), em ordem de data. */
export function weightSeries(list: WeightEntry[], personId: string): WeightEntry[] {
  const byDate = new Map<string, WeightEntry>()
  for (const w of list) {
    if (w.personId !== personId || w.deleted) continue
    const o = byDate.get(w.date)
    if (!o || o.updatedAt < w.updatedAt) byDate.set(w.date, w)
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000)

/** kg por semana nos últimos 28 dias (negativo = perdendo). Precisa de pelo menos 7 dias de intervalo. */
export function weeklyRate(series: WeightEntry[]): number | null {
  if (series.length < 2) return null
  const last = series[series.length - 1]
  const from = shiftDate(last.date, -28)
  const first = series.find(w => w.date >= from && w.date !== last.date)
  if (!first) return null
  const days = dayDiff(first.date, last.date)
  if (days < 7) return null
  return ((last.kg - first.kg) / days) * 7
}

export const today = () => dateKey()
