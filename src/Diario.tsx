import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Search, Trash2, X } from 'lucide-react'
import type { Profile } from './nutrition'
import { computePlan } from './nutrition'
import {
  carbClass, foodHint, isDairy, macrosFor, netCarbsPer100, searchFoods, sumMacros, unitOf,
  type CustomFood, type Food,
} from './foods'
import {
  MEAL_LABEL, dateKey, dayView, labelDate, shiftDate, visibleSlots,
  type DiaryEntry, type MealId,
} from './diary'
import './diario.css'

interface Props {
  profiles: Profile[]
  active: Profile
  setActiveId: (id: string) => void
  entries: DiaryEntry[]
  foods: Food[]
  foodIndex: Map<string, Food>
  addEntry: (e: Omit<DiaryEntry, 'id' | 'updatedAt'>) => void
  updateEntry: (id: string, patch: Partial<DiaryEntry>) => void
  removeEntry: (id: string) => void
  addCustomFood: (f: Omit<CustomFood, 'id' | 'updatedAt'>) => string
}

const r0 = (n: number) => Math.round(n)
const r1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')
const num = (s: string): number | undefined => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

const CLASS_LABEL = { baixo: 'Baixo carb', medio: 'Carb médio', alto: 'Alto carb' } as const

export default function Diario(p: Props) {
  const [date, setDate] = useState(dateKey())
  const [adding, setAdding] = useState<MealId | null>(null)

  const plan = computePlan(p.active)
  const view = dayView(p.entries, p.foodIndex, p.active.id, date)
  const t = view.totals
  const slots = visibleSlots(p.active.mealsPerDay, view.entries.map(e => e.meal))
  const targets = plan.status === 'ok' ? plan.targets : null

  return (
    <div className="diario">
      <div className="person-tabs" role="tablist">
        {p.profiles.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={x.id === p.active.id}
            className={x.id === p.active.id ? 'on' : ''} onClick={() => p.setActiveId(x.id)}>
            {x.name || `Pessoa ${i + 1}`}
          </button>
        ))}
      </div>

      <div className="date-nav">
        <button aria-label="Dia anterior" onClick={() => setDate(shiftDate(date, -1))}><ChevronLeft size={18} /></button>
        <b>{labelDate(date)}</b>
        <button aria-label="Próximo dia" onClick={() => setDate(shiftDate(date, 1))}><ChevronRight size={18} /></button>
      </div>

      <article className="panel totals">
        <div className="total-line">
          <strong>{r0(t.kcal)}</strong>
          <small>{targets ? `de ${targets.kcal} kcal` : 'kcal'}</small>
        </div>
        {targets && <Bar value={t.kcal} max={targets.kcal} />}
        <div className="macro-row">
          <Macro label="Proteína" value={t.protein} target={targets?.proteinG} mode="min" />
          <Macro label="Carb. líquido" value={t.netCarbs} target={targets?.carbsG} mode="max" />
          <Macro label="Gordura" value={t.fat} target={targets?.fatG} mode="free" />
          <Macro label="Fibras" value={t.fiber} target={targets?.fiberG} mode="min" />
        </div>
        {!targets && (
          <p className="muted small">
            {plan.status === 'blocked'
              ? 'O plano deste perfil está bloqueado por segurança. Veja o Perfil.'
              : `Preencha ${plan.status === 'incomplete' ? plan.missing.join(', ') : 'o perfil'} no Perfil para ver suas metas.`}
          </p>
        )}
      </article>

      {slots.map(meal => {
        const list = view.entries.filter(e => e.meal === meal)
        const sub = sumMacros(list.map(e => { const f = p.foodIndex.get(e.foodId); return f ? macrosFor(f, e.grams) : sumMacros([]) }))
        return (
          <article className="panel meal" key={meal}>
            <div className="meal-head">
              <div><h3>{MEAL_LABEL[meal]}</h3>
                <small className="muted">{list.length ? `${r0(sub.kcal)} kcal · ${r1(sub.netCarbs)} g carb. líq.` : 'Nada registrado'}</small></div>
              <button className="add-btn" onClick={() => setAdding(meal)} aria-label={`Adicionar em ${MEAL_LABEL[meal]}`}><Plus size={16} /> Adicionar</button>
            </div>
            {list.map(e => {
              const f = p.foodIndex.get(e.foodId)
              const m = f ? macrosFor(f, e.grams) : null
              return (
                <div className="entry" key={e.id}>
                  <div className="entry-main">
                    <span>{f?.name ?? 'Alimento removido'}</span>
                    <small className="muted">{m ? `${r0(m.kcal)} kcal · P ${r1(m.protein)} · C líq. ${r1(m.netCarbs)} · G ${r1(m.fat)}` : ''}</small>
                  </div>
                  <label className="grams">
                    <input inputMode="decimal" aria-label={f && unitOf(f) === 'ml' ? 'Mililitros' : 'Gramas'} defaultValue={e.grams}
                      onBlur={ev => { const g = num(ev.target.value); if (g && g !== e.grams) p.updateEntry(e.id, { grams: g }); else ev.target.value = String(e.grams) }} />
                    <span>{f ? unitOf(f) : 'g'}</span>
                  </label>
                  <button className="icon-btn" aria-label="Remover" onClick={() => p.removeEntry(e.id)}><Trash2 size={16} /></button>
                </div>
              )
            })}
          </article>
        )
      })}

      <p className="muted small note">
        Valores por 100 g da Tabela Brasileira de Composição de Alimentos (TACO). Carboidrato líquido = carboidrato menos fibras;
        quando a tabela não informa a fibra, o app usa o carboidrato total (mais conservador).
      </p>

      {adding && (
        <AddSheet
          meal={adding}
          foods={p.foods}
          lactoseFree={!!p.active.lactoseFree}
          onClose={() => setAdding(null)}
          addCustomFood={p.addCustomFood}
          onPick={(foodId, grams) => {
            p.addEntry({ personId: p.active.id, date, meal: adding, foodId, grams })
            setAdding(null)
          }}
        />
      )}
    </div>
  )
}

function Bar({ value, max, over = false }: { value: number; max: number; over?: boolean }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0)
  return <div className={over ? 'progress over' : 'progress'}><i style={{ width: pct + '%' }} /></div>
}

/** min = meta mínima (proteína, fibra); max = teto (carboidrato); free = só informativo. */
function Macro({ label, value, target, mode }: { label: string; value: number; target?: number; mode: 'min' | 'max' | 'free' }) {
  const over = mode === 'max' && target !== undefined && value > target
  return (
    <div className={over ? 'macro over' : 'macro'}>
      <b>{r1(value)} g</b>
      <small>{label}</small>
      {target !== undefined && mode !== 'free' && (
        <>
          <Bar value={value} max={target} over={over} />
          <small className="muted">{mode === 'max' ? `teto ${target} g` : `meta ${target} g`}</small>
        </>
      )}
      {target !== undefined && mode === 'free' && <small className="muted">ref. {target} g</small>}
    </div>
  )
}

function AddSheet({ meal, foods, lactoseFree, onClose, onPick, addCustomFood }: {
  meal: MealId
  foods: Food[]
  lactoseFree: boolean
  onClose: () => void
  onPick: (foodId: string, grams: number) => void
  addCustomFood: (f: Omit<CustomFood, 'id' | 'updatedAt'>) => string
}) {
  const [q, setQ] = useState('')
  const [chosen, setChosen] = useState<Food | null>(null)
  const [grams, setGrams] = useState('100')
  const [creating, setCreating] = useState(false)
  const results = useMemo(() => searchFoods(foods, q, 30, lactoseFree), [foods, q, lactoseFree])
  const g = num(grams)

  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={`Adicionar em ${MEAL_LABEL[meal]}`} onClick={e => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{creating ? 'Novo alimento' : chosen ? 'Quantidade' : MEAL_LABEL[meal]}</h3>
          <button className="icon-btn" aria-label="Fechar" onClick={onClose}><X size={18} /></button>
        </div>

        {creating ? (
          <CustomForm
            initialName={q}
            onCancel={() => setCreating(false)}
            onSave={f => { const id = addCustomFood(f); onPick(id, 100) }}
          />
        ) : chosen ? (
          <div className="qty">
            <b>{chosen.name}</b>
            <label>{unitOf(chosen) === 'ml' ? 'Mililitros (ml)' : 'Gramas (g)'}
              <input autoFocus inputMode="decimal" value={grams} onChange={e => setGrams(e.target.value)} />
            </label>
            {foodHint(chosen) && <p className="hint small" role="note">{foodHint(chosen)}</p>}
            {lactoseFree && isDairy(chosen) && <p className="hint small" role="note">Use a versão sem lactose: os valores nutricionais são equivalentes.</p>}
            {g ? <Preview food={chosen} grams={g} /> : <p className="muted small">Informe a quantidade em {unitOf(chosen) === 'ml' ? 'ml' : 'gramas'}.</p>}
            <div className="sheet-actions">
              <button className="ghost" onClick={() => setChosen(null)}>Voltar</button>
              <button className="primary" disabled={!g || g <= 0} onClick={() => g && g > 0 && onPick(chosen.id, g)}>Adicionar</button>
            </div>
          </div>
        ) : (
          <>
            <div className="search">
              <Search size={16} />
              <input autoFocus placeholder="Buscar alimento (ex.: ovo, frango, abobrinha)" value={q} onChange={e => setQ(e.target.value)} />
            </div>
            <div className="results">
              {!q.trim() && <p className="muted small">Digite para buscar na tabela TACO e nos seus alimentos.</p>}
              {q.trim() && !results.length && <p className="muted small">Nada encontrado para “{q}”.</p>}
              {results.map(f => (
                <button className="result" key={f.id} onClick={() => { setChosen(f); setGrams('100') }}>
                  <span>{f.name}</span>
                  <small className="muted">{f.kcal} kcal · {Math.round(netCarbsPer100(f) * 10) / 10} g carb. líq. / 100 {unitOf(f)}</small>
                  <em className={'tag ' + carbClass(f)}>{CLASS_LABEL[carbClass(f)]}</em>
                </button>
              ))}
            </div>
            <button className="ghost wide" onClick={() => setCreating(true)}><Plus size={15} /> Cadastrar alimento pelo rótulo</button>
          </>
        )}
      </div>
    </div>
  )
}

function Preview({ food, grams }: { food: Food; grams: number }) {
  const m = macrosFor(food, grams)
  return (
    <div className="preview">
      <div><b>{r0(m.kcal)}</b><small>kcal</small></div>
      <div><b>{r1(m.protein)}</b><small>proteína g</small></div>
      <div><b>{r1(m.netCarbs)}</b><small>carb. líq. g</small></div>
      <div><b>{r1(m.fat)}</b><small>gordura g</small></div>
      {food.fiber === null && <p className="muted small">Fibra não informada: o carboidrato total foi usado como líquido.</p>}
    </div>
  )
}

function CustomForm({ initialName, onSave, onCancel }: {
  initialName: string
  onSave: (f: Omit<CustomFood, 'id' | 'updatedAt'>) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialName)
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [fiber, setFiber] = useState('')

  const v = { kcal: num(kcal), protein: num(protein), carbs: num(carbs), fat: num(fat) }
  const ok = name.trim() && v.kcal !== undefined && v.protein !== undefined && v.carbs !== undefined && v.fat !== undefined
  // Sanidade: o rótulo precisa fechar com a energia, senão provavelmente há erro de digitação
  const est = ok ? 4 * v.protein! + 4 * v.carbs! + 9 * v.fat! : 0
  const mismatch = ok && Math.abs(est - v.kcal!) > Math.max(25, 0.25 * v.kcal!)

  return (
    <div className="custom">
      <p className="muted small">Copie do rótulo os valores <b>por 100 g</b> (ou por 100 ml).</p>
      <label>Nome<input value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Leite integral" /></label>
      <div className="row2">
        <label>Calorias (kcal)<input inputMode="decimal" value={kcal} onChange={e => setKcal(e.target.value)} /></label>
        <label>Proteína (g)<input inputMode="decimal" value={protein} onChange={e => setProtein(e.target.value)} /></label>
      </div>
      <div className="row2">
        <label>Carboidrato (g)<input inputMode="decimal" value={carbs} onChange={e => setCarbs(e.target.value)} /></label>
        <label>Gordura (g)<input inputMode="decimal" value={fat} onChange={e => setFat(e.target.value)} /></label>
      </div>
      <label>Fibras (g) — opcional<input inputMode="decimal" value={fiber} onChange={e => setFiber(e.target.value)} /></label>
      {mismatch && <p className="warn small">Atenção: pelos macros, seriam cerca de {Math.round(est)} kcal, mas você informou {v.kcal}. Confira o rótulo.</p>}
      <div className="sheet-actions">
        <button className="ghost" onClick={onCancel}>Voltar</button>
        <button className="primary" disabled={!ok}
          onClick={() => ok && onSave({ name: name.trim(), kcal: v.kcal!, protein: v.protein!, carbs: v.carbs!, fat: v.fat!, fiber: num(fiber) ?? null })}>
          Salvar e adicionar 100 g
        </button>
      </div>
    </div>
  )
}
