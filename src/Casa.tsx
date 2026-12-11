import { useState } from 'react'
import { Copy, Home, LogOut, RefreshCw } from 'lucide-react'
import './casa.css'
import { groupCode, type useSync } from './sync'

type Sync = ReturnType<typeof useSync>

export default function Casa({ sync }: { sync: Sync }) {
  const { configured, state, busy, msg } = sync
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try { await navigator.clipboard.writeText(state.code ?? ''); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* sem permissão */ }
  }

  return (
    <section className="panel casa" aria-label="Casa e sincronização">
      <h2><Home size={18} /> Casa (sincronizar celulares)</h2>
      {!configured && <p className="muted">A sincronização ainda não foi configurada neste app. Seus dados ficam salvos só neste aparelho.</p>}
      {configured && !state.householdId && (
        <>
          <p className="muted">Um celular cria a casa e passa o código para o outro. Depois disso, o diário, os perfis e o cardápio ficam iguais nos dois.</p>
          <button className="primary" disabled={busy} onClick={() => void sync.createHouse()}>Criar casa neste celular</button>
          <label className="casa-join">
            Já tem um código? Digite aqui
            <input value={code} onChange={e => setCode(e.target.value)} placeholder="XXXX XXXX XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
          </label>
          <button disabled={busy || !code.trim()} onClick={() => void sync.joinHouse(code)}>Entrar na casa</button>
        </>
      )}
      {configured && state.householdId && (
        <>
          <p className="muted">Código da casa (para o outro celular):</p>
          <div className="casa-code">
            <strong>{groupCode(state.code ?? '')}</strong>
            <button onClick={() => void copy()} aria-label="Copiar código"><Copy size={16} /> {copied ? 'Copiado' : 'Copiar'}</button>
          </div>
          <p className="muted">
            {busy ? 'Sincronizando…' : state.lastSync ? 'Última sincronização: ' + new Date(state.lastSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Ainda não sincronizou.'}
          </p>
          <div className="casa-actions">
            <button className="primary" disabled={busy} onClick={() => void sync.syncNow()}><RefreshCw size={16} /> Sincronizar agora</button>
            <button disabled={busy} onClick={() => { if (window.confirm('Sair da casa? Os dados continuam neste celular, mas deixam de sincronizar.')) sync.leave() }}><LogOut size={16} /> Sair</button>
          </div>
        </>
      )}
      {msg && <p className="alert warn casa-msg" role="status">{msg}</p>}
    </section>
  )
}
