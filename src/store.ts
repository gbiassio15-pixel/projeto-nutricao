import { useCallback, useEffect, useState } from 'react'
import type { Profile } from './nutrition'

// Armazenamento local-first. Cada registro tem id e updatedAt, então a
// sincronização futura (Supabase) só precisa mandar o que mudou e deixar
// a última alteração valer. Por ora tudo fica no aparelho.

const KEY = 'viva:profiles:v1'

// randomUUID só existe em contexto seguro (https ou localhost)
const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10)

const newProfile = (name: string): Profile => ({
  id: uid(),
  name,
  updatedAt: Date.now(),
  carbMode: 'low',
  flags: [],
  allergies: [],
  mealsPerDay: 4,
})

function load(): Profile[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const list = JSON.parse(raw) as Profile[]
      if (Array.isArray(list) && list.length) return list
    }
  } catch {
    /* armazenamento indisponível ou corrompido: começa do zero */
  }
  return [newProfile('Pessoa 1'), newProfile('Pessoa 2')]
}

export function useProfiles() {
  const [profiles, setProfiles] = useState<Profile[]>(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(profiles))
    } catch {
      /* sem espaço ou modo privado: segue em memória */
    }
  }, [profiles])

  const update = useCallback((id: string, patch: Partial<Profile>) => {
    setProfiles(list =>
      list.map(p => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)),
    )
  }, [])

  return { profiles, update }
}
