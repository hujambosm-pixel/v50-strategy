// scripts/comprobaciones/compara-tarjetas.js — ¿la estrategia de TARJETAS hace lo mismo que la de CÓDIGO? (docs/builder.md §291)
// Con los precios REALES (precios_diarios, solo lectura, con el token de «supabase login»), el motor de /api/multibacktest del árbol
// de trabajo y el entorno de la batería (entorno.js; las estrategias salen de la última copia de backups/: haz antes «npm run backup»).
// Para cada valor, las operaciones de las dos (fecha y precio de compra y de venta) tienen que salir IGUALES.
// Uso: node scripts/comprobaciones/compara-tarjetas.js "<nombre de código>" "<nombre de tarjetas>" [semanal|diario] [AAPL,MSFT,...]
//      Termina en 0 si todas coinciden. No escribe nada en la base.
const path = require('path')
const { prepara, registra, RAIZ } = require('./cargador')
const { consultaSoloLectura } = require(path.join(RAIZ, 'scripts/guardian/lecturaBd.js'))
const [nCodigo, nTarjetas, intervalo = 'diario', lista] = process.argv.slice(2)
const SIMBOLOS = (lista || 'AAPL,AMZN,ASML,GOOGL,MA,META,MSFT,NFLX,NVDA,TSLA,UNH,V,^GSPC,QQQ,GLD,SMCI').split(',')
;(async () => {
  if (!nCodigo || !nTarjetas) throw new Error('Uso: compara-tarjetas.js "<código>" "<tarjetas>" [semanal|diario] [símbolos]')
  await prepara(); registra(RAIZ)
  const foto = {}
  for (const s of SIMBOLOS) {
    const r = await consultaSoloLectura(`SET LOCAL extra_float_digits = 1; select * from public.leer_velas('${s}', '1995-01-01', '2026-11-27');`)
    const v = r[r.length - 1].leer_velas
    if (!v?.fecha?.length) { console.log(`(sin velas de ${s}: no se compara)`); continue }
    const ts = v.fecha.map(f => Math.floor(Date.parse(f + 'T13:30:00Z') / 1000))
    foto[s] = { meta: { firstTradeDate: ts[0], currentTradingPeriod: { regular: { start: ts[ts.length - 1], end: ts[ts.length - 1] + 23400 } } }, timestamp: ts, quote: { open: v.open, high: v.high, low: v.low, close: v.close, volume: v.volumen } }
  }
  const E = require('./entorno')
  const H = require(path.join(RAIZ, 'pages/api/multibacktest.js')).default
  { const orig = globalThis.fetch; globalThis.fetch = async (url, o) => { const m = String(url).match(/\/rest\/v1\/strategies\?id=eq\.([^&]+)/); if (m) { const s = E.ESTRATEGIAS.get(m[1]); const filas = s ? [{ code_js: s.code_js, params: s.params, name: s.name, definition: s.definition ?? null }] : []; return { ok: true, status: 200, json: async () => filas, text: async () => JSON.stringify(filas) } } return orig(url, o) } }
  E.estado.foto = foto; E.estado.enCurso = false
  for (const s of Object.keys(foto)) E.llenaCache(s, { desde: '1995-01-01' })
  const est = (n, conCodigo) => { const f = E.FILAS.find(x => x.name === n && !!x.code_js === conCodigo); if (!f) throw new Error(`falta «${n}» (${conCodigo ? 'de código' : 'de tarjetas'}) en la copia de backups/`); return f }
  const params = (f) => { try { return typeof f.params === 'string' ? JSON.parse(f.params) : (f.params || {}) } catch (_) { return {} } }
  const ops = async (s, sym) => {
    const cfg = { capitalIni: 10000, years: null, fromDate: '2000-01-01', toDate: '2026-11-27', sizeRules: { maxPosiciones: 1 }, ...params(s) }
    const body = { symbols: [sym], modoAsig: 'compartido', weights: {}, cfg, strategyId: s.id, isNoStrategy: false, filtros: [], intervalo, comisiones: { compra: 0, venta: 0, porcentaje: 0 } }
    const r = await E.llama(H, body)
    if (r.status !== 200) throw new Error(`${s.name} en ${sym}: HTTP ${r.status} ${String(r.cuerpo).slice(0, 200)}`)
    return (JSON.parse(r.cuerpo).allTrades || []).map(t => `${t.entryDate} ${(+t.entryPx).toFixed(4)} → ${t.exitDate} ${(+t.exitPx).toFixed(4)}`)
  }
  const C = est(nCodigo, true), T = est(nTarjetas, false)
  let fallos = 0, total = 0
  for (const sym of Object.keys(foto)) {
    const a = await ops(C, sym), b = await ops(T, sym)
    total += a.length
    const igual = a.length === b.length && a.every((x, i) => x === b[i])
    if (!igual) {
      fallos++
      const i = a.findIndex((x, k) => x !== b[k])
      console.log(`MAL ${sym}: código ${a.length} operaciones, tarjetas ${b.length}; la primera distinta (n.º ${i + 1}):\n    código:   ${a[i] || '—'}\n    tarjetas: ${b[i] || '—'}`)
    } else console.log(`OK  ${sym}: ${a.length} operaciones iguales`)
  }
  console.log(`compara-tarjetas «${nCodigo}» frente a «${nTarjetas}» (${intervalo}): ${total} operaciones de código · fallos: ${fallos}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e.message); process.exit(1) })
