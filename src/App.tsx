import { useState } from 'react'
import { Activity, Apple, BarChart3, CalendarDays, Droplets, Dumbbell, Home, Moon, Plus, Sun, UserRound, Utensils, Flame } from 'lucide-react'
import Perfil from './Perfil'
import Casa from './Casa'
import Evolucao, { WeightChart } from './Evolucao'
import { WATER_STEP, waterGoalMl, waterId, weightSeries } from './track'
import { useSync } from './sync'
import Diario from './Diario'
import Cardapio from './Cardapio'
import { useAppData } from './store'
import { computePlan } from './nutrition'
import { dateKey, dayView, slotsFor } from './diary'

type Tab = 'Início' | 'Diário' | 'Evolução' | 'Cardápio' | 'Perfil'
const tabs: {name:Tab; icon: typeof Home}[] = [
  {name:'Início',icon:Home},{name:'Diário',icon:Utensils},{name:'Evolução',icon:BarChart3},{name:'Cardápio',icon:CalendarDays},{name:'Perfil',icon:UserRound}
]
export default function App() {
  const [tab,setTab] = useState<Tab>('Início')
  const [dark,setDark] = useState(true)
  const data = useAppData()
  const sync = useSync(data.raw)
  const {profiles,active,updateProfile:update} = data
  const plan = computePlan(active)
  const today = dayView(data.entries, data.foodIndex, active.id, dateKey())
  const kcalGoal = plan.status==='ok' ? plan.targets.kcal : 0
  const mealGoal = slotsFor(active.mealsPerDay).length
  const series = weightSeries(data.weights, active.id)
  const lastKg = series[series.length-1]?.kg
  const waterGoal = waterGoalMl(lastKg ?? active.weightKg)
  const waterMl = data.water.find(w=>w.id===waterId(active.id, dateKey()))?.ml ?? 0
  const addWater = (d:number)=>data.setWaterMl(active.id, dateKey(), waterMl+d)
  return <main className={dark?'app dark':'app light'}>
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Activity size={21}/></span><div><b>VIVA<span>+</span></b><small>NUTRIÇÃO & EVOLUÇÃO</small></div></div>
      <div className="side-label">MENU PRINCIPAL</div>
      <nav>{tabs.map(({name,icon:Icon})=><button key={name} className={tab===name?'nav-item active':'nav-item'} onClick={()=>setTab(name)}><Icon size={18}/>{name}</button>)}</nav>
      <div className="sidebar-bottom"><div className="coach-card"><span>✨</span><b>Um passo de cada vez.</b><small>Consistência constrói resultados.</small></div><button className="theme-btn" onClick={()=>setDark(!dark)}>{dark?<Sun size={17}/>:<Moon size={17}/>} Tema {dark?'claro':'escuro'}</button></div>
    </aside>
    <section className="content">
      <header><div><span className="eyebrow">SEU ESPAÇO DE EVOLUÇÃO</span><h1>{tab==='Início'?'Olá! Vamos evoluir hoje?':tab}</h1><p>Pequenas escolhas, grandes mudanças.</p></div><button className="avatar" aria-label={'Perfil de '+active.name} onClick={()=>setTab('Perfil')}>{(active.name||'?').trim().charAt(0).toUpperCase()}</button></header>
      {tab==='Início'?<>
        <section className="hero"><div><span className="pill"><Flame size={13}/> FOCO NO PROCESSO</span><h2>Seu progresso começa<br/>com <em>uma escolha.</em></h2><p>Cuide de você hoje. O resultado vem com a constância.</p><button className="primary" onClick={()=>setTab('Diário')}><Plus size={17}/> Registrar refeição</button></div><div className="hero-art"><div className="orbit orbit-one"></div><div className="orbit orbit-two"></div><div className="hero-icon"><Apple size={66}/></div><span className="spark spark-a">✦</span><span className="spark spark-b">✧</span></div></section>
        <div className="section-heading"><div><span className="eyebrow">RESUMO DE HOJE</span><h3>Seu dia em números</h3></div><span className="date-label">Hoje</span></div>
        <div className="stats-grid">
          <article className="stat-card"><div className="stat-top"><span className="stat-icon green"><Flame size={18}/></span><span className="muted">Energia</span></div><strong>{Math.round(today.totals.kcal)} <small>kcal</small></strong><div className="progress"><i style={{width:(kcalGoal?Math.min(100,today.totals.kcal/kcalGoal*100):0)+'%'}}/></div><small className="muted">{kcalGoal?`Meta: ${kcalGoal} kcal`:'Meta ainda não definida'}</small></article>
          <article className="stat-card"><div className="stat-top"><span className="stat-icon orange"><Utensils size={18}/></span><span className="muted">Refeições</span></div><strong>{today.mealsWithEntries} <small>/ {mealGoal}</small></strong><div className="progress"><i style={{width:Math.min(100,today.mealsWithEntries/mealGoal*100)+'%'}}/></div><small className="muted">{today.mealsWithEntries?'Continue assim':'Registre sua primeira refeição'}</small></article>
          <article className="stat-card"><div className="stat-top"><span className="stat-icon blue"><Droplets size={18}/></span><span className="muted">Água</span></div><strong>{waterMl} <small>/ {waterGoal} ml</small></strong><div className="progress"><i style={{width:Math.min(100,waterMl/waterGoal*100)+'%'}}/></div><div className="water-actions"><button className="text-action" onClick={()=>addWater(WATER_STEP)}>+ copo ({WATER_STEP} ml)</button><button className="text-action" disabled={waterMl<=0} onClick={()=>addWater(-WATER_STEP)}>− copo</button></div></article>
          <article className="stat-card"><div className="stat-top"><span className="stat-icon purple"><Dumbbell size={18}/></span><span className="muted">Atividade</span></div><strong>0 <small>min</small></strong><div className="progress"><i style={{width:'0%'}}/></div><small className="muted">Movimente-se no seu ritmo</small></article>
        </div>
        <div className="lower-grid"><article className="panel"><div className="panel-heading"><div><span className="eyebrow">ACOMPANHAMENTO</span><h3>Evolução do peso</h3></div><span className="panel-icon"><BarChart3 size={18}/></span></div>{series.length>=2?<><WeightChart series={series} target={active.targetWeightKg}/><button className="text-action" onClick={()=>setTab('Evolução')}>Ver evolução completa</button></>:<div className="empty-chart"><div className="chart-lines"><i/><i/><i/></div><div className="chart-placeholder"><Activity size={25}/><b>{series.length===1?lastKg+' kg registrado':'Sua evolução aparecerá aqui'}</b><span>{series.length===1?'Registre de novo para ver o gráfico.':'Registre seu peso para acompanhar sua jornada.'}</span><button className="primary" onClick={()=>setTab('Evolução')}>Registrar peso</button></div></div>}</article><article className="panel habit-panel"><div className="panel-heading"><div><span className="eyebrow">CONSTÂNCIA</span><h3>Hábitos de hoje</h3></div><span className="panel-icon"><Activity size={18}/></span></div><div className="habit-row"><span className="habit-dot"/>Beber água ao longo do dia<span className="habit-status">{waterMl>=waterGoal?'Meta batida':waterMl>0?'Em andamento':'Comece hoje'}</span></div><div className="habit-row"><span className="habit-dot"/>Fazer escolhas conscientes<span className="habit-status">Comece hoje</span></div><div className="habit-row"><span className="habit-dot"/>Movimentar o corpo<span className="habit-status">Comece hoje</span></div></article></div>
      </>:tab==='Diário'?<Diario profiles={profiles} active={active} setActiveId={data.setActiveId} entries={data.entries} foods={data.foods} foodIndex={data.foodIndex} addEntry={data.addEntry} updateEntry={data.updateEntry} removeEntry={data.removeEntry} addCustomFood={data.addCustomFood}/>:tab==='Cardápio'?<Cardapio profiles={profiles} active={active} setActiveId={data.setActiveId} plan={data.plan} setPlan={data.setPlan} foodIndex={data.foodIndex} addEntry={data.addEntry}/>:tab==='Evolução'?<Evolucao profiles={profiles} active={active} setActiveId={data.setActiveId} weights={data.weights} logWeight={data.logWeight} removeWeight={data.removeWeight} water={data.water}/>:tab==='Perfil'?<><Perfil profiles={profiles} update={update}/><Casa sync={sync}/></>:<section className="panel coming"><span className="panel-icon"><Activity size={22}/></span><h2>{tab}</h2><p>Esta área será construída na próxima etapa. A estrutura visual inicial já está preparada.</p><button className="primary" onClick={()=>setTab('Início')}><Home size={16}/> Voltar ao início</button></section>}
      <footer>VIVA+ <span>•</span> Sua jornada, no seu ritmo.</footer>
    </section>
    <nav className="mobile-nav">{tabs.map(({name,icon:Icon})=><button key={name} className={tab===name?'selected':''} onClick={()=>setTab(name)}><Icon size={19}/><small>{name}</small></button>)}</nav>
  </main>
}