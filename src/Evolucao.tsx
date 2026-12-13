import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import './evolucao.css'
import type { Profile } from './nutrition'
import { dateKey, labelDate, shiftDate } from './diary'
import { validKg, waterGoalMl, waterId, weeklyRate, weightSeries, type WaterDay, type WeightEntry } from './track'

interface Props {
  profiles: Profile[]
  active: Profile
  setActiveId: (id: string) => void
  weights: WeightEntry[]
  logWeight: (personId: string, date: string, kg: number) => void
  removeWeight: (id: string) => void
  water: WaterDay[]
}

const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const sign = (n: number) => (n > 0 ? '+' : '') + fmt(n)

export function WeightChart({ series, target }: { series: WeightEntry[]; target?: number }) {
  const W = 320, H = 150, P = 22
  if (series.length < 2) return null
  const vals = series.map(s => s.kg).concat(target ? [target] : [])
  const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1
  const t0 = Date.parse(series[0].date + 'T12:00:00'), t1 = Date.parse(series[series.length - 1].date + 'T12:00:00')
  const x = (d: string) => P + ((Date.parse(d + 'T12:00:00') - t0) / Math.max(1, t1 - t0)) * (W - 2 * P)
  const y = (v: number) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P)
  const pts = series.map(s => `${x(s.date).toFixed(1)},${y(s.kg).toFixed(1)}`).join(' ')
  const last = series[series.length - 1]
  return (
    <svg className="wchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfico da evolução do peso">
      {target && <><line x1={P} x2={W - P} y1={y(target)} y2={y(target)} className="wt" /><text x={W - P} y={y(target) - 4} textAnchor="end" className="wl">meta {fmt(target)}</text></>}
      <polyline points={pts} className="wline" />
      {series.map(s => <circle key={s.id} cx={x(s.date)} cy={y(s.kg)} r="3" className="wdot" />)}
      <text x={x(last.date)} y={y(last.kg) - 8} textAnchor="end" className="wl strong">{fmt(last.kg)} kg</text>
    </svg>
  )
}

export default function Evolucao(p: Props) {
  const [date, setDate] = useState(dateKey())
  const [kgText, setKgText] = useState('')
  const [err, setErr] = useState('')
  const series = useMemo(() => weightSeries(p.weights, p.active.id), [p.weights, p.active.id])
  const first = series[0], last = series[series.length - 1]
  const rate = weeklyRate(series)
  const target = p.active.targetWeightKg
  const goal = waterGoalMl(last?.kg ?? p.active.weightKg)
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(dateKey(), i - 6))
  const waterByDay = days.map(d => p.water.find(w => w.id === waterId(p.active.id, d))?.ml ?? 0)

  const save = () => {
    const kg = Number(kgText.replace(',', '.'))
    if (!validKg(kg)) { setErr('Digite um peso entre 20 e 400 kg.'); return }
    if (date > dateKey()) { setErr('A data não pode ser no futuro.'); return }
    setErr(''); p.logWeight(p.active.id, date, Math.round(kg * 10) / 10); setKgText('')
  }

  return (
    <div className="evolucao">
      <div className="person-tabs" role="tablist">
        {p.profiles.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={x.id === p.active.id} className={x.id === p.active.id ? 'on' : ''} onClick={() => p.setActiveId(x.id)}>{x.name || `Pessoa ${i + 1}`}</button>
        ))}
      </div>

      <article className="panel">
        <span className="eyebrow">REGISTRAR PESO</span>
        <div className="wform">
          <label>Peso (kg)<input inputMode="decimal" value={kgText} onChange={e => setKgText(e.target.value)} placeholder="ex.: 82,4" aria-label="Peso em kg" /></label>
          <label>Data<input type="date" value={date} max={dateKey()} onChange={e => setDate(e.target.value || dateKey())} aria-label="Data da pesagem" /></label>
          <button className="primary" onClick={save}>Registrar</button>
        </div>
        {err && <p className="werr" role="alert">{err}</p>}
        <p className="muted small">Pese-se sempre nas mesmas condições (ex.: de manhã, em jejum). O peso mais recente atualiza suas metas no Perfil.</p>
      </article>

      <article className="panel">
        <span className="eyebrow">EVOLUÇÃO DO PESO</span>
        {series.length === 0 && <p className="muted">Nenhum peso registrado ainda. Registre o primeiro acima.</p>}
        {series.length === 1 && <p className="muted">Primeiro registro: <b>{fmt(series[0].kg)} kg</b> em {labelDate(series[0].date)}. Registre de novo para ver o gráfico.</p>}
        <WeightChart series={series} target={target} />
        {last && (
          <div className="wstats">
            <div><b>{fmt(last.kg)}</b><small>atual (kg)</small></div>
            <div><b>{first && first !== last ? sign(last.kg - first.kg) : '—'}</b><small>desde o início</small></div>
            <div><b>{rate === null ? '—' : sign(rate)}</b><small>kg/semana (28 dias)</small></div>
            <div><b>{target ? fmt(Math.abs(last.kg - target)) : '—'}</b><small>{target ? (last.kg > target ? 'faltam p/ a meta (kg)' : 'abaixo da meta (kg)') : 'sem meta'}</small></div>
          </div>
        )}
        {rate !== null && rate < -1 && <p className="muted small wwarn">Ritmo acima de 1 kg por semana é rápido demais para a maioria das pessoas. Se não for acompanhamento profissional, considere subir as calorias.</p>}
      </article>

      {series.length > 0 && (
        <article className="panel">
          <span className="eyebrow">REGISTROS</span>
          {[...series].reverse().slice(0, 12).map(w => (
            <div className="wrow" key={w.id}>
              <span>{labelDate(w.date)}</span><b>{fmt(w.kg)} kg</b>
              <button className="icon-btn" aria-label={`Apagar peso de ${w.date}`} onClick={() => p.removeWeight(w.id)}><Trash2 size={15} /></button>
            </div>
          ))}
        </article>
      )}

      <article className="panel">
        <span className="eyebrow">ÁGUA NOS ÚLTIMOS 7 DIAS (meta {goal} ml)</span>
        <div className="wbars">
          {days.map((d, i) => (
            <div key={d} className="wbar" title={`${waterByDay[i]} ml`}>
              <i className={waterByDay[i] >= goal ? 'ok' : ''} style={{ height: Math.min(100, (waterByDay[i] / goal) * 100) + '%' }} />
              <small>{labelDate(d).slice(0, 3)}</small>
            </div>
          ))}
        </div>
      </article>
    </div>
  )
}
