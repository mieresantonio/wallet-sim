#!/usr/bin/env node
/**
 * Verificación ligera de invariantes — wallet-sim
 * Sin dependencias: solo Node estándar.
 * Uso: node scripts/verify-data.mjs   (o `npm test`)
 * Sale con código 0 si todo pasa, ≠0 nombrando el invariante roto.
 *
 * Qué se importa de verdad: TODA la lógica de estado del módulo REAL
 * src/state.js (ruta ../src/state.js) — loadStoredState,
 * createWalletData, applyTransfer, applyCredit, toUnits/fromUnits,
 * validadores, semillas y generadores son los de la app, sin copias.
 *
 * Qué vive solo en la UI (src/App.jsx) y se verifica por ancla al
 * fuente, patrón de hash-lab/gas-calc (Ciclos 7–8): la etiqueta
 * persistente «Dirección demo — generada localmente, no operativa»
 * junto a cada dirección, los textos del faucet explícito y el aviso
 * de estado descartado. El texto fuente debe contener esas cadenas
 * exactas con sus conteos; el comportamiento DOM en sí (pintar la
 * etiqueta en pantalla) queda fuera del alcance de un script sin DOM
 * y no se finge: lo que se comprueba aquí es su presencia anclada en
 * los sitios exactos del componente.
 *
 * Invariantes (verificados de primera mano en los Ciclos 2, 3 y 4 con
 * humos ad hoc; este script los convierte en red permanente):
 *  - recuperación ante estado corrupto en localStorage: cualquier
 *    variante que no cumpla el esquema se descarta ENTERA y se
 *    arranca limpio con un estado válido; un estado válido se
 *    conserva intacto y sin estado no hay falso aviso
 *  - billetera nueva = saldo 0 exacto; el saldo solo llega por el
 *    faucet explícito y etiquetado «Recibir fondos de ejemplo
 *    (faucet simulado)» (applyCredit del módulo real)
 *  - aritmética interna entera en subunidades (SCALE = 10¹²):
 *    enviar/recibir conserva el total exacto, enviar el saldo
 *    completo deja exactamente 0 y ningún .toFixed( opera saldos
 *    en src/state.js (el redondeo es solo de presentación)
 *  - etiqueta «Dirección demo — generada localmente, no operativa»
 *    anclada ×2 (lista y detalle) + sufijo «— dirección demo» ×1
 *    en el historial
 * Todo es dato de ejemplo simulado: sin wallets, claves ni fondos reales.
 */
import { readFileSync } from 'node:fs'
import {
  ADDR_RE, HASH_RE, FAUCET, SCALE, WALLETS_KEY, TXS_KEY,
  seeds, seedTxs, createWalletData, applyTransfer, applyCredit,
  toUnits, fromUnits, isValidWallet, isValidWallets, isValidTx, isValidTxs,
  loadStoredState, fakeAddress, fakeHash,
} from '../src/state.js'

let failures = 0
let total = 0
function check(cond, msg) {
  total++
  if (cond) {
    console.log(`  ✓ ${msg}`)
  } else {
    console.error(`  ✗ ${msg}`)
    failures++
  }
}
function section(name) { console.log(`\n${name}`) }

console.log('wallet-sim — verificación de invariantes (todo simulado)')

section('Semillas, claves y formatos (módulo real src/state.js)')
check(WALLETS_KEY === 'walletsim-wallets' && TXS_KEY === 'walletsim-txs', `claves de localStorage = walletsim-wallets / walletsim-txs (actual: ${WALLETS_KEY} / ${TXS_KEY})`)
check(ADDR_RE.test(FAUCET), 'la dirección del faucet de ejemplo tiene formato 0x + 40 hex')
const seedWallets = seeds()
check(seedWallets.length === 3, `carteras de ejemplo = 3 (actual: ${seedWallets.length})`)
check(seedWallets.map((w) => w.id).join(',') === 'w1,w2,w3', `ids de ejemplo = w1,w2,w3 (actual: ${seedWallets.map((w) => w.id).join(',')})`)
check(
  seedWallets.map((w) => w.balance).join(',') === '2.45,5.8,0.75',
  `saldos de ejemplo = 2,45 / 5,80 / 0,75 (actual: ${seedWallets.map((w) => w.balance).join(', ')})`,
)
check(isValidWallets(seedWallets), 'las carteras de ejemplo cumplen el esquema (isValidWallets)')
check(seedWallets.every((w) => ADDR_RE.test(w.address)), 'las direcciones de ejemplo tienen formato 0x + 40 hex')
const seedTxList = seedTxs(seedWallets)
check(seedTxList.length === 2 && isValidTxs(seedTxList), `historial de ejemplo = 2 movimientos válidos (actual: ${seedTxList.length})`)
check(ADDR_RE.test(fakeAddress()), 'fakeAddress devuelve 0x + 40 hex')
check(HASH_RE.test(fakeHash()), 'fakeHash devuelve 0x + 64 hex')

section('Validadores de esquema (isValidWallet / isValidTx)')
const goodWallet = { id: 'w1', name: 'Prueba', address: '0x' + 'a'.repeat(40), balance: 1.5 }
const goodTx = { id: 't1', walletId: 'w1', type: 'sent', amount: 0.5, counterpart: '0x' + 'b'.repeat(40), hash: '0x' + 'c'.repeat(64), time: new Date().toISOString() }
check(isValidWallet(goodWallet) && isValidTx(goodTx), 'cartera y transacción bien formadas se aceptan')
check(!isValidWallet({ ...goodWallet, balance: '1.5' }), 'saldo como texto se rechaza')
check(!isValidWallet({ ...goodWallet, balance: -1 }), 'saldo negativo se rechaza')
check(!isValidWallet({ ...goodWallet, balance: NaN }), 'saldo NaN se rechaza')
check(!isValidWallet({ ...goodWallet, address: 'no-es-direccion' }), 'dirección sin formato se rechaza')
check(!isValidWallet({ ...goodWallet, name: '   ' }), 'nombre vacío se rechaza')
check(!isValidWallets([goodWallet, goodWallet]), 'ids duplicados se rechazan')
check(!isValidWallets([]), 'lista de carteras vacía se rechaza')
check(!isValidTx({ ...goodTx, time: undefined }), 'transacción sin fecha (time) se rechaza')
check(!isValidTx({ ...goodTx, type: 'pending' }), 'tipo de transacción distinto de sent/received se rechaza')
check(!isValidTx({ ...goodTx, amount: 0 }), 'importe cero en transacción se rechaza')

section('Recuperación ante estado corrupto en localStorage (loadStoredState real)')
const mockGetItem = (map) => (k) => (k in map ? map[k] : null)
const sinEstado = loadStoredState(() => null)
check(sinEstado.discarded === false, 'sin estado guardado: discarded = false (sin falso aviso)')
check(sinEstado.wallets.length === 3 && isValidWallets(sinEstado.wallets) && isValidTxs(sinEstado.txs), 'sin estado guardado: arranque limpio con el estado de ejemplo válido')
const storedValid = loadStoredState(mockGetItem({ [WALLETS_KEY]: JSON.stringify([goodWallet]), [TXS_KEY]: JSON.stringify([goodTx]) }))
check(storedValid.discarded === false, 'estado válido guardado: discarded = false')
check(
  storedValid.wallets.length === 1 && storedValid.wallets[0].balance === 1.5 && storedValid.txs.length === 1,
  'estado válido guardado: se conserva intacto (saldo 1,5 y su transacción)',
)
const CORRUPT_CASES = [
  ['JSON no parseable', { [WALLETS_KEY]: '{no-json', [TXS_KEY]: '[]' }],
  ['objeto suelto en vez de lista de carteras', { [WALLETS_KEY]: JSON.stringify({ id: 'w1' }), [TXS_KEY]: '[]' }],
  ['lista de carteras vacía', { [WALLETS_KEY]: '[]', [TXS_KEY]: '[]' }],
  ['saldo como texto', { [WALLETS_KEY]: JSON.stringify([{ ...goodWallet, balance: '1.5' }]), [TXS_KEY]: '[]' }],
  ['saldo negativo', { [WALLETS_KEY]: JSON.stringify([{ ...goodWallet, balance: -1 }]), [TXS_KEY]: '[]' }],
  ['dirección sin formato válido', { [WALLETS_KEY]: JSON.stringify([{ ...goodWallet, address: 'no-es-direccion' }]), [TXS_KEY]: '[]' }],
  ['ids de cartera duplicados', { [WALLETS_KEY]: JSON.stringify([goodWallet, goodWallet]), [TXS_KEY]: '[]' }],
  ['transacción sin time', { [WALLETS_KEY]: JSON.stringify([goodWallet]), [TXS_KEY]: JSON.stringify([{ ...goodTx, time: undefined }]) }],
  ['transacción con hash sin formato', { [WALLETS_KEY]: JSON.stringify([goodWallet]), [TXS_KEY]: JSON.stringify([{ ...goodTx, hash: '0x123' }]) }],
]
for (const [name, map] of CORRUPT_CASES) {
  const r = loadStoredState(mockGetItem(map))
  check(
    r.discarded === true && r.wallets.length === 3 && isValidWallets(r.wallets) && isValidTxs(r.txs),
    `corrupto (${name}): se descarta todo, discarded = true y arranque limpio válido`,
  )
}
const throwing = loadStoredState(() => { throw new Error('localStorage no disponible') })
check(throwing.discarded === true && isValidWallets(throwing.wallets), 'getItem que lanza: se descarta y se arranca limpio válido (sin excepción)')

section('Cartera nueva = 0 y faucet explícito (createWalletData / applyCredit reales)')
const nueva = createWalletData('Ahorros 2')
check(Object.is(nueva.balance, 0), `cartera nueva: saldo exactamente 0 (actual: ${nueva.balance})`)
check(nueva.name === 'Ahorros 2' && ADDR_RE.test(nueva.address) && isValidWallet(nueva), 'cartera nueva: nombre conservado, dirección con formato y esquema válido')
check(createWalletData('Otra').balance === 0, 'segunda cartera nueva: también nace a 0 (nunca saldo inicial regalado)')
let faucetWallet = [{ ...createWalletData('Faucet'), id: 'fx' }]
faucetWallet = applyCredit(faucetWallet, 'fx', 0.35).wallets
faucetWallet = applyCredit(faucetWallet, 'fx', 0.35).wallets
check(faucetWallet[0].balance === 0.7, `faucet explícito: 0 + 0,35 + 0,35 = 0,7 exactos (actual: ${faucetWallet[0].balance})`)
check(applyCredit([{ ...goodWallet, id: 'g' }], 'g', 0.35).amount === 0.35, 'applyCredit devuelve el importe efectivo acreditado (0,35)')

section('Aritmética interna entera en subunidades (SCALE = 10¹²)')
check(SCALE === 1_000_000_000_000, `SCALE = 10¹² subunidades por test ETH (actual: ${SCALE})`)
check(toUnits(2.45) === 2450000000000 && fromUnits(2450000000000) === 2.45, 'toUnits/fromUnits: 2,45 ↔ 2.450.000.000.000 subunidades')
check(toUnits(0.30000000000000004) === 300000000000, `la trampa de coma flotante 0,30000000000000004 se cuantiza a 0,3 exacto en subunidades (actual: ${toUnits(0.30000000000000004)})`)
const pair = [
  { id: 'a', name: 'Origen', address: fakeAddress(), balance: 2.45 },
  { id: 'b', name: 'Destino', address: fakeAddress(), balance: 0.75 },
]
const diag = applyTransfer(pair, 'a', 'b', 0.12345)
check(diag.amount === 0.12345, `caso del diagnóstico: importe efectivo aplicado = 0,12345 (actual: ${diag.amount})`)
check(
  diag.wallets[0].balance === 2.32655 && diag.wallets[1].balance === 0.87345,
  `caso del diagnóstico: 2,45 − 0,12345 = 2,32655 y 0,75 + 0,12345 = 0,87345 (actual: ${diag.wallets[0].balance} / ${diag.wallets[1].balance})`,
)
check(
  diag.wallets[0].balance + diag.wallets[1].balance === 3.2,
  `caso del diagnóstico: el total se conserva exacto en 3,2 (actual: ${diag.wallets[0].balance + diag.wallets[1].balance})`,
)
check(
  toUnits(diag.wallets[0].balance) + toUnits(diag.wallets[1].balance) === toUnits(3.2),
  'caso del diagnóstico: el total en subunidades enteras también se conserva',
)
const full = applyTransfer(diag.wallets, 'a', 'b', diag.wallets[0].balance)
check(Object.is(full.wallets[0].balance, 0), 'enviar el saldo completo deja exactamente 0 (Object.is)')
const external = applyTransfer([{ ...goodWallet, id: 'a', balance: 2.45 }], 'a', null, 0.5)
check(external.wallets[0].balance === 1.95 && external.amount === 0.5, `envío a destino externo: descuenta el importe exacto 2,45 − 0,5 = 1,95 (actual: ${external.wallets[0].balance})`)
// Conservación determinista: lista fija de importes con decimales
// «difíciles»; tras cada transferencia el total en subunidades es el inicial.
let stress = [
  { id: 'a', name: 'A', address: fakeAddress(), balance: 5 },
  { id: 'b', name: 'B', address: fakeAddress(), balance: 5 },
]
const START_UNITS = toUnits(5) + toUnits(5)
for (const amt of [0.1, 0.2, 0.07, 1.005, 0.123456789, 0.33333, 0.00001]) {
  stress = applyTransfer(stress, 'a', 'b', amt).wallets
  stress = applyTransfer(stress, 'b', 'a', amt / 2).wallets
}
check(
  toUnits(stress[0].balance) + toUnits(stress[1].balance) === START_UNITS,
  `conservación tras 14 transferencias con decimales difíciles: total en subunidades = ${START_UNITS} (actual: ${toUnits(stress[0].balance) + toUnits(stress[1].balance)})`,
)
const stateSource = readFileSync(new URL('../src/state.js', import.meta.url), 'utf8')
check(!stateSource.includes('.toFixed('), 'ancla: src/state.js no aplica ningún .toFixed( a los saldos (el redondeo es solo de presentación en la UI)')
check(!stateSource.includes('0.5 + Math.random()'), 'ancla: sin resto del patrón viejo de saldo inicial aleatorio (0.5 + Math.random()) en src/state.js')

section('Anclas a la UI (src/App.jsx): faucet etiquetado, aviso y etiqueta demo persistente')
const appSource = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const count = (s) => appSource.split(s).length - 1
check(count('Recibir fondos de ejemplo (faucet simulado)') >= 1, 'ancla: el faucet se nombra explícitamente «Recibir fondos de ejemplo (faucet simulado)» en App.jsx')
check(count('creada con 0 test ETH') === 1, 'ancla: el mensaje de creación dice «creada con 0 test ETH»')
check(count('Una cartera nueva empieza con 0 test ETH') === 1, 'ancla: la pista del formulario dice «Una cartera nueva empieza con 0 test ETH»')
check(count('Fondos de ejemplo recibidos') === 1, 'ancla: el crédito del faucet se anuncia como «Fondos de ejemplo recibidos» desde el faucet simulado')
check(count('no tenían el formato esperado') === 1, 'ancla: el aviso visible de estado descartado («no tenían el formato esperado») está en App.jsx')
check(
  count('Dirección demo — generada localmente, no operativa') === 2,
  `ancla: la etiqueta exacta «Dirección demo — generada localmente, no operativa» aparece ×2 junto a la dirección, en lista y en detalle (actual: ${count('Dirección demo — generada localmente, no operativa')})`,
)
check(count('— dirección demo') === 1, 'ancla: el historial sufija cada contraparte con «— dirección demo»')
check(count('Copiar dirección simulada') === 1, 'ancla: el botón de copia se llama «Copiar dirección simulada»')

console.log('')
if (failures > 0) {
  console.error(`FALLO: ${failures} de ${total} comprobación(es) no superada(s) en wallet-sim.`)
  process.exit(1)
}
console.log(`OK: todos los invariantes de wallet-sim se cumplen (${total} comprobaciones: estado corrupto descartado con arranque limpio, cartera nueva a 0 con faucet etiquetado, aritmética entera que conserva el total y etiqueta demo persistente junto a la dirección).`)
