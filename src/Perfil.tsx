import { useState } from 'react'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import './perfil.css'
import { DISLIKE_GROUPS } from './recipes'
import {
  computePlan,
  type ActivityLevel,
  type CarbMode,
  type HealthFlag,
  type Profile,
  type Sex,
} from './nutrition'

interface Props {
  profiles: Profile[]
  update: (id: string, patch: Partial<Profile>) => void
}

const ACTIVITY: { v: ActivityLevel; label: string }[] = [
  { v: 'sedentario', label: 'Sedentário (pouco ou nenhum exercício)' },
  { v: 'leve', label: 'Leve (1–3 treinos por semana)' },
  { v: 'moderado', label: 'Moderado (3–5 treinos por semana)' },
  { v: 'intenso', label: 'Intenso (6–7 treinos por semana)' },
]

const CARB: { v: CarbMode; label: string; hint: string }[] = [
  { v: 'moderado', label: 'Moderado', hint: '100–150 g de carboidrato por dia' },
  { v: 'low', label: 'Low carb', hint: '50–100 g por dia' },
  { v: 'keto', label: 'Cetogênico', hint: '20–35 g líquidos por dia' },
]

const FLAGS: { v: HealthFlag; label: string }[] = [
  { v: 'diabetes', label: 'Diabetes' },
  { v: 'hipertensao', label: 'Hipertensão' },
  { v: 'doenca_renal', label: 'Doença renal' },
  { v: 'doenca_hepatica', label: 'Doença hepática' },
  { v: 'gestante_lactante', label: 'Gestante ou amamentando' },
  { v: 'historico_transtorno_alimentar', label: 'Histórico de transtorno alimentar' },
]

const num = (s: string): number | undefined => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : undefined
}

export default function Perfil({ profiles, update }: Props) {
  const [idx, setIdx] = useState(0)
  const p = profiles[idx] ?? profiles[0]
  const set = (patch: Partial<Profile>) => update(p.id, patch)
  const plan = computePlan(p)

  const toggleFlag = (f: HealthFlag) =>
    set({ flags: p.flags.includes(f) ? p.flags.filter(x => x !== f) : [...p.flags, f] })

  return (
    <div className="perfil">
      <div className="person-tabs" role="tablist">
        {profiles.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={i === idx} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)}>
            {x.name || `Pessoa ${i + 1}`}
          </button>
        ))}
      </div>

      <div className="perfil-grid">
        <article className="panel form">
          <span className="eyebrow">DADOS</span>
          <h3>Sobre {p.name || 'você'}</h3>
          <p className="muted small">Tudo é opcional. As metas aparecem quando os dados essenciais estiverem preenchidos.</p>

          <label>Nome<input value={p.name} onChange={e => set({ name: e.target.value })} /></label>
          <div className="row2">
            <label>Sexo
              <select value={p.sex ?? ''} onChange={e => set({ sex: (e.target.value || undefined) as Sex | undefined })}>
                <option value="">—</option><option value="F">Feminino</option><option value="M">Masculino</option>
              </select>
            </label>
            <label>Idade<input inputMode="numeric" value={p.age ?? ''} onChange={e => set({ age: num(e.target.value) })} /></label>
          </div>
          <div className="row2">
            <label>Altura (cm)<input inputMode="decimal" value={p.heightCm ?? ''} onChange={e => set({ heightCm: num(e.target.value) })} /></label>
            <label>Peso atual (kg)<input inputMode="decimal" value={p.weightKg ?? ''} onChange={e => set({ weightKg: num(e.target.value) })} /></label>
          </div>
          <div className="row2">
            <label>Peso-alvo (kg)<input inputMode="decimal" value={p.targetWeightKg ?? ''} onChange={e => set({ targetWeightKg: num(e.target.value) })} /></label>
            <label>Prazo (semanas)<input inputMode="numeric" value={p.weeksToGoal ?? ''} onChange={e => set({ weeksToGoal: num(e.target.value) })} /></label>
          </div>
          <label>Atividade física
            <select value={p.activity ?? ''} onChange={e => set({ activity: (e.target.value || undefined) as ActivityLevel | undefined })}>
              <option value="">—</option>
              {ACTIVITY.map(a => <option key={a.v} value={a.v}>{a.label}</option>)}
            </select>
          </label>
          <label>Refeições por dia
            <select value={p.mealsPerDay} onChange={e => set({ mealsPerDay: Number(e.target.value) })}>
              {[3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>

          <span className="eyebrow mt">MODO DE CARBOIDRATO</span>
          <div className="seg">
            {CARB.map(c => (
              <button key={c.v} className={p.carbMode === c.v ? 'on' : ''} onClick={() => set({ carbMode: c.v })}>
                <b>{c.label}</b><small>{c.hint}</small>
              </button>
            ))}
          </div>

          <span className="eyebrow mt">SAÚDE E RESTRIÇÕES</span>
          <div className="chips">
            {FLAGS.map(f => (
              <label key={f.v} className={p.flags.includes(f.v) ? 'chip on' : 'chip'}>
                <input type="checkbox" checked={p.flags.includes(f.v)} onChange={() => toggleFlag(f.v)} />{f.label}
              </label>
            ))}
          </div>
          <label className={p.lactoseFree ? 'chip on' : 'chip'}>
            <input type="checkbox" checked={!!p.lactoseFree} onChange={() => set({ lactoseFree: !p.lactoseFree })} />
            Uso todos os laticínios sem lactose (leite, muçarela, queijos, iogurte, manteiga)
          </label>
          <p className="muted small">Intolerância à lactose: marque a opção acima. O prato continua no cardápio e a lista de compras separa as versões sem lactose.</p>
          <label>Alergias (separe por vírgula)
            <input
              defaultValue={p.allergies.join(', ')}
              key={p.id}
              onBlur={e => set({ allergies: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
            />
          </label>
          <p className="muted small">Alergia remove o ingrediente do cardápio da casa toda, porque as receitas são únicas para o casal.</p>

          <span className="eyebrow mt">NÃO GOSTO</span>
          <div className="chips">
            {DISLIKE_GROUPS.map(g => {
              const on = (p.dislikes ?? []).includes(g.id)
              return (
                <label key={g.id} className={on ? 'chip on' : 'chip'}>
                  <input type="checkbox" checked={on} onChange={() => set({ dislikes: on ? (p.dislikes ?? []).filter(x => x !== g.id) : [...(p.dislikes ?? []), g.id] })} />{g.label}
                </label>
              )
            })}
          </div>
          <p className="muted small">Também vale para a casa toda: o que um marcar sai do cardápio dos dois.</p>
        </article>

        <article className="panel targets">
          <span className="eyebrow">METAS DIÁRIAS</span>
          <h3>Plano de {p.name || 'você'}</h3>

          {plan.status === 'incomplete' && (
            <p className="muted small">Faltam: {plan.missing.join(', ')}.</p>
          )}

          {plan.status === 'blocked' && (
            <div className="alert danger">
              <ShieldAlert size={18} />
              <div>{plan.reasons.map(r => <p key={r}>{r}</p>)}</div>
            </div>
          )}

          {plan.status === 'ok' && (
            <>
              <div className="kcal-big"><strong>{plan.targets.kcal}</strong><small>kcal por dia</small></div>
              <div className="macro-row">
                <div><b>{plan.targets.proteinG} g</b><small>Proteína</small></div>
                <div><b>{plan.targets.carbsG} g</b><small>Carboidrato</small></div>
                <div><b>{plan.targets.fatG} g</b><small>Gordura</small></div>
                <div><b>{plan.targets.fiberG} g</b><small>Fibras (mín.)</small></div>
              </div>
              <p className="muted small">
                Gasto estimado {plan.targets.tdee} kcal (metabolismo basal {plan.targets.bmr}). Déficit de {plan.targets.deficitKcal} kcal,
                ritmo estimado de {plan.targets.weeklyLossKg.toString().replace('.', ',')} kg por semana.
              </p>
            </>
          )}

          {plan.warnings.map(w => (
            <div className="alert" key={w}><AlertTriangle size={18} /><p>{w}</p></div>
          ))}
        </article>
      </div>
    </div>
  )
}
