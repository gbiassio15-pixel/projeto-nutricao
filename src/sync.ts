import { useCallback, useEffect, useRef, useState } from 'react'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import type { Profile } from './nutrition'
import type { DiaryEntry } from './diary'
import type { CustomFood } from './foods'
import type { WeekPlan } from './planner'
import type { WaterDay, WeightEntry } from './track'

// Sincronização entre celulares via Supabase (REST puro, sem biblioteca).
// Regra: a última alteração (updatedAt) de cada registro vence. Funciona offline: tudo fica
// no aparelho e é enviado/recebido quando houver internet.

export type Kind = 'profile' | 'entry' | 'food' | 'plan' | 'weight' | 'water'
const LEGACY_KINDS: Kind[] = ['profile', 'entry', 'food', 'plan']
export interface Remote { kind: Kind; id: string; client_updated_at: number; server_updated_at: string; data: unknown }
interface Stamped { id: string; updatedAt: number }

export const SYNC_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY)

// ---------- funções puras (testáveis) ----------

/** Mescla listas por id; a alteração mais nova vence. Devolve a MESMA lista se nada mudou. */
export function mergeList<T extends Stamped>(local: T[], remote: T[]): T[] {
  const idx = new Map(local.map((x, i) => [x.id, i]))
  let out = local
  for (const r of remote) {
    const i = idx.get(r.id)
    if (i === undefined) {
      if (out === local) out = local.slice()
      idx.set(r.id, out.length)
      out.push(r)
    } else if ((out[i].updatedAt ?? 0) < (r.updatedAt ?? 0)) {
      if (out === local) out = local.slice()
      out[i] = r
    }
  }
  return out
}

export function mergePlan(local: WeekPlan | null, remote: WeekPlan | null): WeekPlan | null {
  if (!remote) return local
  if (!local || (local.updatedAt ?? 0) < (remote.updatedAt ?? 0)) return remote
  return local
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export interface Bundle { profiles: Profile[]; entries: DiaryEntry[]; foods: CustomFood[]; plan: WeekPlan | null; weights: WeightEntry[]; water: WaterDay[] }

export function splitRemote(recs: Remote[]): Bundle {
  const b: Bundle = { profiles: [], entries: [], foods: [], plan: null, weights: [], water: [] }
  for (const r of recs) {
    if (!isObj(r.data) || typeof r.data.id !== 'string') continue
    if (r.kind === 'profile') b.profiles.push(r.data as unknown as Profile)
    else if (r.kind === 'entry') b.entries.push(r.data as unknown as DiaryEntry)
    else if (r.kind === 'food') b.foods.push(r.data as unknown as CustomFood)
    else if (r.kind === 'weight') b.weights.push(r.data as unknown as WeightEntry)
    else if (r.kind === 'water') b.water.push(r.data as unknown as WaterDay)
    else if (r.kind === 'plan') b.plan = mergePlan(b.plan, r.data as unknown as WeekPlan)
  }
  return b
}

export interface PushItem { kind: Kind; id: string; client_updated_at: number; data: unknown }

/** Registros alterados desde `since`, prontos para enviar. */
export function changedSince(b: Bundle, since: number): PushItem[] {
  const out: PushItem[] = []
  const add = (kind: Kind, id: string, u: number, data: unknown) => {
    if ((u ?? 0) >= since) out.push({ kind, id, client_updated_at: u ?? 0, data })
  }
  for (const p of b.profiles) add('profile', p.id, p.updatedAt, p)
  for (const e of b.entries) add('entry', e.id, e.updatedAt, e)
  for (const f of b.foods) add('food', f.id, f.updatedAt, f)
  for (const w of b.weights) add('weight', w.id, w.updatedAt, w)
  for (const w of b.water) add('water', w.id, w.updatedAt, w)
  if (b.plan) add('plan', 'current', b.plan.updatedAt, b.plan)
  return out
}

export const groupCode = (c: string) => c.replace(/(.{4})(?=.)/g, '$1 ').trim()
export const normalizeCode = (c: string) => c.replace(/[^0-9a-fA-F]/g, '').toUpperCase()

// ---------- estado salvo no aparelho ----------

interface Session { access: string; refresh: string; exp: number }
export interface SyncState {
  session?: Session
  householdId?: string
  code?: string
  cursor?: string
  lastPush: number
  lastSync?: number
}
const K_SYNC = 'viva:sync:v1'
const loadState = (): SyncState => {
  try {
    const v = JSON.parse(localStorage.getItem(K_SYNC) || 'null')
    if (isObj(v)) return { lastPush: 0, ...(v as Partial<SyncState>) } as SyncState
  } catch { /* começa limpo */ }
  return { lastPush: 0 }
}
const saveState = (s: SyncState) => { try { localStorage.setItem(K_SYNC, JSON.stringify(s)) } catch { /* ignora */ } }

// ---------- rede ----------

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg) } }

async function call(path: string, opts: { method?: string; body?: unknown; token?: string } = {}) {
  const headers: Record<string, string> = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }
  if (opts.token) headers.Authorization = 'Bearer ' + opts.token
  const res = await fetch(SUPABASE_URL.replace(/\/$/, '') + path, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  const text = await res.text()
  let json: unknown = null
  try { json = text ? JSON.parse(text) : null } catch { /* resposta não-JSON */ }
  if (!res.ok) {
    const j = isObj(json) ? json : {}
    const msg = String(j.message ?? j.msg ?? j.error_description ?? j.error ?? res.status)
    throw new HttpError(res.status, msg)
  }
  return json
}

function toSession(j: unknown): Session {
  if (!isObj(j) || typeof j.access_token !== 'string' || typeof j.refresh_token !== 'string') throw new HttpError(0, 'sessao_invalida')
  const exp = typeof j.expires_at === 'number' ? j.expires_at * 1000 : Date.now() + (Number(j.expires_in) || 3600) * 1000
  return { access: j.access_token, refresh: j.refresh_token, exp }
}

const signup = async () => toSession(await call('/auth/v1/signup', { method: 'POST', body: {} }))

/** Garante um login válido. Se o login antigo sumiu, cria outro e volta para a casa pelo código. */
async function ensureSession(st: SyncState): Promise<SyncState> {
  if (st.session && st.session.exp - 60_000 > Date.now()) return st
  if (st.session) {
    try {
      const s = toSession(await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: st.session.refresh } }))
      return { ...st, session: s }
    } catch (e) {
      if (!(e instanceof HttpError)) throw e // sem internet: tenta depois
    }
  }
  const s = await signup()
  let next: SyncState = { ...st, session: s }
  if (st.code) {
    const j = await call('/rest/v1/rpc/join_household', { body: { code_in: st.code }, token: s.access })
    if (isObj(j) && typeof j.id === 'string') next = { ...next, householdId: j.id }
  }
  return next
}

async function pullAll(st: SyncState, full: boolean): Promise<{ recs: Remote[]; cursor?: string }> {
  const recs: Remote[] = []
  let cursor = st.cursor
  let op = 'gt'
  let from: string | undefined = full || !cursor ? undefined : new Date(new Date(cursor).getTime() - 5000).toISOString()
  for (let guard = 0; guard < 50; guard++) {
    let q = `/rest/v1/records?select=kind,id,data,client_updated_at,server_updated_at&household_id=eq.${st.householdId}&order=server_updated_at.asc&limit=1000`
    if (from) q += `&server_updated_at=${op}.${encodeURIComponent(from)}`
    const page = (await call(q, { token: st.session!.access })) as Remote[]
    if (!Array.isArray(page)) break
    recs.push(...page)
    if (page.length) cursor = page[page.length - 1].server_updated_at
    if (page.length < 1000) break
    from = cursor
    op = 'gte'
  }
  return { recs, cursor }
}

async function pushAll(st: SyncState, items: PushItem[]) {
  const send = async (list: PushItem[]) => {
    for (let i = 0; i < list.length; i += 200) {
      await call('/rest/v1/rpc/push_records', { body: { hid: st.householdId, items: list.slice(i, i + 200) }, token: st.session!.access })
    }
  }
  try { await send(items) } catch (e) {
    // banco ainda sem o SQL de migração (peso/água): envia o resto e avisa
    if (e instanceof HttpError && /records_kind_check|check constraint/i.test(e.message)) {
      await send(items.filter(i => LEGACY_KINDS.includes(i.kind)))
      throw new HttpError(0, 'Atualize o banco (SQL de migração) para sincronizar peso e água.')
    }
    throw e
  }
}

const friendly = (e: unknown): string => {
  if (e instanceof HttpError) {
    if (e.message.includes('codigo_invalido')) return 'Código não encontrado. Confira os 12 caracteres.'
    if (e.message.includes('casa_cheia')) return 'Esta casa já tem o máximo de aparelhos.'
    if (e.message.includes('sem_acesso')) return 'Sem acesso a esta casa. Saia e entre de novo com o código.'
    if (e.status === 0) return e.message
    if (e.status === 429) return 'Muitas tentativas. Aguarde alguns minutos.'
    return 'Erro do servidor: ' + e.message
  }
  return 'Sem internet no momento. Seus dados ficam salvos e serão enviados depois.'
}

// ---------- hook ----------

export interface RawData {
  profiles: Profile[]; entries: DiaryEntry[]; customFoods: CustomFood[]; plan: WeekPlan | null
  weights: WeightEntry[]; water: WaterDay[]
  setWeights: (f: (l: WeightEntry[]) => WeightEntry[]) => void
  setWater: (f: (l: WaterDay[]) => WaterDay[]) => void
  setProfiles: (f: (l: Profile[]) => Profile[]) => void
  setEntries: (f: (l: DiaryEntry[]) => DiaryEntry[]) => void
  setCustomFoods: (f: (l: CustomFood[]) => CustomFood[]) => void
  setPlan: (f: (p: WeekPlan | null) => WeekPlan | null) => void
}

export function useSync(raw: RawData) {
  const [st, setSt] = useState<SyncState>(loadState)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const stRef = useRef(st)
  const rawRef = useRef(raw)
  rawRef.current = raw
  const running = useRef(false)
  const again = useRef(false)

  const commit = useCallback((s: SyncState) => { stRef.current = s; saveState(s); setSt(s) }, [])

  const bundle = (): Bundle => {
    const r = rawRef.current
    return { profiles: r.profiles, entries: r.entries, foods: r.customFoods, plan: r.plan, weights: r.weights, water: r.water }
  }
  const applyRemote = (b: Bundle) => {
    const r = rawRef.current
    if (b.profiles.length) r.setProfiles(l => mergeList(l, b.profiles))
    if (b.entries.length) r.setEntries(l => mergeList(l, b.entries))
    if (b.foods.length) r.setCustomFoods(l => mergeList(l, b.foods))
    if (b.plan) r.setPlan(p => mergePlan(p, b.plan))
    if (b.weights.length) r.setWeights(l => mergeList(l, b.weights))
    if (b.water.length) r.setWater(l => mergeList(l, b.water))
  }
  const mergedView = (b: Bundle): Bundle => {
    const cur = bundle()
    return {
      profiles: mergeList(cur.profiles, b.profiles), entries: mergeList(cur.entries, b.entries),
      foods: mergeList(cur.foods, b.foods), plan: mergePlan(cur.plan, b.plan),
      weights: mergeList(cur.weights, b.weights), water: mergeList(cur.water, b.water),
    }
  }

  const run = useCallback(async (work: () => Promise<void>) => {
    if (running.current) { again.current = true; return }
    running.current = true
    setBusy(true)
    try {
      try { await work() } catch (e) {
        // login recusado (revogado/expirado): força renovar e tenta mais uma vez
        if (!(e instanceof HttpError && e.status === 401 && stRef.current.session)) throw e
        commit({ ...stRef.current, session: { ...stRef.current.session, exp: 0 } })
        await work()
      }
      setMsg('')
    } catch (e) { setMsg(friendly(e)) } finally {
      running.current = false
      setBusy(false)
      if (again.current) { again.current = false; void syncNow() }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const syncNow = useCallback(async () => {
    if (!SYNC_CONFIGURED || !stRef.current.householdId) return
    await run(async () => {
      const t0 = Date.now()
      let s = await ensureSession(stRef.current)
      commit(s)
      const { recs, cursor } = await pullAll(s, false)
      const remote = splitRemote(recs)
      applyRemote(remote)
      const merged = mergedView(remote)
      const items = changedSince(merged, s.lastPush)
      if (items.length) await pushAll(s, items)
      s = { ...s, cursor, lastPush: t0, lastSync: Date.now() }
      commit(s)
    })
  }, [run, commit])

  const createHouse = useCallback(async () => {
    if (!SYNC_CONFIGURED) return
    await run(async () => {
      let s = await ensureSession({ ...stRef.current, code: undefined })
      const j = await call('/rest/v1/rpc/create_household', { method: 'POST', body: {}, token: s.session!.access })
      if (!isObj(j) || typeof j.id !== 'string' || typeof j.code !== 'string') throw new HttpError(0, 'resposta_invalida')
      s = { ...s, householdId: j.id, code: j.code, cursor: undefined, lastPush: 0 }
      commit(s)
      await pushAll(s, changedSince(bundle(), 0))
      commit({ ...s, lastPush: Date.now(), lastSync: Date.now() })
    })
  }, [run, commit])

  const joinHouse = useCallback(async (codeRaw: string) => {
    if (!SYNC_CONFIGURED) return
    const code = normalizeCode(codeRaw)
    if (code.length !== 12) { setMsg('O código tem 12 letras/números.'); return }
    await run(async () => {
      let s = await ensureSession({ ...stRef.current, code: undefined, householdId: undefined })
      const j = await call('/rest/v1/rpc/join_household', { body: { code_in: code }, token: s.session!.access })
      if (!isObj(j) || typeof j.id !== 'string') throw new HttpError(0, 'resposta_invalida')
      s = { ...s, householdId: j.id, code, cursor: undefined, lastPush: 0 }
      const { recs, cursor } = await pullAll(s, true)
      const remote = splitRemote(recs)
      const cur = bundle()
      const hasLocal = cur.entries.some(e => !e.deleted) || cur.plan !== null || cur.weights.some(w => !w.deleted)
      if (recs.length > 0) {
        if (hasLocal && !window.confirm('Esta casa já tem dados. Os dados deste aparelho serão substituídos pelos da casa. Continuar?')) {
          throw new HttpError(0, 'Entrada cancelada.')
        }
        const r = rawRef.current
        if (remote.profiles.length) r.setProfiles(() => remote.profiles)
        r.setEntries(() => remote.entries)
        r.setCustomFoods(() => remote.foods)
        r.setPlan(() => remote.plan)
        r.setWeights(() => remote.weights)
        r.setWater(() => remote.water)
        commit({ ...s, cursor, lastPush: Date.now(), lastSync: Date.now() })
      } else {
        await pushAll(s, changedSince(cur, 0))
        commit({ ...s, cursor, lastPush: Date.now(), lastSync: Date.now() })
      }
    })
  }, [run, commit])

  const leave = useCallback(() => {
    commit({ lastPush: 0, session: stRef.current.session })
    setMsg('')
  }, [commit])

  // sincroniza ao abrir, ao voltar para o app, ao voltar a internet, e pouco depois de editar
  useEffect(() => {
    if (!st.householdId) return
    const go = () => { if (navigator.onLine) void syncNow() }
    go()
    const onVis = () => { if (document.visibilityState === 'visible') go() }
    window.addEventListener('online', go)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.removeEventListener('online', go); document.removeEventListener('visibilitychange', onVis) }
  }, [st.householdId, syncNow])

  useEffect(() => {
    if (!st.householdId) return
    const t = setTimeout(() => { if (navigator.onLine) void syncNow() }, 3000)
    return () => clearTimeout(t)
  }, [raw.profiles, raw.entries, raw.customFoods, raw.plan, raw.weights, raw.water, st.householdId, syncNow])

  return { configured: SYNC_CONFIGURED, state: st, busy, msg, createHouse, joinHouse, syncNow, leave }
}
