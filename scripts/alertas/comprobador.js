// scripts/alertas/comprobador.js — el COMPROBADOR de las alertas (docs/builder.md §217; boceto bocetos/alertas-desde-cero.html).
//
//   node scripts/alertas/comprobador.js                 una pasada: mira todas las alertas encendidas y avisa de las que saltan
//   node scripts/alertas/comprobador.js --ensayo        lo mismo sin escribir en la base ni avisar (dice qué haría)
//   opciones de prueba: --usuario <uuid> (solo las de ese usuario) · --precios <archivo.json> (precios inventados en vez de Yahoo)
//                       --estado-horas <archivo.json> (dónde se apunta lo mirado de las alertas con velas de horas) ·
//                       --ahora <ISO> (la hora de la pasada) · --sin-aviso (sin notificación de Windows) · --sin-registro
//
// La lanza sola la tarea de Windows «TradingSimulator - alertas» (instalaTarea.ps1) cada 5 min de lunes a viernes, sin ventana
// (comprobador.vbs). Si la base local no está encendida, no hace nada (las alertas viven en la base).
//
// QUÉ HACE EN CADA PASADA:
//   1) lee las alertas encendidas (public.alertas, con la clave de servicio LOCAL de .env.local);
//   2) pide a Yahoo, una vez por símbolo, las velas diarias (la de hoy, con el máximo y el mínimo HASTA AHORA) y el precio de ahora;
//      con «Condición del catálogo» o una estrategia, toda la historia DIARIA (period1=0: con range=max Yahoo da velas trimestrales, §392)
//      de cada símbolo que miran;
//   3) el motor (lib/alertas/motor.js) dice si cada una se cumple y qué cambia; la vela está «cerrada» si su sesión ya terminó;
//   4) si salta: apunta el salto en public.alertas_saltos, cambia la alerta (apagada / desarmada / último salto) y te avisa con una
//      notificación de Windows (como mucho 3; si saltan más, una que lo resume).
//   5) §411: una vez por sesión ya cerrada, guarda las velas de 15 min y 1 hora de la Watchlist y de las alertas (velasHoras.js).
//   6) §418: las alertas con velas de 15 min, 1 h o 4 h van aparte (pasadaDeHoras, lib/alertas/horas.js): cada vela, al cerrar. Lo
//      último mirado de cada una se apunta en _horas.json.
// Registro: Documentos\TradingSimulator_alertas\_registro.txt (las 2.000 últimas líneas).
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const { preparaEsm, RAIZ } = require('../guardian/cargaEsm')

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null }
const ENSAYO = process.argv.includes('--ensayo'), SIN_AVISO = ENSAYO || process.argv.includes('--sin-aviso')
const SIN_REGISTRO = ENSAYO || process.argv.includes('--sin-registro')
const USUARIO = arg('--usuario'), PRECIOS = arg('--precios')
const PRECIO_AHORA = {}   // §420: el último precio de cada símbolo mirado, para el «le falta un X %» de la app (_precios.json)
let AHORA = arg('--ahora') ? new Date(arg('--ahora')) : new Date()   // solo cambia si se espera al cierre de una vela (§419)
const CARPETA = path.join(os.homedir(), 'Documents', 'TradingSimulator_alertas')
const ESTADO_HORAS = arg('--estado-horas') || (PRECIOS ? null : path.join(CARPETA, '_horas.json'))
const MAX_AVISOS = 3, A_LA_VEZ = 4

function leeEnv() {
  const t = fs.readFileSync(path.join(RAIZ, '.env.local'), 'utf8')
  return Object.fromEntries(t.split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }))
}
const lineas = []
const apunta = (t) => { const l = `${new Date().toISOString().slice(0, 19).replace('T', ' ')}  ${t}`; lineas.push(l); console.log(l) }
function guardaRegistro() {
  try {
    fs.mkdirSync(CARPETA, { recursive: true })
    const f = path.join(CARPETA, '_registro.txt')
    const antes = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean) : []
    fs.writeFileSync(f, [...antes, ...lineas].slice(-2000).join('\r\n') + '\r\n')
  } catch (e) { console.error('no pude guardar el registro:', e.message) }
}

// §420: un símbolo sin precio en esta pasada conserva el de la anterior.
function guardaPrecios() {
  if (ENSAYO || PRECIOS || USUARIO) return
  const f = path.join(CARPETA, '_precios.json')
  let antes = {}
  try { antes = JSON.parse(fs.readFileSync(f, 'utf8')).precios || {} } catch (_) {}
  try { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(f, JSON.stringify({ cuando: AHORA.toISOString(), precios: { ...antes, ...PRECIO_AHORA } })) } catch (_) {}
}

// ── La base (REST de Supabase local con la clave de servicio) ──
function base(env) {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, ''), clave = env.SUPABASE_SERVICE_ROLE_KEY
  if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url + '/')) throw new Error('el comprobador solo trabaja con la base LOCAL (NEXT_PUBLIC_SUPABASE_URL no es 127.0.0.1)')
  if (!clave) throw new Error('falta SUPABASE_SERVICE_ROLE_KEY en .env.local')
  return async (ruta, { metodo = 'GET', cuerpo } = {}) => {
    const r = await fetch(`${url}/rest/v1/${ruta}`, { method: metodo, signal: AbortSignal.timeout(10000),
      headers: { apikey: clave, Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined })
    if (!r.ok) throw new Error(`base ${metodo} ${ruta.split('?')[0]}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`)
    return metodo === 'GET' ? r.json() : null
  }
}

// ── Yahoo: lo que se sabe hoy de un símbolo ──
// → { zona, fecha, cerrada, dia: { abre, maximo, minimo, ahora }, cierreAyer, velas: [{ date, open, high, low, close, volume }] }
async function deYahoo(simbolo, conHistoria, M) {
  // §392: «range=max» con interval=1d devuelve velas de 3 MESES: para toda la historia diaria, period1=0 hasta mañana.
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?interval=1d&${conHistoria ? `period1=0&period2=${Math.floor(AHORA.getTime() / 1000) + 86400}` : 'range=5d'}`
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Yahoo HTTP ${r.status}`)
  const j = (await r.json())?.chart?.result?.[0]
  if (!j?.timestamp?.length) throw new Error('Yahoo no da velas')
  return deRespuesta(j, M)
}
function deRespuesta(j, M) {
  const m = j.meta || {}, zona = m.exchangeTimezoneName || 'America/New_York', q = j.indicators?.quote?.[0] || {}
  const velas = []
  j.timestamp.forEach((t, k) => {
    const v = { date: M.diaNY(t * 1000, zona), open: q.open?.[k], high: q.high?.[k], low: q.low?.[k], close: q.close?.[k], volume: q.volume?.[k] ?? 0 }
    if ([v.open, v.high, v.low, v.close].every(x => typeof x === 'number' && Number.isFinite(x))) {
      if (velas.length && velas[velas.length - 1].date === v.date) velas[velas.length - 1] = v; else velas.push(v)
    }
  })
  if (!velas.length) throw new Error('Yahoo no da velas con precio')
  const hoy = velas[velas.length - 1], reg = m.currentTradingPeriod?.regular
  // Abierta solo si la última vela es la de la sesión de ahora y esa sesión aún no ha terminado.
  const abierta = !!reg && hoy.date === M.diaNY(reg.start * 1000, zona) && AHORA.getTime() / 1000 < reg.end
  const ahora = !abierta ? hoy.close : (typeof m.regularMarketPrice === 'number' ? m.regularMarketPrice : hoy.close)
  return { zona, fecha: hoy.date, cerrada: !abierta, dia: { abre: hoy.open, maximo: Math.max(hoy.high, ahora), minimo: Math.min(hoy.low, ahora), ahora },
    cierreAyer: velas.length > 1 ? velas[velas.length - 2].close : null, velas }
}

// ── La notificación de Windows (notificacion.ps1; los textos van en base64 para que no se pierdan los acentos) ──
// §377: cada aviso con su enlace (un valor → su gráfico; varios → la pestaña «Alertas») y botones «Ver X» (lib/alertas/notificacion.js).
function avisa(avisos) {
  if (SIN_AVISO || !avisos.length) return Promise.resolve()
  const lista = require(path.join(RAIZ, 'lib', 'alertas', 'notificacion.js')).paraNotificar(avisos, MAX_AVISOS)
  const datos = Buffer.from(JSON.stringify(lista), 'utf8').toString('base64')
  return new Promise((res) => {
    const h = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'notificacion.ps1'), '-Datos', datos], { windowsHide: true })
    let err = ''
    h.stderr.on('data', d => { err += d })
    h.on('close', (c) => { if (c) apunta(`⚠ la notificación falló (${c}): ${err.trim().slice(0, 200)}`); res() })
    h.on('error', (e) => { apunta(`⚠ la notificación falló: ${e.message}`); res() })
  })
}

// ── §364: alertas de una lista o una vista con los patrones de «Oportunidades» (lib/alertas/patrones.js) ──
// Una vez por sesión de Nueva York, cuando ya ha cerrado (el SPY de Yahoo con la vela de hoy cerrada): para cada madre, sus valores
// (los que pasan la vista, como en el screener, o los de la lista), sus velas de Yahoo (2 años), oportunidadesDe, el aviso de lo nuevo
// (un salto por valor, con detalle.avisos) y sus hijas «toca» en la entrada de los «a punto». Lo hecho se apunta en _patrones.json.
const ESTADO_PATRONES = path.join(CARPETA, '_patrones.json')
async function velasYahoo(simbolo, M, rango = '2y') {   // §369: las señales, con 5 años (como la Watchlist)
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?interval=1d&range=${rango}`
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Yahoo HTTP ${r.status}`)
  const j = (await r.json())?.chart?.result?.[0]
  if (!j?.timestamp?.length) throw new Error('Yahoo no da velas')
  const d = deRespuesta(j, M)
  return d.cerrada ? d.velas : d.velas.slice(0, -1)   // solo velas cerradas
}
async function valoresDeMadre(m, db, env) {
  const P = require(path.join(RAIZ, 'lib', 'alertas', 'patrones.js'))
  if (m.tipo === 'patron' && m.simbolo) return { nombre: m.simbolo, simbolos: [m.simbolo], filtros: null, ctxDe: () => ({}) }   // §391: un solo valor
  if (m.ambito === 'lista') {
    const l = (await db(`watchlist_lists?id=eq.${encodeURIComponent(m.ambito_id)}&user_id=eq.${m.user_id}&select=id,name`))[0]
    if (!l) throw new Error('la lista ya no existe')
    const miembros = await db(`watchlist_list_members?list_id=eq.${encodeURIComponent(m.ambito_id)}&select=watchlist_id`)
    const ids = miembros.map(x => x.watchlist_id)
    const wl = ids.length ? await db(`watchlist?id=in.(${ids.join(',')})&user_id=eq.${m.user_id}&select=symbol`) : []
    return { nombre: l.name, simbolos: [...new Set(wl.map(w => String(w.symbol || '').toUpperCase()).filter(Boolean))], filtros: null, ctxDe: () => ({}) }
  }
  const v = (await db(`screener_vistas?id=eq.${encodeURIComponent(m.ambito_id)}&user_id=eq.${m.user_id}&select=id,nombre,vista`))[0]
  if (!v) throw new Error('la vista ya no existe')
  const D = require(path.join(RAIZ, 'lib', 'screener', 'datos.js')), F = require(path.join(RAIZ, 'lib', 'screener', 'filtros.js'))
  const V = require(path.join(RAIZ, 'lib', 'screener', 'vista.js')), T = require(path.join(RAIZ, 'lib', 'screener', 'tecnico.js'))
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, ''), clave = env.SUPABASE_SERVICE_ROLE_KEY
  const headers = { apikey: clave, Authorization: `Bearer ${clave}` }
  const f = (u, o = {}) => fetch(u, { ...o, headers: { ...headers, ...(o.headers || {}) } })
  const empresas = D.empresasDeFilas(await D.leerFilasEmpresas({ url, headers, fetch: f }))
  const refs = await D.leerReferencias({ url, fetch: f })
  const vista = V.normalizaVista(v.vista)
  // El filtro «Da señal de compra con…» necesita la estrategia: aquí no se calcula (se avisa en el registro y no se aplica).
  const sinSenal = { ...vista, filtros: Object.fromEntries(Object.entries(vista.filtros).map(([id, c]) => [id, F.FILTRO?.[id]?.conEstrategia && c.on ? { ...c, on: false } : c])) }
  if (JSON.stringify(sinSenal.filtros) !== JSON.stringify(vista.filtros)) apunta(`· vista «${v.nombre}»: el filtro «Da señal de compra con…» no se aplica en las alertas`)
  const conT = D.conTecnico(empresas, refs)
  const ev = F.evaluaVista(conT, sinSenal)
  const porSim = Object.fromEntries(conT.map(e => [e.simbolo, e]))
  const mercado = refs[T.MERCADO] ? T.cifrasTecnicas(refs[T.MERCADO]).emaDist : null
  return { nombre: v.nombre, simbolos: [...ev.pasaTodo], filtros: vista.oportunidades || null,
    ctxDe: (s) => ({ mercado, frPct: porSim[s]?.t?.frPct ?? null, dist52: porSim[s]?.t?.dist52 ?? null }), frDe: (s) => porSim[s]?.t?.frPct ?? null }
}
async function pasadaPatrones(madres, db, env, M) {
  // §418: la misma señal con el mismo ámbito, repetida (un fallo antiguo al guardarla dejaba varias): se mira y avisa una sola vez.
  const vistas = new Set()
  madres = madres.filter(m => { if (m.tipo !== 'condicion') return true; const k = `${m.user_id}|${m.ambito_id}|${m.regla?.senal}`; if (vistas.has(k)) return false; vistas.add(k); return true })
  const validas = madres.filter(m => { const e = M.validaAlerta(m); if (e.length) apunta(`· alerta de ${m.simbolo || m.ambito + ' ' + m.ambito_id}: no se mira (${e.join(' ')})`); return !e.length })
  if (!validas.length) return []
  let spy
  try { spy = await deYahoo('SPY', false, M) } catch (e) { apunta(`⚠ patrones: sin el SPY de Yahoo (${e.message})`); return [] }
  if (!spy.cerrada) return []   // aún no ha cerrado Nueva York: se mira en una pasada posterior
  let estado = {}
  try { estado = JSON.parse(fs.readFileSync(ESTADO_PATRONES, 'utf8')) } catch (_) {}
  const P = require(path.join(RAIZ, 'lib', 'alertas', 'patrones.js')), O = require(path.join(RAIZ, 'lib', 'screener', 'oportunidades.js'))
  const avisos = [], velasCache = {}
  for (const m of validas) {
    if (P.caducada(m, spy.fecha)) {   // §365
      const hijas = (await db(`alertas?padre=eq.${m.id}&select=id,activa`)).filter(h => h.activa !== false)
      apunta(`· alerta de ${m.ambito} ${m.ambito_id}: caducada (${m.caduca}), se apaga${hijas.length ? ` y se quitan sus ${hijas.length} alertas en la entrada` : ''}`)
      if (!ENSAYO) { for (const h of hijas) await db(`alertas?id=eq.${h.id}`, { metodo: 'DELETE' }); await db(`alertas?id=eq.${m.id}`, { metodo: 'PATCH', cuerpo: { activa: false } }) }
      continue
    }
    if (estado[m.id] === spy.fecha && !ENSAYO) continue
    if (m.tipo === 'condicion') {   // §369: la alerta de una señal de la Watchlist («🔔 Avisarme»)
      try { const a = await pasadaSenal(m, db, spy.fecha, M, velasCache); if (a) avisos.push(a) } catch (e) { apunta(`⚠ señal ${m.regla?.nombre || m.regla?.senal}: ${e.message}`) }
      estado[m.id] = spy.fecha
      continue
    }
    let g
    try { g = await valoresDeMadre(m, db, env) } catch (e) { apunta(`⚠ alerta de ${m.ambito} ${m.ambito_id}: ${e.message}`); continue }
    const filas = []
    await enTandas(g.simbolos, A_LA_VEZ, async (s) => {
      try {
        velasCache[s] = velasCache[s] || await velasYahoo(s, M)
        const r = O.oportunidadesDe(velasCache[s])
        if (r?.oportunidades) for (const o of r.oportunidades) filas.push({ ...o, simbolo: s, ultima: r.ultima, frPct: g.frDe ? g.frDe(s) : null })
      } catch (e) { apunta(`⚠ ${s}: sin velas (${e.message})`) }
    })
    const cuentan = P.filasQueCuentan(filas, m.regla, g.filtros, g.ctxDe)
    const saltosAntes = await db(`alertas_saltos?alerta_id=eq.${m.id}&select=detalle&order=cuando.desc&limit=500`)
    const nuevos = P.nuevosAvisos(cuentan, m.regla, P.yaAvisados(saltosAntes))
    apunta(`Patrones de «${g.nombre}»: ${g.simbolos.length} valores, ${cuentan.length} filas que pasan, ${nuevos.length} nuevas.`)
    for (const o of nuevos) {
      apunta(`★ PATRÓN ${P.textoAviso(o)}`)
      if (!ENSAYO) await db('alertas_saltos', { metodo: 'POST', cuerpo: { alerta_id: m.id, user_id: m.user_id, simbolo: o.simbolo, cuando: AHORA.toISOString(), precio: o.entrada,
        detalle: { tipo: 'patron', titulo: `${o.simbolo}: ${o.lista === 'rompe' ? 'ha roto' : 'a punto'} · ${O.SETUPS[o.setup]}`, texto: `«${g.nombre}» · ${P.textoAviso(o)}`, fecha: spy.fecha, avisos: [{ simbolo: o.simbolo, clave: o.clave, lista: o.lista }], setup: o.setup, lista: o.lista, entrada: o.entrada, stop: o.stop, riesgo: o.riesgo } } })
    }
    if (nuevos.length) avisos.push(P.fraseAvisos(g.nombre, nuevos))
    const hijas = await db(`alertas?padre=eq.${m.id}&select=id,simbolo,regla,activa`)
    const plan = P.planHijas(m, cuentan, hijas)
    if (!ENSAYO) {
      if (plan.crear.length) await db('alertas', { metodo: 'POST', cuerpo: plan.crear.map(h => ({ ...h, user_id: m.user_id })) })
      for (const c of plan.cambiar) await db(`alertas?id=eq.${c.id}`, { metodo: 'PATCH', cuerpo: { regla: c.regla, nota: c.nota } })
      for (const id of plan.quitar) await db(`alertas?id=eq.${id}`, { metodo: 'DELETE' })
    }
    if (plan.crear.length || plan.cambiar.length || plan.quitar.length) apunta(`· «${g.nombre}»: alertas en la entrada: ${plan.crear.length} nuevas, ${plan.cambiar.length} cambiadas, ${plan.quitar.length} quitadas`)
    estado[m.id] = spy.fecha
  }
  if (!ENSAYO) try { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(ESTADO_PATRONES, JSON.stringify(estado)) } catch (_) {}
  return avisos
}

// §369: una señal de la Watchlist con «🔔 Avisarme». Sus valores (los de su lista, o de todas tus listas), 5 años de velas de Yahoo,
// el mismo motor que los puntos (lib/senales/watchlist.js) y aviso de los que EMPIEZAN hoy (lib/senales/avisos.js), una sola
// notificación. Devuelve { titulo, texto } o null.
async function pasadaSenal(m, db, fecha, M, velasCache) {
  const G = require(path.join(RAIZ, 'lib', 'senales', 'guardadas.js')), W = require(path.join(RAIZ, 'lib', 'senales', 'watchlist.js'))
  const Av = require(path.join(RAIZ, 'lib', 'senales', 'avisos.js')), P = require(path.join(RAIZ, 'lib', 'alertas', 'patrones.js'))
  const fila = (await db(`conditions?id=eq.${encodeURIComponent(m.regla.senal)}&user_id=eq.${m.user_id}&select=*`))[0]
  const s = G.senalDeFila(fila)
  if (!s) { apunta(`· señal ${m.regla?.nombre || m.regla.senal}: ya no existe`); return null }
  if (!s.activa) return null
  const todas = String(m.ambito_id) === Av.LISTA_TODAS
  const g = todas ? { nombre: 'tus listas', simbolos: [...new Set((await db(`watchlist?user_id=eq.${m.user_id}&select=symbol`)).map(w => String(w.symbol || '').toUpperCase()).filter(Boolean))] } : await valoresDeMadre(m, db, {})
  const clave = (x) => x + '|5y'
  for (const t of W.simbolosSenal(s)) { try { velasCache[clave(t)] = velasCache[clave(t)] || await velasYahoo(t, M, '5y') } catch (e) { apunta(`⚠ ${t}: sin velas (${e.message})`) } }
  const resultados = {}
  await enTandas(g.simbolos, A_LA_VEZ, async (sim) => {
    try { velasCache[clave(sim)] = velasCache[clave(sim)] || await velasYahoo(sim, M, '5y'); resultados[sim] = W.senalEnValor(s, sim, x => velasCache[clave(x)] || null) } catch (e) { resultados[sim] = { error: e.message } }
  })
  const saltosAntes = await db(`alertas_saltos?alerta_id=eq.${m.id}&select=detalle&order=cuando.desc&limit=500`)
  const nuevos = Av.nuevosDeSenal(resultados, fecha, P.yaAvisados(saltosAntes))
  const conDato = Object.values(resultados).filter(r => !r?.error).length
  apunta(`Señal «${s.nombre}» en ${g.nombre}: ${g.simbolos.length} valores (${conDato} con dato), ${Object.values(resultados).filter(r => r && !r.error).length} la cumplen, ${nuevos.length} empiezan hoy.`)
  for (const sim of nuevos) {
    const r = resultados[sim]
    apunta(`★ SEÑAL «${s.nombre}» empieza hoy en ${sim}`)
    if (!ENSAYO) await db('alertas_saltos', { metodo: 'POST', cuerpo: { alerta_id: m.id, user_id: m.user_id, simbolo: sim, cuando: AHORA.toISOString(), precio: null,
      detalle: { tipo: 'senal', titulo: `${sim}: «${s.nombre}»`, texto: `Empieza hoy (${r.tipo === 'estado' ? 'se cumple desde hoy' : 'ha pasado hoy'}) · ${todas ? 'tus listas' : 'lista «' + g.nombre + '»'}`, fecha, avisos: [{ simbolo: sim, clave: fecha, lista: 'senal' }] } } })
  }
  return nuevos.length ? Av.fraseAvisoSenal(s.nombre, todas ? 'tus listas' : `«${g.nombre}»`, nuevos) : null
}

// ── §418: alertas con velas de 15 min, 1 hora y 4 horas (lib/alertas/horas.js) ──
// Las velas de un símbolo: lo guardado en precios_intradia (solo si la alerta mira hacia atrás) + los últimos 5 días de Yahoo, con la
// vela en curso. Si entre lo guardado y Yahoo queda un hueco, o no hay nada guardado, todo lo que deja Yahoo.
async function yahooHoras(simbolo, base, rango) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?interval=${base}&${rango}`
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Accept: 'application/json' } })
  if (!r.ok) throw Object.assign(new Error(`Yahoo HTTP ${r.status}`), { status: r.status })
  const j = (await r.json())?.chart?.result?.[0]
  if (!j) throw new Error('Yahoo no da velas de horas')
  return j
}
async function horasDeSimbolo({ simbolo, base, historia }, db, V) {
  const ahora = Math.floor(AHORA.getTime() / 1000)
  const res = await yahooHoras(simbolo, base, 'range=5d')
  let velas = V.velasGraficoDeYahoo(res, base, ahora)
  if (historia) {
    let guardadas = []
    try { guardadas = V.velasDeCache(await db(`rpc/leer_velas_intradia?p_simbolo=${encodeURIComponent(simbolo)}&p_intervalo=${base}`)) } catch (_) {}
    if (!guardadas.length || !velas.length || guardadas[guardadas.length - 1].t < velas[0].t) {
      let todo
      try { todo = await yahooHoras(simbolo, base, `range=${V.RANGO[base]}`) }
      catch (e) { if (e.status !== 422) throw e; todo = await yahooHoras(simbolo, base, `period1=${ahora - V.MAX_DIAS[base] * 86400}&period2=${ahora}`) }
      guardadas = V.juntaVelas(guardadas, V.velasGraficoDeYahoo(todo, base, ahora))
    }
    velas = V.juntaVelas(guardadas, velas)
  }
  const reg = res.meta?.currentTradingPeriod?.regular
  return { velas, zona: res.meta?.exchangeTimezoneName || 'America/New_York', sesion: reg && V.horarioDe(res.meta) ? { start: reg.start, end: reg.end } : null }
}
// alertas = las de horas ya validadas. inventadas = { 'SIM|1h': { velas, zona, sesion } } (pruebas). Devuelve los avisos.
async function pasadaDeHoras(alertas, db, { estrategias, dibujosDe, datos, inventadas }) {
  if (!alertas.length) return []
  const H = require(path.join(RAIZ, 'lib', 'alertas', 'horas.js')), V = require(path.join(RAIZ, 'lib', 'velasHoras.js'))
  const ahora = Math.floor(AHORA.getTime() / 1000), suya = (a) => { const e = a.tipo === 'estrategia' ? estrategias[String(a.regla.estrategia)] : null; return e && e.user_id === a.user_id ? e : null }
  let estado = {}
  if (ESTADO_HORAS) try { estado = JSON.parse(fs.readFileSync(ESTADO_HORAS, 'utf8')) } catch (_) {}
  const pedir = {}
  for (const a of alertas) for (const n of H.necesita(a, suya(a)?.definition).horas) { const k = n.simbolo + '|' + n.base; pedir[k] = { ...n, historia: n.historia || !!pedir[k]?.historia } }
  const crudas = {}
  await enTandas(Object.entries(pedir), A_LA_VEZ, async ([k, n]) => {
    try { crudas[k] = PRECIOS ? inventadas?.[k] : await horasDeSimbolo(n, db, V); if (!crudas[k]) throw new Error('no está en los precios inventados') } catch (e) { apunta(`⚠ ${n.simbolo}: sin velas de ${n.base} (${e.message})`) }
  })
  const hechas = {}
  const horasDe = (s, iv) => { const k = s + '|' + iv; if (!(k in hechas)) { const c = crudas[s + '|' + H.BASE[iv]]; hechas[k] = c ? H.preparaVelas(c.velas, iv, { sesion: c.sesion, zona: c.zona, ahora }) : null } return hechas[k] }
  const avisos = [], nuevo = {}
  for (const a of alertas) {
    const iv = H.velasAlerta(a), velas = horasDe(a.simbolo, iv)
    if (velas?.length) PRECIO_AHORA[a.simbolo] = velas[velas.length - 1].close
    if (estado[a.id]) nuevo[a.id] = estado[a.id]
    if (!velas) continue
    let p
    try {
      p = H.pasadaHoras(a, { velas, horasDe, diariasDe: (s) => datos[s]?.velas || null, estrategia: suya(a), dibujos: dibujosDe[a.user_id + '|' + a.simbolo] || [], zona: crudas[a.simbolo + '|' + H.BASE[iv]].zona }, estado[a.id] || null, ahora)
    } catch (e) { apunta(`⚠ ${a.simbolo} (${a.tipo}, ${iv}): ${e.message}`); continue }
    if (p.motivo) apunta(`· ${a.simbolo} (${a.tipo}, ${iv}): ${p.motivo}`)
    let ultima = null
    for (const s of p.saltos) {
      const f = H.fraseSaltoHoras(a, s)
      apunta(`★ SALTA ${f.titulo} — ${f.texto}`)
      if (!ENSAYO) await db('alertas_saltos', { metodo: 'POST', cuerpo: { alerta_id: a.id, user_id: a.user_id, simbolo: a.simbolo, cuando: AHORA.toISOString(), precio: s.precio,
        detalle: { tipo: a.tipo, regla: s.regla, velas: iv, vela: { desde: new Date(s.vela.t * 1000).toISOString(), hasta: new Date(s.vela.fin * 1000).toISOString(), cierre: s.vela.close }, titulo: f.titulo, texto: f.texto } } })
      ultima = f
    }
    if (ultima) avisos.push({ ...ultima, simbolos: [a.simbolo], velas: iv })   // varias a la vez (PC apagado): una notificación, la última
    if (Object.keys(p.cambios).length && !ENSAYO) await db(`alertas?id=eq.${a.id}`, { metodo: 'PATCH', cuerpo: p.cambios })
    nuevo[a.id] = p.estado
  }
  // Con --usuario solo se ven sus alertas: el archivo de verdad no se toca.
  if (ESTADO_HORAS && !ENSAYO && (!USUARIO || arg('--estado-horas'))) try { fs.mkdirSync(path.dirname(ESTADO_HORAS), { recursive: true }); fs.writeFileSync(ESTADO_HORAS, JSON.stringify(nuevo)) } catch (_) {}
  return avisos
}

// §411: una vez por sesión de Nueva York, ya cerrada, guarda las velas de 15 min y 1 hora (scripts/alertas/velasHoras.js). Sus fallos
// no tocan las alertas. En ensayo y con precios inventados no se hace.
async function velasDelDia() {
  if (ENSAYO || PRECIOS) return
  try { await require('./velasHoras.js').pasadaVelas({ apunta, ahora: AHORA }) } catch (e) { apunta(`⚠ velas de horas: ${e.message}`) }
}
async function enTandas(xs, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, xs.length) }, async () => { while (i < xs.length) { const x = xs[i++]; await fn(x) } })) }

;(async () => {
  let codigo = 0
  try {
    await preparaEsm()
    const M = require(path.join(RAIZ, 'lib', 'alertas', 'motor.js'))
    const env = leeEnv(), db = base(env)
    let alertas
    try { alertas = await db(`alertas?activa=eq.true&select=*${USUARIO ? `&user_id=eq.${encodeURIComponent(USUARIO)}` : ''}&order=creada`) }
    catch (e) { if (/fetch failed|ECONNREFUSED|timeout|aborted/i.test(e.message + (e.cause?.message || ''))) { console.log('La base local está apagada: nada que mirar.'); return } throw e }
    if (!alertas.length) { apunta('Sin alertas encendidas.'); await velasDelDia(); return }
    let madresAvisos = []
    // §364: las de una lista o una vista (patrones) van aparte, tras el cierre (pasadaPatrones).
    const madres = alertas.filter(a => a.ambito === 'lista' || a.ambito === 'vista' || a.tipo === 'patron')   // §391: también el patrón de un solo valor
    alertas = alertas.filter(a => !madres.includes(a))
    const buenas = alertas.filter(a => M.TIPOS_LISTOS.includes(a.tipo) && !M.validaAlerta(a).length)
    const H = require(path.join(RAIZ, 'lib', 'alertas', 'horas.js'))
    const deHoras = buenas.filter(a => H.velasAlerta(a)), listas = buenas.filter(a => !H.velasAlerta(a))   // §418
    const espera = deHoras.length && !PRECIOS && !arg('--ahora') ? H.esperaCierre(Date.now() / 1000) : 0
    if (espera) { await new Promise(r => setTimeout(r, espera * 1000)); AHORA = new Date() }   // §419
    for (const a of alertas) if (!buenas.includes(a)) apunta(`· ${a.simbolo} (${a.tipo}): no se mira (${M.validaAlerta(a).join(' ') || 'tipo aún no disponible'})`)
    // §387: las estrategias de las alertas «Señal de una estrategia», tal como están ahora en la base (de su dueño).
    const estrategias = {}
    const idsEst = [...new Set(buenas.filter(a => a.tipo === 'estrategia').map(a => String(a.regla.estrategia)))]
    if (idsEst.length) {
      for (const e of await db(`strategies?id=in.(${idsEst.map(encodeURIComponent).join(',')})&select=id,name,definition,params,user_id`)) estrategias[String(e.id)] = e
    }
    const tickersEst = (a) => { const e = estrategias[String(a.regla.estrategia)]; if (!e || e.user_id !== a.user_id) return []; try { return require(path.join(RAIZ, 'lib', 'fotoEstrategia.js')).tickersDe(e.definition) } catch (_) { return [] } }
    // Los símbolos: los de las alertas y los que miran las condiciones y las estrategias (con toda su historia).
    const conHistoria = new Set([...listas.filter(a => a.tipo === 'condicion').flatMap(a => [a.simbolo, ...M.filasDe(a).map(f => f.quien)]),
      ...listas.filter(a => a.tipo === 'estrategia').flatMap(a => [a.simbolo, ...tickersEst(a)]),
      ...deHoras.flatMap(a => H.necesita(a).diarias),   // §418: sus filas en diarias o semanales
      ...listas.filter(a => a.regla?.dibujo != null).map(a => a.simbolo)])   // §388: las fechas de las velas, para situar la línea
    // §388: los dibujos de los valores con alertas «toca un dibujo» (de su dueño).
    const Dj = require(path.join(RAIZ, 'lib', 'alertas', 'dibujo.js')), Gm = require(path.join(RAIZ, 'lib', 'dibujos', 'geometria.js'))
    const dibujosDe = {}
    for (const a of buenas.filter(x => x.regla?.dibujo != null)) {
      const k = a.user_id + '|' + a.simbolo
      if (!(k in dibujosDe)) dibujosDe[k] = Gm.limpiaDibujos((await db(`dibujos_grafico?user_id=eq.${a.user_id}&simbolo=eq.${encodeURIComponent(a.simbolo)}&select=dibujos`))[0]?.dibujos || [])
    }
    const simbolos = [...new Set([...listas.map(a => a.simbolo), ...conHistoria])]
    const datos = {}, fallos = {}
    let inventadas = null
    if (PRECIOS) {
      const inv = JSON.parse(fs.readFileSync(PRECIOS, 'utf8'))
      inventadas = inv._horas || null
      for (const s of simbolos) { if (inv[s]) datos[s] = inv[s]; else fallos[s] = 'no está en los precios inventados' }
    } else {
      await enTandas(simbolos, A_LA_VEZ, async (s) => { try { datos[s] = await deYahoo(s, conHistoria.has(s), M) } catch (e) { fallos[s] = e.message } })
    }
    for (const [s, e] of Object.entries(fallos)) apunta(`⚠ ${s}: sin precios (${e})`)
    const velasDe = (s) => datos[s]?.velas || null
    const avisos = []
    let saltos = 0
    for (let a of listas) {
      const d = datos[a.simbolo]
      if (!d) continue
      if (a.regla?.dibujo != null) {   // §388: la línea, en el precio de hoy
        const pr = Dj.preparaAlertaDibujo(a, dibujosDe[a.user_id + '|' + a.simbolo], d.velas.map(v => v.date), d.fecha, d.dia.ahora, AHORA, d.cierreAyer)
        if (pr.apagar) { apunta(`· ${a.simbolo} (toca un dibujo): la línea ya no está, se apaga`); if (!ENSAYO) await db(`alertas?id=eq.${a.id}`, { metodo: 'PATCH', cuerpo: { activa: false } }); continue }
        if (Object.keys(pr.cambios).length && !ENSAYO) await db(`alertas?id=eq.${a.id}`, { metodo: 'PATCH', cuerpo: pr.cambios })
        if (!pr.alerta) { apunta(`· ${a.simbolo} (toca un dibujo): la línea no tiene precio hoy`); continue }
        a = pr.alerta
      } else if (a.tipo === 'cierra' && a.regla?.espera) {   // §422: un precio movido adonde ya estaba: hasta que un cierre vuelva al otro lado
        const regla = M.conEspera(a.regla, d.cierreAyer)
        if (!regla.espera) { a = { ...a, regla }; if (!ENSAYO) await db(`alertas?id=eq.${a.id}`, { metodo: 'PATCH', cuerpo: { regla } }) }
      }
      const est = a.tipo === 'estrategia' ? estrategias[String(a.regla.estrategia)] : null
      const ctx = { fecha: d.fecha, zona: d.zona, dia: d.dia, cerrada: d.cerrada, cierreAyer: d.cierreAyer, velasDe,
        estrategias: est && est.user_id === a.user_id ? { [String(est.id)]: est } : {} }
      const p = M.pasada(a, ctx, AHORA)
      const frase = p.salta ? M.fraseSalto(a, p.resultado, ctx) : null
      if (p.salta) {
        saltos++
        apunta(`★ SALTA ${frase.titulo} — ${frase.texto}`)
        if (!ENSAYO) {
          await db('alertas_saltos', { metodo: 'POST', cuerpo: { alerta_id: a.id, user_id: a.user_id, simbolo: a.simbolo, cuando: AHORA.toISOString(), precio: p.precio ?? null,
            detalle: { tipo: a.tipo, regla: a.regla, fecha: d.fecha, cerrada: d.cerrada, dia: d.dia, cierreAyer: d.cierreAyer, titulo: frase.titulo, texto: frase.texto } } })
        }
        avisos.push({ ...frase, simbolos: [a.simbolo] })   // §377: la notificación lleva a su valor
      }
      if (Object.keys(p.cambios).length) {
        if (!p.salta) apunta(`· ${a.simbolo} (${a.tipo}): ${p.motivo === 'caducada' ? 'caducada, se apaga' : 'se vuelve a armar'}`)
        if (!ENSAYO) await db(`alertas?id=eq.${a.id}`, { metodo: 'PATCH', cuerpo: p.cambios })
      }
    }
    for (const [s, d] of Object.entries(datos)) if (Number.isFinite(d.dia?.ahora)) PRECIO_AHORA[s] = d.dia.ahora
    let horasAvisos = []
    try { horasAvisos = await pasadaDeHoras(deHoras, db, { estrategias, dibujosDe, datos, inventadas }) } catch (e) { apunta(`✗ velas de horas: ${e.message}`) }
    saltos += horasAvisos.length
    try { madresAvisos = await pasadaPatrones(madres, db, env, M) } catch (e) { apunta(`✗ patrones: ${e.message}`) }
    await avisa([...avisos, ...horasAvisos, ...madresAvisos])
    guardaPrecios()
    await velasDelDia()
    apunta(`Pasada${ENSAYO ? ' (ensayo)' : ''}: ${buenas.length} alertas, ${Object.keys(datos).length} símbolos con precio, ${saltos} saltan.`)
  } catch (e) {
    apunta(`✗ ERROR: ${e.message}`)
    codigo = 1
  } finally {
    if (!SIN_REGISTRO) guardaRegistro()
  }
  process.exitCode = codigo
})()
