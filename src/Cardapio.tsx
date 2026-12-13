import { useMemo, useState } from 'react'
import { AlertTriangle, ChefHat, Clock, RefreshCw, Snowflake, X } from 'lucide-react'
import type { Profile } from './nutrition'
import { isDairy, type Food } from './foods'
import { MEAL_LABEL, dateKey, labelDate, type DiaryEntry, type MealId } from './diary'
import { RECIPE_INDEX } from './recipes'
import {
  candidatesFor, eatsSlot, generatePlan, householdRestrictions, householdSlots, personTargets, portionFor,
  shoppingList, swapMeal, type Portion, type WeekPlan,
} from './planner'
import { uid } from './store'
import './diario.css'
import './cardapio.css'

interface Props {
  profiles: Profile[]
  active: Profile
  setActiveId: (id: string) => void
  plan: WeekPlan | null
  setPlan: (p: WeekPlan | null | ((prev: WeekPlan | null) => WeekPlan | null)) => void
  foodIndex: Map<string, Food>
  addEntry: (e: Omit<DiaryEntry, 'id' | 'updatedAt'>) => void
}

const r0 = (n: number) => Math.round(n)
const r1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',')
const WHOLE_EGGS = new Set(['t488', 't489', 't490'])

/** 50 g por ovo inteiro: ajuda na hora de comprar e cozinhar. */
function amount(foodId: string, grams: number): string {
  const base = grams >= 1000 ? `${(grams / 1000).toFixed(2).replace('.', ',')} kg` : `${grams} g`
  return WHOLE_EGGS.has(foodId) ? `${base} (≈ ${Math.max(1, Math.round(grams / 50))} ovos)` : base
}

export default function Cardapio(p: Props) {
  const [view, setView] = useState<'semana' | 'compras'>('semana')
  const [batchSlots, setBatchSlots] = useState<MealId[]>(p.plan?.batchSlots ?? [])
  const [batchDays, setBatchDays] = useState(p.plan?.batchDays ?? 3)
  const [open, setOpen] = useState<{ date: string; slot: MealId } | null>(null)

  const slots = householdSlots(p.profiles)
  const restrictions = useMemo(() => householdRestrictions(p.profiles), [p.profiles])
  const noTargets = p.profiles.filter(x => !personTargets(x))

  const generate = () => {
    const { plan } = generatePlan({
      profiles: p.profiles, index: p.foodIndex, startDate: dateKey(), seed: Math.floor(Math.random() * 1e9),
      batchSlots, batchDays, id: uid(),
    })
    p.setPlan(plan)
    setView('semana')
  }

  const toggleBatch = (s: MealId) => setBatchSlots(list => (list.includes(s) ? list.filter(x => x !== s) : [...list, s]))

  const dates = p.plan ? Object.keys(p.plan.days).sort() : []
  const missing = p.plan ? slots.filter(s => dates.some(d => !p.plan!.days[d][s])) : []

  return (
    <div className="cardapio">
      <div className="person-tabs" role="tablist">
        {p.profiles.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={x.id === p.active.id} className={x.id === p.active.id ? 'on' : ''} onClick={() => p.setActiveId(x.id)}>
            {x.name || `Pessoa ${i + 1}`}
          </button>
        ))}
      </div>

      <article className="panel config">
        <div className="cfg-head">
          <div><span className="eyebrow">COMO VOCÊS QUEREM COZINHAR</span><h3>Na hora ou marmita, por refeição</h3></div>
        </div>
        <div className="chips">
          {slots.map(s => (
            <button key={s} className={batchSlots.includes(s) ? 'chip on' : 'chip'} aria-pressed={batchSlots.includes(s)} onClick={() => toggleBatch(s)}>
              {MEAL_LABEL[s]}: {batchSlots.includes(s) ? 'marmita' : 'na hora'}
            </button>
          ))}
        </div>
        {batchSlots.length > 0 && (
          <label className="batch-days">Cada marmita rende
            <select value={batchDays} onChange={e => setBatchDays(Number(e.target.value))}>
              {[2, 3, 4].map(n => <option key={n} value={n}>{n} dias</option>)}
            </select>
          </label>
        )}
        <button className="primary" onClick={generate}>
          {p.plan ? <><RefreshCw size={15} /> Gerar nova semana</> : <><ChefHat size={15} /> Gerar cardápio da semana</>}
        </button>
        <p className="muted small">
          A receita é uma só para o casal. Só a proteína e a gordura mudam de porção para cada um bater a própria meta; os acompanhamentos são iguais.
        </p>
      </article>

      {restrictions.unrecognized.length > 0 && (
        <div className="alert"><AlertTriangle size={18} /><p>
          Não reconheci “{restrictions.unrecognized.join('”, “')}” nas alergias do Perfil. O app não consegue filtrar isso: confira os ingredientes de cada receita antes de cozinhar.
        </p></div>
      )}
      {noTargets.length > 0 && (
        <div className="alert"><AlertTriangle size={18} /><p>
          Faltam dados no Perfil de {noTargets.map(x => x.name || 'Pessoa').join(' e ')}. Enquanto isso, as porções dessa pessoa usam o tamanho padrão da receita.
        </p></div>
      )}
      {missing.length > 0 && (
        <div className="alert"><AlertTriangle size={18} /><p>
          Falta receita para {missing.map(s => MEAL_LABEL[s].toLowerCase()).join(', ')} nesta semana. Gere uma nova semana ou revise as alergias e metas no Perfil.
        </p></div>
      )}

      {!p.plan && <p className="muted small empty-note">Nenhum cardápio ainda. Escolha como cozinhar e toque em “Gerar cardápio da semana”.</p>}

      {p.plan && (
        <>
          <div className="subtabs" role="tablist">
            <button role="tab" aria-selected={view === 'semana'} className={view === 'semana' ? 'on' : ''} onClick={() => setView('semana')}>Semana</button>
            <button role="tab" aria-selected={view === 'compras'} className={view === 'compras' ? 'on' : ''} onClick={() => setView('compras')}>Lista de compras</button>
          </div>

          {view === 'semana' && dates.map(date => (
            <article className="panel day" key={date}>
              <h3>{labelDate(date)}</h3>
              {slots.map(slot => {
                const m = p.plan!.days[date][slot]
                const recipe = m && RECIPE_INDEX.get(m.recipeId)
                if (!m || !recipe) return null
                const eats = eatsSlot(p.active, slot)
                const po = eats ? portionFor(recipe, p.active, slot, p.foodIndex) : null
                const len = dates.filter(d => p.plan!.days[d][slot]?.cookDate === m.cookDate && p.plan!.days[d][slot]?.recipeId === m.recipeId).length
                return (
                  <button className="slot" key={slot} onClick={() => setOpen({ date, slot })}>
                    <small className="muted">{MEAL_LABEL[slot]}</small>
                    <b>{recipe.name}</b>
                    <span className="badges">
                      {m.mode === 'marmita'
                        ? <em className="badge batch"><Snowflake size={11} /> {m.cookDate === date ? `Cozinhar hoje para ${len} dias` : `Marmita de ${labelDate(m.cookDate).toLowerCase()}`}</em>
                        : <em className="badge"><Clock size={11} /> Na hora · {recipe.minutes} min</em>}
                    </span>
                    <small className="muted">
                      {po ? `${p.active.name || 'Você'}: ${r0(po.macros.kcal)} kcal · P ${r1(po.macros.protein)} · C líq. ${r1(po.macros.netCarbs)} · G ${r1(po.macros.fat)}` : `${p.active.name || 'Você'} não faz esta refeição`}
                    </small>
                  </button>
                )
              })}
            </article>
          ))}

          {view === 'compras' && <Shopping plan={p.plan} profiles={p.profiles} foodIndex={p.foodIndex} setPlan={p.setPlan} />}
        </>
      )}

      {open && p.plan && (
        <RecipeSheet
          open={open} plan={p.plan} profiles={p.profiles} foodIndex={p.foodIndex}
          onClose={() => setOpen(null)} addEntry={p.addEntry}
          onSwap={id => { p.setPlan(swapMeal(p.plan!, open.date, open.slot, id)) }}
        />
      )}
    </div>
  )
}

function Shopping({ plan, profiles, foodIndex, setPlan }: {
  plan: WeekPlan; profiles: Profile[]; foodIndex: Map<string, Food>; setPlan: Props['setPlan']
}) {
  const items = useMemo(() => shoppingList(plan, profiles, foodIndex), [plan, profiles, foodIndex])
  const groups = new Map<string, typeof items>()
  for (const it of items) {
    const g = foodIndex.get(it.foodId)?.group ?? 'Outros'
    groups.set(g, [...(groups.get(g) ?? []), it])
  }
  const toggle = (id: string) => setPlan(pl => pl && ({ ...pl, checked: pl.checked.includes(id) ? pl.checked.filter(x => x !== id) : [...pl.checked, id], updatedAt: Date.now() }))
  return (
    <div className="shopping">
      <p className="muted small">
        Quantidades somadas para o casal e a semana toda, no <b>peso do alimento pronto</b>. Carnes e peixes perdem peso ao cozinhar:
        ao comprar cru, leve cerca de 30% a mais.
      </p>
      {[...groups.entries()].map(([group, list]) => (
        <article className="panel" key={group}>
          <h3>{group}</h3>
          {list.map(it => {
            const key = it.foodId + (it.lf ? '|lf' : '')
            const done = plan.checked.includes(key)
            return (
              <label className={done ? 'shop-item done' : 'shop-item'} key={key}>
                <input type="checkbox" checked={done} onChange={() => toggle(key)} />
                <span>{foodIndex.get(it.foodId)?.name ?? it.foodId}{it.lf && <em className="lf"> · sem lactose</em>}</span>
                <b>{amount(it.foodId, it.grams)}</b>
              </label>
            )
          })}
        </article>
      ))}
    </div>
  )
}

function RecipeSheet({ open, plan, profiles, foodIndex, onClose, onSwap, addEntry }: {
  open: { date: string; slot: MealId }
  plan: WeekPlan
  profiles: Profile[]
  foodIndex: Map<string, Food>
  onClose: () => void
  onSwap: (recipeId: string) => void
  addEntry: Props['addEntry']
}) {
  const [done, setDone] = useState<string[]>([])
  const [swapping, setSwapping] = useState(false)
  const m = plan.days[open.date][open.slot]
  const recipe = m && RECIPE_INDEX.get(m.recipeId)
  const eaters = profiles.filter(x => eatsSlot(x, open.slot))
  const portions: Portion[] = recipe ? eaters.map(x => portionFor(recipe, x, open.slot, foodIndex)) : []
  const alternatives = useMemo(
    () => candidatesFor(open.slot, profiles, foodIndex, householdRestrictions(profiles)).filter(r => r.id !== recipe?.id),
    [open.slot, profiles, foodIndex, recipe?.id],
  )
  if (!m || !recipe) return null

  const register = (po: Portion) => {
    for (const i of po.ingredients) addEntry({ personId: po.personId, date: open.date, meal: open.slot, foodId: i.foodId, grams: i.grams })
    setDone(d => [...d, po.personId])
  }

  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={recipe.name} onClick={e => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{swapping ? 'Trocar receita' : recipe.name}</h3>
          <button className="icon-btn" aria-label="Fechar" onClick={onClose}><X size={18} /></button>
        </div>

        {swapping ? (
          <div className="results">
            {alternatives.length === 0 && <p className="muted small">Nenhuma outra receita serve para vocês dois nesta refeição.</p>}
            {alternatives.map(r => (
              <button className="result" key={r.id} onClick={() => { onSwap(r.id); setSwapping(false) }}>
                <span>{r.name}</span><small className="muted">{r.minutes} min · dura {r.fridgeDays} {r.fridgeDays === 1 ? 'dia' : 'dias'} na geladeira</small>
              </button>
            ))}
            <button className="ghost wide" onClick={() => setSwapping(false)}>Voltar</button>
          </div>
        ) : (
          <>
            <p className="muted small">
              {MEAL_LABEL[open.slot]} · {labelDate(open.date)} · {recipe.minutes} min · dura {recipe.fridgeDays} {recipe.fridgeDays === 1 ? 'dia' : 'dias'} na geladeira
              {m.mode === 'marmita' && ` · marmita cozinhada ${labelDate(m.cookDate).toLowerCase()}`}
            </p>
            <table className="ing">
              <thead><tr><th>Ingrediente</th>{eaters.map(x => <th key={x.id}>{x.name || 'Pessoa'}</th>)}</tr></thead>
              <tbody>
                {recipe.ingredients.map((ing, idx) => (
                  <tr key={ing.foodId + idx}>
                    <td>{foodIndex.get(ing.foodId)?.name ?? ing.foodId}</td>
                    {portions.map((po, k) => <td key={po.personId}>{amount(ing.foodId, po.ingredients[idx].grams)}{eaters[k].lactoseFree && isDairy(foodIndex.get(ing.foodId) ?? ({ group: '', name: '' } as Food)) && <small className="lf"> sem lactose</small>}</td>)}
                  </tr>
                ))}
                <tr className="tot"><td>Calorias</td>{portions.map(po => <td key={po.personId}>{r0(po.macros.kcal)} kcal</td>)}</tr>
                <tr><td>Proteína</td>{portions.map(po => <td key={po.personId}>{r1(po.macros.protein)} g</td>)}</tr>
                <tr><td>Carb. líquido</td>{portions.map(po => <td key={po.personId}>{r1(po.macros.netCarbs)} g</td>)}</tr>
                <tr><td>Gordura</td>{portions.map(po => <td key={po.personId}>{r1(po.macros.fat)} g</td>)}</tr>
              </tbody>
            </table>
            <p className="muted small">Sal, ervas, pimenta e gotas de limão são livres. Pesos do alimento pronto.</p>
            <ol className="steps">{recipe.steps.map(s => <li key={s}>{s}</li>)}</ol>
            <div className="sheet-actions wrap">
              <button className="ghost" onClick={() => setSwapping(true)}>Trocar receita</button>
              {portions.map((po, i) => {
                const name = eaters[i].name || 'Pessoa'
                const registered = done.includes(po.personId)
                return (
                  <button key={po.personId} className="primary" disabled={registered} onClick={() => register(po)}>
                    {registered ? `Registrado: ${name}` : `Registrar no Diário: ${name}`}
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

