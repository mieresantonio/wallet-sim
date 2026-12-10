// Lógica de estado pura de WalletSim (sin React ni DOM), para poder
// probarla directamente en Node. Todo es simulado: direcciones y hashes
// de ejemplo generados en el navegador, sin fondos ni red reales.

const HEX = '0123456789abcdef'
const randHex = (n) => Array.from({ length: n }, () => HEX[Math.floor(Math.random() * 16)]).join('')
export const fakeAddress = () => '0x' + randHex(40)
export const fakeHash = () => '0x' + randHex(64)
export const ADDR_RE = /^0x[a-fA-F0-9]{40}$/
export const HASH_RE = /^0x[a-fA-F0-9]{64}$/
export const FAUCET = '0x' + 'f'.repeat(40)

export const WALLETS_KEY = 'walletsim-wallets'
export const TXS_KEY = 'walletsim-txs'

export const seeds = () => [
  { id: 'w1', name: 'Cartera principal', address: fakeAddress(), balance: 2.45 },
  { id: 'w2', name: 'Ahorros', address: fakeAddress(), balance: 5.80 },
  { id: 'w3', name: 'Trading demo', address: fakeAddress(), balance: 0.75 },
]
export const seedTxs = (wallets) => [
  { id: 't0', walletId: 'w1', type: 'received', amount: 1.0, counterpart: FAUCET, hash: fakeHash(), time: new Date(Date.now() - 86400000).toISOString() },
  { id: 't1', walletId: 'w1', type: 'sent', amount: 0.25, counterpart: wallets[1] ? wallets[1].address : FAUCET, hash: fakeHash(), time: new Date(Date.now() - 3600000).toISOString() },
]

// Una cartera NUEVA nace siempre a 0, como en el mundo real. El saldo
// para jugar solo llega mediante una acción explícita de faucet
// simulado («Recibir fondos de ejemplo»), nunca como saldo inicial.
export function createWalletData(name) {
  return { id: 'w' + Date.now(), name, address: fakeAddress(), balance: 0 }
}

/* ---------- dinero: precisión interna en subunidades enteras ---------- */
// Los saldos se mueven en subunidades enteras (10^12 por test ETH),
// como el wei respecto al ETH. La aritmética entera conserva el total
// exacto al enviar/recibir; el redondeo ocurre SOLO al mostrar
// (toFixed en la interfaz), nunca al guardar ni al operar.
export const SCALE = 1_000_000_000_000
export const toUnits = (n) => Math.round(n * SCALE)
export const fromUnits = (u) => u / SCALE

// Devuelve las carteras actualizadas y el importe efectivo aplicado
// (el mismo para origen y destino, así el total se conserva).
export function applyTransfer(wallets, senderId, destId, amount) {
  const units = toUnits(amount)
  const effective = fromUnits(units)
  const next = wallets.map(w => {
    if (w.id === senderId) return { ...w, balance: fromUnits(toUnits(w.balance) - units) }
    if (destId && w.id === destId) return { ...w, balance: fromUnits(toUnits(w.balance) + units) }
    return w
  })
  return { wallets: next, amount: effective }
}

export function applyCredit(wallets, walletId, amount) {
  const units = toUnits(amount)
  const next = wallets.map(w => (w.id === walletId ? { ...w, balance: fromUnits(toUnits(w.balance) + units) } : w))
  return { wallets: next, amount: fromUnits(units) }
}

/* ---------- validación del estado guardado ---------- */
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNonEmptyStr = (v) => typeof v === 'string' && v.length > 0

export function isValidWallet(w) {
  return isObj(w)
    && isNonEmptyStr(w.id)
    && typeof w.name === 'string' && w.name.trim().length > 0
    && typeof w.address === 'string' && ADDR_RE.test(w.address)
    && typeof w.balance === 'number' && Number.isFinite(w.balance) && w.balance >= 0
}

export function isValidWallets(v) {
  return Array.isArray(v) && v.length >= 1 && v.every(isValidWallet)
    && new Set(v.map(w => w.id)).size === v.length
}

export function isValidTx(t) {
  return isObj(t)
    && isNonEmptyStr(t.id) && isNonEmptyStr(t.walletId)
    && (t.type === 'sent' || t.type === 'received')
    && typeof t.amount === 'number' && Number.isFinite(t.amount) && t.amount > 0
    && typeof t.counterpart === 'string' && ADDR_RE.test(t.counterpart)
    && typeof t.hash === 'string' && HASH_RE.test(t.hash)
    && typeof t.time === 'string' && !Number.isNaN(Date.parse(t.time))
}

export function isValidTxs(v) {
  return Array.isArray(v) && v.every(isValidTx)
}

// Carga el estado guardado validando su FORMA antes de confiar en él.
// Si cualquier parte no cumple el esquema (datos corruptos, heredados
// de otra versión o manipulados), se descarta TODO el estado guardado
// y se arranca limpio con los datos de ejemplo, marcando `discarded`
// para que la interfaz avise. `getItem` se inyecta para poder probar
// esta función fuera del navegador.
export function loadStoredState(getItem) {
  const clean = (discarded) => {
    const w = seeds()
    return { wallets: w, txs: seedTxs(w), discarded }
  }
  try {
    const rawW = getItem(WALLETS_KEY)
    const rawT = getItem(TXS_KEY)
    if (rawW == null && rawT == null) return clean(false)
    const w = rawW == null ? null : JSON.parse(rawW)
    const t = rawT == null ? null : JSON.parse(rawT)
    if (isValidWallets(w) && isValidTxs(t)) return { wallets: w, txs: t, discarded: false }
    return clean(true)
  } catch {
    return clean(true)
  }
}
