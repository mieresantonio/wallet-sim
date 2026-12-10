import { useEffect, useMemo, useState } from 'react'
import {
  Wallet, Send, ArrowDownLeft, ArrowUpRight, Plus, ShieldAlert,
  Copy, Check, Trash2, Coins, History, Inbox, Sparkles
} from 'lucide-react'

import {
  ADDR_RE, FAUCET, WALLETS_KEY, TXS_KEY, fakeHash, seeds, seedTxs,
  createWalletData, loadStoredState, applyTransfer, applyCredit, toUnits,
} from './state.js'

// La carga inicial ocurre una sola vez y valida la FORMA del estado
// guardado antes de que la interfaz confíe en él: si los datos de
// localStorage están corruptos o no cumplen el esquema, se descartan
// y se arranca limpio con los datos de ejemplo (con aviso visible).
const initial = loadStoredState((k) => { try { return localStorage.getItem(k) } catch { return null } })

export default function App() {
  const [wallets, setWallets] = useState(initial.wallets)
  const [txs, setTxs] = useState(initial.txs)
  const [storageDiscarded] = useState(initial.discarded)
  const [selectedId, setSelectedId] = useState(wallets[0]?.id)
  const [filter, setFilter] = useState('all') // all | wallet | sent | received
  const [copied, setCopied] = useState('')
  const [newName, setNewName] = useState('')
  const [createMsg, setCreateMsg] = useState(null) // {kind:'ok'|'error', text}
  const [copyFailed, setCopyFailed] = useState(false)
  const [senderId, setSenderId] = useState(wallets[0]?.id)
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [sendMsg, setSendMsg] = useState(null) // {kind, text}
  const [receiveMsg, setReceiveMsg] = useState('')

  useEffect(() => { localStorage.setItem(WALLETS_KEY, JSON.stringify(wallets)) }, [wallets])
  useEffect(() => { localStorage.setItem(TXS_KEY, JSON.stringify(txs)) }, [txs])

  const selected = wallets.find(w => w.id === selectedId) || wallets[0]
  const sender = wallets.find(w => w.id === senderId) || wallets[0]

  const visibleTxs = useMemo(() => {
    let list = txs.toSorted((a, b) => b.time.localeCompare(a.time))
    if (filter === 'wallet' && selected) list = list.filter(t => t.walletId === selected.id)
    if (filter === 'sent') list = list.filter(t => t.type === 'sent')
    if (filter === 'received') list = list.filter(t => t.type === 'received')
    return list
  }, [txs, filter, selected])

  const walletName = (addr) => {
    const w = wallets.find(x => x.address.toLowerCase() === addr.toLowerCase())
    return w ? w.name : null
  }
  const short = (a) => a ? `${a.slice(0, 6)}…${a.slice(-4)}` : ''

  function createWallet(e) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) { setCreateMsg({ kind: 'error', text: 'Escribe un nombre para la cartera simulada.' }); return }
    // Una cartera nueva nace a 0, como en el mundo real: crearla no
    // «regala» saldo. El saldo para jugar llega solo con la acción
    // explícita «Recibir fondos de ejemplo (faucet simulado)».
    const w = createWalletData(name)
    setWallets(prev => [...prev, w])
    setSelectedId(w.id); setSenderId(w.id); setNewName('')
    setCreateMsg({ kind: 'ok', text: `Cartera simulada «${name}» creada con 0 test ETH, como una cartera real recién creada. Queda seleccionada y también como cartera origen del formulario de envío. Para tener saldo de ejemplo, pulsa «Recibir fondos de ejemplo (faucet simulado)» en la cartera seleccionada.` })
  }

  function send(e) {
    e.preventDefault()
    setSendMsg(null)
    const amt = parseFloat(amount)
    if (!ADDR_RE.test(recipient.trim())) {
      setSendMsg({ kind: 'error', text: 'Dirección inválida: debe empezar por 0x y tener 40 caracteres hexadecimales (ejemplo: 0x + 40 caracteres).' }); return
    }
    if (!amount || isNaN(amt) || amt <= 0) {
      setSendMsg({ kind: 'error', text: 'El importe debe ser mayor que cero.' }); return
    }
    if (sender.address.toLowerCase() === recipient.trim().toLowerCase()) {
      setSendMsg({ kind: 'error', text: 'No puedes enviarte test ETH a ti mismo: elige otra cartera de destino.' }); return
    }
    if (toUnits(amt) > toUnits(sender.balance)) {
      setSendMsg({ kind: 'error', text: `Fondos insuficientes: tu saldo simulado es ${sender.balance.toFixed(4)} test ETH y quieres enviar ${amt} test ETH.` }); return
    }
    const hash = fakeHash(); const now = new Date().toISOString()
    const dest = wallets.find(w => w.address.toLowerCase() === recipient.trim().toLowerCase())
    // Aritmética en subunidades enteras: el importe aplicado es el mismo
    // en origen y destino, así el total se conserva y enviar el saldo
    // completo deja exactamente 0. El redondeo es solo al mostrar.
    const { wallets: nextWallets, amount: effective } = applyTransfer(wallets, sender.id, dest ? dest.id : null, amt)
    setWallets(nextWallets)
    const sentTx = { id: 't' + Date.now(), walletId: sender.id, type: 'sent', amount: effective, counterpart: recipient.trim(), hash, time: now }
    const extra = dest ? [{ id: 't' + Date.now() + 'r', walletId: dest.id, type: 'received', amount: effective, counterpart: sender.address, hash, time: now }] : []
    setTxs(prev => [sentTx, ...extra, ...prev])
    setSendMsg({ kind: 'ok', text: `Envío simulado completado: ${effective} test ETH a ${short(recipient.trim())}. Hash simulado: ${hash}.` })
    setAmount('')
  }

  // Faucet simulado: acción explícita y etiquetada para recibir fondos
  // de ejemplo. Es la ÚNICA vía por la que una cartera creada por el
  // usuario obtiene saldo (las carteras nuevas nacen a 0).
  function simulateReceive() {
    if (!selected) return
    const amt = +(0.1 + Math.random() * 0.4).toFixed(2)
    const { wallets: nextWallets, amount: credited } = applyCredit(wallets, selected.id, amt)
    setWallets(nextWallets)
    setTxs(prev => [{ id: 't' + Date.now(), walletId: selected.id, type: 'received', amount: credited, counterpart: FAUCET, hash: fakeHash(), time: new Date().toISOString() }, ...prev])
    setReceiveMsg(`Fondos de ejemplo recibidos: +${credited} test ETH desde el faucet simulado (grifo de ejemplo). No son fondos reales.`)
  }

  function resetDemo() {
    const w = seeds()
    setWallets(w); setTxs(seedTxs(w)); setSelectedId(w[0].id); setSenderId(w[0].id)
    setSendMsg(null); setCreateMsg({ kind: 'ok', text: 'Demo reiniciada con las 3 carteras de ejemplo.' }); setReceiveMsg('')
    localStorage.removeItem(WALLETS_KEY); localStorage.removeItem(TXS_KEY)
  }

  async function copy(text) {
    // Solo se muestra «Copiada» si el portapapeles aceptó el texto;
    // si no hay API o falla, se avisa en vez de confirmarlo en falso.
    try {
      if (!navigator.clipboard?.writeText) throw new Error('sin portapapeles')
      await navigator.clipboard.writeText(text)
      setCopyFailed(false)
      setCopied(text); setTimeout(() => setCopied(''), 1500)
    } catch {
      setCopied('')
      setCopyFailed(true); setTimeout(() => setCopyFailed(false), 2000)
    }
  }

  return (
    <div className="wrap">
      <header>
        <div className="brand">
          <span className="logo"><Wallet size={26} /></span>
          <span className="sig-chip" aria-hidden="true" />
          <div>
            <h1>WalletSim</h1>
            <p className="sub">Simulador de wallet · test ETH · datos de ejemplo</p>
          </div>
        </div>
        <span className="pill"><ShieldAlert size={15} /> SIMULADO — sin cripto real</span>
      </header>

      <div className="banner" role="note">
        <ShieldAlert size={22} color="#f5c542" />
        <div>
          <strong>Todo aquí es simulado.</strong>
          <p>Las direcciones, saldos y transacciones son datos de ejemplo generados en tu navegador. No hay wallets reales, fondos reales ni conexión a ninguna red (mainnet o testnet). Nunca introduzcas una clave privada ni una frase semilla real: esta app no las pide ni las acepta.</p>
        </div>
      </div>

      {storageDiscarded && (
        <div className="msg error" role="alert" style={{ marginBottom: 16 }}>
          Los datos guardados en este navegador no tenían el formato esperado (estaban corruptos o venían de otra versión), así que se han descartado y la demo ha arrancado limpia con las carteras de ejemplo. No se ha perdido nada real: todo es simulado.
        </div>
      )}

      <div className="grid">
        <section className="card">
          <h2><Wallet size={20} /> Mis carteras simuladas</h2>
          <p className="hint">Toca una cartera para verla en detalle. Datos de ejemplo.</p>
          <div className="wallet-list">
            {wallets.map(w => (
              <button key={w.id} className={`wallet ${selected?.id === w.id ? 'active' : ''}`} onClick={() => setSelectedId(w.id)} aria-pressed={selected?.id === w.id}>
                <div className="row"><span className="name">{w.name}</span><span className="bal">{w.balance.toFixed(4)} test ETH</span></div>
                <div className="addr">{w.address}</div>
                <span className="demo-note">Dirección demo — generada localmente, no operativa</span>
              </button>
            ))}
          </div>
          <form onSubmit={createWallet}>
            <label htmlFor="newName">Crear otra cartera simulada</label>
            <input id="newName" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ej.: Ahorros 2" maxLength={40} />
            <button className="btn ghost" type="submit"><Plus size={18} /> Crear cartera simulada</button>
            <p className="hint" style={{ marginTop: 8 }}>Una cartera nueva empieza con 0 test ETH, igual que una real. El saldo de ejemplo solo se consigue con el botón «Recibir fondos de ejemplo (faucet simulado)».</p>
          </form>
          {createMsg && <div className={`msg ${createMsg.kind === 'error' ? 'error' : 'ok'}`} role={createMsg.kind === 'error' ? 'alert' : 'status'} aria-live="polite">{createMsg.text}</div>}
          <button className="btn ghost" onClick={resetDemo}><Trash2 size={17} /> Reiniciar demo (3 carteras de ejemplo)</button>
        </section>

        <section className="card">
          <h2><Coins size={20} /> Cartera seleccionada</h2>
          {selected ? (
            <div className="detail">
              <div className="row" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{selected.name}</strong><span className="pill">SIMULADA</span>
              </div>
              <div className="big">{selected.balance.toFixed(4)} test ETH</div>
              <div className="addr">{selected.address}</div>
              <div className="demo-note">Dirección demo — generada localmente, no operativa</div>
              <button className="btn ghost" onClick={() => copy(selected.address)}>
                {copied === selected.address ? <Check size={17} /> : <Copy size={17} />}
                {copied === selected.address ? 'Copiada' : copyFailed ? 'No se pudo copiar' : 'Copiar dirección simulada'}
              </button>
              <button className="btn" onClick={simulateReceive}><Sparkles size={18} /> Recibir fondos de ejemplo (faucet simulado)</button>
              {receiveMsg && <div className="msg ok">{receiveMsg}</div>}
            </div>
          ) : (
            <div className="empty"><Inbox size={28} /><p>No hay ninguna cartera seleccionada.</p></div>
          )}
        </section>

        <section className="card full">
          <h2><Send size={20} /> Enviar test ETH (simulado)</h2>
          <p className="hint">Elige la cartera origen, escribe la dirección destino y el importe. Todo es simulado: ningún fondo real se mueve.</p>
          <form onSubmit={send}>
            <label htmlFor="sender">Cartera origen</label>
            <select id="sender" value={senderId} onChange={e => setSenderId(e.target.value)}>
              {wallets.map(w => <option key={w.id} value={w.id}>{w.name} — {w.balance.toFixed(4)} test ETH</option>)}
            </select>
            <label htmlFor="recipient">Dirección destino (0x + 40 caracteres hex)</label>
            <input id="recipient" value={recipient} onChange={e => setRecipient(e.target.value)} placeholder="0x…" inputMode="text" />
            <p className="hint" style={{ marginTop: 6 }}>Consejo: copia la dirección de otra cartera simulada de la lista para ver cómo se actualizan ambos saldos.</p>
            <label htmlFor="amount">Importe (test ETH)</label>
            <input id="amount" type="number" step="any" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.1" />
            <button className="btn" type="submit"><Send size={18} /> Enviar (simulado)</button>
          </form>
          {sendMsg && <div className={`msg ${sendMsg.kind === 'error' ? 'error' : 'ok'}`} role="alert">{sendMsg.text}</div>}
        </section>

        <section className="card full">
          <h2><History size={20} /> Historial de transacciones</h2>
          <p className="hint">Transacciones simuladas, ordenadas de la más reciente a la más antigua. Hashes de ejemplo, no reales. El historial inicial es ilustrativo: los saldos de ejemplo de las carteras iniciales no se reconstruyen sumando solo esos dos movimientos.</p>
          <div className="filters" role="group" aria-label="Filtrar historial">
            {[['all', 'Todas'], ['wallet', 'Cartera seleccionada'], ['sent', 'Enviadas'], ['received', 'Recibidas']].map(([k, label]) => (
              <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)} aria-pressed={filter === k}>{label}</button>
            ))}
          </div>
          {visibleTxs.length === 0 ? (
            <div className="empty"><Inbox size={28} /><p>Sin transacciones simuladas para este filtro.</p><p>Envía test ETH o simula una recepción para verla aquí.</p></div>
          ) : visibleTxs.map(t => (
            <article key={t.id} className="tx">
              <span className={`icon ${t.type === 'sent' ? 'out' : 'in'}`}>{t.type === 'sent' ? <ArrowUpRight size={19} /> : <ArrowDownLeft size={19} />}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{t.type === 'sent' ? 'Enviada' : 'Recibida'} · simulada</strong>
                  <span className={`amt ${t.type === 'sent' ? 'out' : 'in'}`}>{t.type === 'sent' ? '−' : '+'}{t.amount.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 5 })} test ETH</span>
                </div>
                <div className="meta">
                  {t.type === 'sent' ? 'Para' : 'De'}: {walletName(t.counterpart) ? `${walletName(t.counterpart)} (${short(t.counterpart)})` : t.counterpart === FAUCET ? `Grifo de ejemplo (${short(t.counterpart)})` : short(t.counterpart)} — dirección demo
                  <br />Hash simulado: {t.hash}
                  <br />{new Date(t.time).toLocaleString('es-ES')} · Confirmada (simulada)
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>

      <footer>
        WalletSim — simulador educativo. Datos de ejemplo / simulado en toda la app. Sin wallets reales, sin claves privadas, sin frases semilla, sin fondos reales y sin conexión a ninguna blockchain.
      </footer>
    </div>
  )
}
