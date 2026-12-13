import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Profile } from './nutrition'
import { CATALOG, PRESETS, customToFood, type CustomFood, type Food } from './foods'
import type { DiaryEntry } from './diary'
import type { WeekPlan } from './planner'
import { waterId, weightSeries, type WaterDay, type WeightEntry } from './track'

// Armazenamento local-first. Todo registro tem id e updatedAt, e exclusões são lógicas
// (deleted: true), então a sincronização futura só envia o que mudou e a última alteração vale.

const K_PROFILES = 'viva:profiles:v1' // mesma chave da etapa 1: nada se perde
const K_DIARY = 'viva:diary:v1'
const K_FOODS = 'viva:foods:v1'
const K_ACTIVE = 'viva:active:v1'
const K_PLAN = 'viva:plan:v1'
const K_WEIGHTS = 'viva:weights:v1'
const K_WATER = 'viva:water:v1'

// randomUUID só existe em contexto seguro (https ou localhost)
export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10)

const newProfile = (name: string): Profile => ({
  id: uid(), name, updatedAt: Date.now(), carbMode: 'low', flags: [], allergies: [], mealsPerDay: 4,
})

function read<T>(key: string, fallback: () => T, valid: (v: unknown) => boolean = Array.isArray): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const v = JSON.parse(raw)
      if (valid(v)) return v as T
    }
  } catch {
    /* armazenamento indisponível ou corrompido: começa do zero */
  }
  return fallback()
}

function usePersisted<T>(key: string, fallback: () => T, valid?: (v: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => read(key, fallback, valid))
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* sem espaço ou modo privado: segue em memória */
    }
  }, [key, value])
  return [value, setValue] as const
}

const nonEmptyArray = (v: unknown) => Array.isArray(v) && v.length > 0

export function useAppData() {
  const [profiles, setProfiles] = usePersisted<Profile[]>(
    K_PROFILES, () => [newProfile('Pessoa 1'), newProfile('Pessoa 2')], nonEmptyArray)
  const [entries, setEntries] = usePersisted<DiaryEntry[]>(K_DIARY, () => [])
  const [customFoods, setCustomFoods] = usePersisted<CustomFood[]>(K_FOODS, () => [])
  const [activeId, setActiveId] = usePersisted<string>(K_ACTIVE, () => '', v => typeof v === 'string')

  const [plan, setPlan] = usePersisted<WeekPlan | null>(K_PLAN, () => null, v => v === null || (typeof v === 'object' && !Array.isArray(v)))

  const [weights, setWeights] = usePersisted<WeightEntry[]>(K_WEIGHTS, () => [])
  const [water, setWater] = usePersisted<WaterDay[]>(K_WATER, () => [])

  const active = profiles.find(p => p.id === activeId) ?? profiles[0]

  const updateProfile = useCallback((id: string, patch: Partial<Profile>) => {
    setProfiles(list => list.map(p => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)))
  }, [setProfiles])

  /** Registra o peso do dia (um por pessoa/dia). Se for o registro mais recente, atualiza o peso do perfil. */
  const logWeight = useCallback((personId: string, date: string, kg: number) => {
    const now = Date.now()
    setWeights(list => {
      const ex = list.find(w => w.personId === personId && w.date === date && !w.deleted)
      return ex ? list.map(w => (w.id === ex.id ? { ...w, kg, updatedAt: now } : w))
                : [...list, { id: uid(), personId, date, kg, updatedAt: now }]
    })
    const latest = weightSeries(weights, personId).pop()
    if (!latest || date >= latest.date) setProfiles(l => l.map(p => (p.id === personId ? { ...p, weightKg: kg, updatedAt: now } : p)))
  }, [setWeights, setProfiles, weights])

  const removeWeight = useCallback((id: string) => {
    setWeights(list => list.map(w => (w.id === id ? { ...w, deleted: true, updatedAt: Date.now() } : w)))
  }, [setWeights])

  const setWaterMl = useCallback((personId: string, date: string, ml: number) => {
    const id = waterId(personId, date)
    const v = Math.max(0, Math.min(10000, Math.round(ml)))
    setWater(list => list.some(w => w.id === id)
      ? list.map(w => (w.id === id ? { ...w, ml: v, updatedAt: Date.now() } : w))
      : [...list, { id, personId, date, ml: v, updatedAt: Date.now() }])
  }, [setWater])

  const addEntry = useCallback((e: Omit<DiaryEntry, 'id' | 'updatedAt'>) => {
    setEntries(list => [...list, { ...e, id: uid(), updatedAt: Date.now() }])
  }, [setEntries])

  const updateEntry = useCallback((id: string, patch: Partial<DiaryEntry>) => {
    setEntries(list => list.map(e => (e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e)))
  }, [setEntries])

  const removeEntry = useCallback((id: string) => {
    setEntries(list => list.map(e => (e.id === id ? { ...e, deleted: true, updatedAt: Date.now() } : e)))
  }, [setEntries])

  const addCustomFood = useCallback((f: Omit<CustomFood, 'id' | 'updatedAt'>): string => {
    const id = 'c' + uid()
    setCustomFoods(list => [...list, { ...f, id, updatedAt: Date.now() }])
    return id
  }, [setCustomFoods])

  const foods: Food[] = useMemo(
    () => [...customFoods.filter(c => !c.deleted).map(customToFood), ...PRESETS, ...CATALOG],
    [customFoods],
  )
  // Índice inclui alimentos próprios apagados, para entradas antigas do diário continuarem somando.
  const foodIndex = useMemo(() => {
    const m = new Map<string, Food>()
    for (const f of CATALOG) m.set(f.id, f)
    for (const f of PRESETS) m.set(f.id, f)
    for (const c of customFoods) m.set(c.id, customToFood(c))
    return m
  }, [customFoods])

  return {
    profiles, active, setActiveId, updateProfile,
    entries, addEntry, updateEntry, removeEntry,
    foods, foodIndex, addCustomFood,
    plan, setPlan,
    weights, logWeight, removeWeight, water, setWaterMl,
    // valores e setters brutos, usados só pela sincronização
    raw: { profiles, entries, customFoods, plan, weights, water, setProfiles, setEntries, setCustomFoods, setPlan, setWeights, setWater },
  }
}

/** Mantida para compatibilidade com a etapa 1. */
export function useProfiles() {
  const { profiles, updateProfile } = useAppData()
  return { profiles, update: updateProfile }
}
