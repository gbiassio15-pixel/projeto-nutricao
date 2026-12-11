import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Profile } from './nutrition'
import { CATALOG, customToFood, type CustomFood, type Food } from './foods'
import type { DiaryEntry } from './diary'
import type { WeekPlan } from './planner'

// Armazenamento local-first. Todo registro tem id e updatedAt, e exclusões são lógicas
// (deleted: true), então a sincronização futura só envia o que mudou e a última alteração vale.

const K_PROFILES = 'viva:profiles:v1' // mesma chave da etapa 1: nada se perde
const K_DIARY = 'viva:diary:v1'
const K_FOODS = 'viva:foods:v1'
const K_ACTIVE = 'viva:active:v1'
const K_PLAN = 'viva:plan:v1'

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

  const active = profiles.find(p => p.id === activeId) ?? profiles[0]

  const updateProfile = useCallback((id: string, patch: Partial<Profile>) => {
    setProfiles(list => list.map(p => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)))
  }, [setProfiles])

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
    () => [...customFoods.filter(c => !c.deleted).map(customToFood), ...CATALOG],
    [customFoods],
  )
  // Índice inclui alimentos próprios apagados, para entradas antigas do diário continuarem somando.
  const foodIndex = useMemo(() => {
    const m = new Map<string, Food>()
    for (const f of CATALOG) m.set(f.id, f)
    for (const c of customFoods) m.set(c.id, customToFood(c))
    return m
  }, [customFoods])

  return {
    profiles, active, setActiveId, updateProfile,
    entries, addEntry, updateEntry, removeEntry,
    foods, foodIndex, addCustomFood,
    plan, setPlan,
    // valores e setters brutos, usados só pela sincronização
    raw: { profiles, entries, customFoods, plan, setProfiles, setEntries, setCustomFoods, setPlan },
  }
}

/** Mantida para compatibilidade com a etapa 1. */
export function useProfiles() {
  const { profiles, updateProfile } = useAppData()
  return { profiles, update: updateProfile }
}
