# WalletSim — Aprende cómo funciona una wallet sin arriesgar nada real

> Simulador educativo de una wallet de criptomonedas: crea carteras, recibe fondos de ejemplo, envía test ETH y revisa tu historial. Todo simulado, en español, corriendo en tu navegador.

## Qué es

WalletSim es un simulador educativo de una wallet de criptomonedas, construido con React + Vite y con la interfaz en español. No es una wallet real: es el ensayo seguro antes de tocar una de verdad.

## Qué aprendes

- **El ciclo de vida de una wallet**: una cartera nueva nace a 0 y el saldo solo llega con un faucet explícito, igual que una cartera real recién creada: crearla no regala saldo.
- **A enviar con validación**: formato de dirección, importes cero o negativos rechazados, autoenvío rechazado y fondos insuficientes rechazados, con mensajes de error claros.
- **Que los saldos se mueven en subunidades enteras por dentro** (10¹² por test ETH, como el wei respecto al ETH): enviar y recibir conserva el total exacto y enviar el saldo completo deja exactamente 0; el redondeo ocurre solo al mostrar los saldos, nunca al operar ni al guardar.
- **A leer un historial de transacciones** con filtros (todas, cartera seleccionada, enviadas, recibidas).

## Cómo funciona

- **Carteras simuladas**: genera direcciones falsas (`0x` + 40 caracteres hexadecimales) con un nombre. Incluye 3 carteras de ejemplo al inicio (con saldos de ejemplo) y permite crear más. **Toda cartera nueva nace con 0 test ETH**. El saldo para jugar se obtiene solo con la acción explícita «Recibir fondos de ejemplo (faucet simulado)».
- **Enviar test ETH (simulado)**: formulario con cartera origen, dirección destino e importe. Valida el formato de la dirección, rechaza importes cero o negativos, rechaza el autoenvío y rechaza fondos insuficientes. Si el destino es otra cartera simulada, ambos saldos se actualizan al instante.
- **Recibir fondos de ejemplo (faucet simulado)**: botón explícito y etiquetado que acredita test ETH de ejemplo en la cartera seleccionada.
- **Historial de transacciones**: lista cronológica (más reciente primero) con tipo (enviada/recibida), importe, contraparte, fecha y hora y un hash simulado. Filtros: todas, cartera seleccionada, enviadas, recibidas.
- Los datos se guardan en `localStorage` del navegador; el botón «Reiniciar demo» restaura las 3 carteras de ejemplo.

### Precisión y estado guardado

- **Precisión interna**: los saldos se mueven internamente en subunidades enteras (10¹² por test ETH, como el wei respecto al ETH). Enviar y recibir conserva el total exacto y enviar el saldo completo deja exactamente 0; el redondeo ocurre solo al mostrar los saldos (4 decimales), nunca al operar ni al guardar.
- **Estado validado**: al cargar, el contenido de `localStorage` se valida contra el esquema esperado (carteras con dirección y saldo numérico, transacciones con tipo, importe, hash y fecha válidos). Si no cumple, se descarta con un aviso visible y la demo arranca limpia con los datos de ejemplo, en vez de fallar con una pantalla en blanco.

## Cómo correrlo

```bash
npm install
npm run dev
```

Luego abre la URL que muestra Vite (normalmente http://localhost:5173).

Para una build de producción:

```bash
npm run build
```

Verificación de invariantes (recuperación ante estado guardado corrupto con arranque limpio, cartera nueva a 0 con faucet explícito y etiquetado, aritmética interna entera que conserva el total exacto y etiqueta «Dirección demo — generada localmente, no operativa» junto a la dirección):

```bash
npm test
```

Stack: React + Vite · Interfaz en español · Iconos Lucide (`lucide-react`) · Móvil primero, un solo set de iconos, tokens de color en `:root`, estados de foco visibles y estados vacíos en el historial.

## Datos simulados

**Datos de ejemplo / simulado en toda la app.** No hay wallets reales, no hay claves privadas, no hay frases semilla, no hay fondos reales y no hay ninguna conexión a mainnet, testnet ni a ninguna blockchain. La app nunca pide ni acepta una clave privada ni una frase semilla real. Las direcciones tienen formato válido a propósito (para enseñar cómo se ven), pero cada una va acompañada siempre, junto a la propia dirección, de la etiqueta visible «Dirección demo — generada localmente, no operativa»: en la lista de carteras, en el detalle de la cartera seleccionada y en el historial.

Tenlo en cuenta: si escribes una dirección real como destino de un envío, esa dirección queda guardada en el historial local del navegador (en `localStorage`, junto con las transacciones simuladas). Nada sale del navegador — la app no tiene conexión a ninguna red — pero ese dato queda guardado en local hasta que reinicies la demo o borres los datos del sitio.

## Historia

WalletSim forma parte de un laboratorio de 10 mini-aplicaciones web3 educativas construidas para el portafolio de Antonio, y se revisó en ciclos de mejora durante noviembre de 2026. Cada cambio se verificó por triplicado (build, prueba funcional y revisión de detalle); el registro de esos ciclos está en `improvement-log.md`, que no se publica con el repo. Su registro nace en el Ciclo 2 (no tuvo entrada en el Ciclo 1): estado guardado validado para no acabar en pantalla en blanco, cartera nueva a 0 con faucet explícito y etiquetado, y detalles de accesibilidad en el Ciclo 3 (errores con `role="alert"`, filtros con `aria-pressed`, «Copiada» solo si el portapapeles aceptó la dirección).

## Laboratorio web3

WalletSim es una de las 10 mini-aplicaciones del laboratorio web3. Las otras nueve:

- [hash-lab](https://github.com/mieresantonio/hash-lab) — laboratorio de hash y mini-cadena de bloques
- [gas-calc](https://github.com/mieresantonio/gas-calc) — calculadora de gas de Ethereum
- [token-explorer](https://github.com/mieresantonio/token-explorer) — explorador de tokens inventados
- [contract-play](https://github.com/mieresantonio/contract-play) — mini laboratorio de smart contracts
- [nft-studio](https://github.com/mieresantonio/nft-studio) — estudio NFT simulado
- [tx-builder](https://github.com/mieresantonio/tx-builder) — constructor de transacciones
- [block-explorer](https://github.com/mieresantonio/block-explorer) — explorador de una cadena de ejemplo
- [dao-vote](https://github.com/mieresantonio/dao-vote) — simulador de votación de una DAO
- [anti-phishing](https://github.com/mieresantonio/anti-phishing) — entrenador para detectar phishing
