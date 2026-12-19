// scripts/alertas/velasHoras.js — guarda cada día las velas de 15 min y de 1 hora (docs/builder.md §411; tabla sql/precios_intradia.sql).
//
//   node scripts/alertas/velasHoras.js                 una pasada (si la última sesión de Nueva York ya está guardada, no hace nada)
//   node scripts/alertas/velasHoras.js --forzar        la hace aunque ya esté hecha
//   node scripts/alertas/velasHoras.js --solo AAPL,SPY solo esos valores (y sin anotar el día como hecho)
//   node scripts/alertas/velasHoras.js --desde-cero    pide a Yahoo todo lo que deja aunque ya haya velas guardadas (no ajusta splits)
//   node scripts/alertas/velasHoras.js --ensayo        sin escribir en la base (dice qué guardaría)
//
// La lanza el comprobador de las alertas (comprobador.js) en cada pasada; ella misma decide si toca: una vez por sesión de Nueva York,
// cuando ya ha cerrado del todo (su final + 1 hora, para que también haya cerrado su última vela de 1 hora). Si el PC estuvo apagado,
// la siguiente pasada rellena lo que falte (hasta 60 días de 15 min y 730 de 1 hora, lo que deja Yahoo).
// QUÉ VALORES: los de la Watchlist (de todos los usuarios) y los de las alertas encendidas de un valor. Para cada uno y cada intervalo:
//   1) pide a Yahoo desde un día antes de su última vela guardada (o todo lo que deja, si no hay nada), con los splits;
//   2) si hay un split posterior a la última revisión, ajusta lo guardado (ajustar_split_intradia);
//   3) guarda las velas cerradas de la sesión normal (guardar_velas_intradia; lib/velasHoras.js dice cuáles).
// Escribe con la clave de servicio LOCAL. Estado: Documentos\TradingSimulator_alertas\_velas.json ({ sesion, en, resumen }).
const fs = require('fs')
const os = require('os')
const path = require('path')
const { preparaEsm, RAIZ } = require('../guardian/cargaEsm')

const CARPETA = path.join(os.homedir(), 'Documents', 'TradingSimulator_alertas')
const ESTADO = path.join(CARPETA, '_velas.json')
const INTERVALOS = ['15m', '1h'], A_LA_VEZ = 4, POR_LLAMADA = 15000

function leeEnv() {
  const t = fs.readFileSync(path.join(RAIZ, '.env.local'), 'utf8')
  return Object.fromEntries(t.split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }))
}
function rest(env) {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, ''), clave = env.SUPABASE_SERVICE_ROLE_KEY
  if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url + '/')) throw new Error('solo con la base LOCAL (NEXT_PUBLIC_SUPABASE_URL no es 127.0.0.1)')
  if (!clave) throw new Error('falta SUPABASE_SERVICE_ROLE_KEY en .env.local')
  return async (ruta, cuerpo) => {
    const r = await fetch(`${url}/rest/v1/${ruta}`, { method: cuerpo ? 'POST' : 'GET', signal: AbortSignal.timeout(60000),
      headers: { apikey: clave, Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
    const txt = await r.text()
    if (!r.ok) throw new Error(`base ${ruta.split('?')[0]}: HTTP ${r.status} ${txt.slice(0, 200)}`)
    return txt ? JSON.parse(txt) : null
  }
}
async function yahoo(simbolo, consulta) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?${consulta}`,
    { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Yahoo HTTP ${r.status}`)
  const j = await r.json()
  const res = j?.chart?.result?.[0]
  if (!res) throw new Error(`Yahoo: ${j?.chart?.error?.description || 'sin datos'}`)
  return res
}
async function enTandas(xs, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, xs.length) }, async () => { while (i < xs.length) { const x = xs[i++]; await fn(x) } })) }

// Una pasada. apunta(texto) escribe en el registro. Devuelve { hecha, sesion, guardadas, valores, fallos } o { hecha: false, motivo }.
async function pasadaVelas({ apunta = console.log, ensayo = false, forzar = false, solo = null, desdeCero = false, ahora = new Date() } = {}) {
  await preparaEsm()
  const V = require(path.join(RAIZ, 'lib', 'velasHoras.js'))
  const env = leeEnv(), db = rest(env), ahoraSeg = Math.floor(ahora.getTime() / 1000)
  const sesion = V.ultimaSesionCerrada(await yahoo('SPY', 'interval=1h&range=5d'), ahoraSeg)
  if (!sesion) return { hecha: false, motivo: 'Yahoo no da la última sesión' }
  let estado = {}
  try { estado = JSON.parse(fs.readFileSync(ESTADO, 'utf8')) } catch (_) {}
  if (!solo && !forzar && estado.sesion === sesion.fecha) return { hecha: false, motivo: `la sesión del ${sesion.fecha} ya está guardada` }

  let simbolos = solo
  if (!simbolos) {
    const wl = await db('watchlist?select=symbol')
    const al = await db('alertas?activa=eq.true&simbolo=not.is.null&select=simbolo')
    simbolos = [...new Set([...wl.map(w => w.symbol), ...al.map(a => a.simbolo)].map(s => String(s || '').trim().toUpperCase()).filter(Boolean))].sort()
  }
  const estados = {}
  for (const e of await db('precios_intradia_simbolos?select=simbolo,intervalo,primera,ultima,velas,revisado_en')) estados[e.simbolo + '|' + e.intervalo] = e

  let guardadas = 0, ajustes = 0
  const fallos = {}, porIntervalo = { '15m': 0, '1h': 0 }
  const tareas = simbolos.flatMap(s => INTERVALOS.map(iv => [s, iv]))
  await enTandas(tareas, A_LA_VEZ, async ([s, iv]) => {
    try {
      const est = desdeCero ? null : estados[s + '|' + iv]
      const periodo = V.periodoPeticion(iv, est, ahoraSeg)
      let res
      try { res = await yahoo(s, `interval=${iv}&${periodo}&events=split`) }
      catch (e) {   // un valor con menos historia que el «range» (salidas a bolsa recientes): Yahoo da 422; se pide por fechas
        if (!/HTTP 422/.test(e.message) || !periodo.startsWith('range=')) throw e
        res = await yahoo(s, `interval=${iv}&period1=${ahoraSeg - V.MAX_DIAS[iv] * 86400}&period2=${ahoraSeg}&events=split`)
      }
      for (const sp of V.splitsPorAplicar(V.splitsDe(res), est)) {
        apunta(`· ${s} ${iv}: split ×${sp.factor} el ${new Date(sp.seg * 1000).toISOString().slice(0, 10)}, se ajusta lo guardado`)
        if (!ensayo) ajustes += Number(await db('rpc/ajustar_split_intradia', { p_simbolo: s, p_hasta: new Date(sp.seg * 1000).toISOString(), p_factor: sp.factor })) || 0
      }
      const filas = V.filasDeYahoo(res, iv, ahoraSeg)
      for (let k = 0; k < filas.length; k += POR_LLAMADA) {
        const trozo = filas.slice(k, k + POR_LLAMADA)
        if (!ensayo) await db('rpc/guardar_velas_intradia', { p_simbolo: s, p_intervalo: iv, p_filas: trozo })
      }
      guardadas += filas.length; porIntervalo[iv] += filas.length
    } catch (e) { fallos[`${s} ${iv}`] = e.message }
  })
  const nf = Object.keys(fallos).length
  for (const [k, e] of Object.entries(fallos).slice(0, 15)) apunta(`⚠ velas ${k}: ${e}`)
  if (nf > 15) apunta(`⚠ velas: ${nf - 15} fallos más`)
  const resumen = `velas de horas de la sesión del ${sesion.fecha}${ensayo ? ' (ensayo)' : ''}: ${simbolos.length} valores, ${porIntervalo['15m']} de 15 min y ${porIntervalo['1h']} de 1 h${ajustes ? `, ${ajustes} ajustadas por splits` : ''}${nf ? `, ${nf} fallos` : ''}`
  apunta(resumen)
  if (!ensayo && !solo) {
    fs.mkdirSync(CARPETA, { recursive: true })
    fs.writeFileSync(ESTADO, JSON.stringify({ sesion: sesion.fecha, en: new Date().toISOString(), resumen }, null, 1))
  }
  return { hecha: true, sesion: sesion.fecha, guardadas, valores: simbolos.length, fallos: nf }
}
module.exports = { pasadaVelas }

if (require.main === module) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null }
  pasadaVelas({ ensayo: process.argv.includes('--ensayo'), forzar: process.argv.includes('--forzar'), desdeCero: process.argv.includes('--desde-cero'),
    solo: arg('--solo') ? arg('--solo').split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : null })
    .then(r => { if (!r.hecha) console.log('Nada que hacer:', r.motivo) })
    .catch(e => { console.error('✗', e.message); process.exitCode = 1 })
}
