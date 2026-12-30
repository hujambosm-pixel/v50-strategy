// lib/buscador.js — «Mejores combinaciones» (antes «Buscar»), en el Backtesting (docs/builder.md §424 y §426): qué combinación de estrategia y lista gana al S&P 500.
// Puro: periodos, cifras por periodo, los resultados, las listas y el cuerpo de la petición (el MISMO de «Comparar» más el campo
// `buscador`, para que la cifra de la fila y la de «Comparar» salgan del mismo cálculo).
import { normalizaVista, vistaNueva } from './screener/vista'
import { esCompraYMantiene } from './operacionesPorFiltro'
import { FILTROS_ACTIVOS } from './screener/filtros'

export const DESDE = '2016-01-01', HASTA = '2025-12-31', MITAD = '2020-12-31'
export const PERIODOS = ['2016–2020', '2021–2025', '2016–2025']
export const COPIAS = 200          // copias al azar por combinación (solo de las que ganan al S&P 500)
export const ORDENES = 20          // veces que se cambia al azar el orden de compra
export const LISTON_AZAR = 95      // % de copias a las que hay que ganar, en los dos periodos

const AÑO = 365.25 * 86400000
const anual = (v0, v1, d0, d1) => { const a = (Date.parse(d1) - Date.parse(d0)) / AÑO; return a > 0 && v0 > 0 ? (Math.pow(Math.max(v1, 1e-9) / v0, 1 / a) - 1) * 100 : null }
const caida = (c, i, j) => { let m = 0, w = 0; for (let k = i; k <= j; k++) { const v = c[k].value; if (v > m) m = v; else if (m > 0 && 1 - v / m > w) w = 1 - v / m } return w * 100 }

// Lo ganado al año y la peor caída de una curva diaria [{ date, value }] en los tres PERIODOS. Los dos primeros son dos trozos de la
// MISMA cartera de diez años (no se empieza de cero en 2021): el segundo parte de lo que había el último día del primero.
// base: el dinero del primer día (el inicial); sin ella, el primer valor.
export function cifrasDe(curva, { base = null, mitad = MITAD } = {}) {
  const n = curva?.length || 0
  if (n < 2) return { r: [null, null, null], d: [null, null, null] }
  let m = -1
  for (let k = 0; k < n && curva[k].date <= mitad; k++) m = k
  const v0 = base ?? curva[0].value, fin = n - 1, hay1 = m > 0, hay2 = m < fin
  return {
    r: [hay1 ? anual(v0, curva[m].value, curva[0].date, curva[m].date) : null,
      hay2 ? (hay1 ? anual(curva[m].value, curva[fin].value, curva[m].date, curva[fin].date) : anual(v0, curva[fin].value, curva[0].date, curva[fin].date)) : null,
      anual(v0, curva[fin].value, curva[0].date, curva[fin].date)],
    d: [hay1 ? caida(curva, 0, m) : null, hay2 ? caida(curva, Math.max(m, 0), fin) : null, caida(curva, 0, fin)],
  }
}
// Unos 120 puntos de una curva, en veces el dinero inicial, para dibujarla.
export function curvaCorta(curva, base = null, puntos = 120) {
  const n = curva?.length || 0
  if (!n) return []
  const v0 = base ?? curva[0].value, paso = Math.max(1, Math.floor(n / puntos)), out = []
  for (let k = 0; k < n; k += paso) out.push([curva[k].date, +(curva[k].value / v0).toFixed(3)])
  if (out[out.length - 1][0] !== curva[n - 1].date) out.push([curva[n - 1].date, +(curva[n - 1].value / v0).toFixed(3)])
  return out
}

// §437: «Buy&Hold de la lista»: no es una estrategia tuya, es comprar la lista entera y mantenerla (lib/mantenerLista.js). Va con ellas para
// ver qué aporta la LISTA y, restando, qué aporta cada estrategia. Sin posiciones: entra toda la lista.
export const MANTENER = Object.freeze({ id: 'buyhold', name: 'Buy&Hold de la lista', params: {}, definition: { tipo: 'mantener', version: 2 } })
export const esMantener = (e) => e?.id === MANTENER.id
// §438: tu estrategia «Buy&Hold» se mide con las listas así: con la lista ENTERA, no con unas cuantas posiciones.
export const paraListas = (e) => esCompraYMantiene(e?.definition) ? MANTENER : e
export const ajustesPara = (e, ajustes) => ajustes && esMantener(e) ? { ...ajustes, posiciones: null } : ajustes
export const claveMantener = (listaId) => `${MANTENER.id}|${listaId}`

// ── Las conclusiones (§451) ── Dicen qué hacer con el SISTEMA entero (la lista + la estrategia), no solo cómo fue.
export const RESULTADOS = {
  usa: { nombre: 'Úsala', orden: 0, color: '#2fd08d', frase: 'La lista y la estrategia suman, y no parece suerte.' },
  otra: { nombre: 'Busca otra lista', orden: 1, color: '#58a6ff', frase: 'La estrategia aporta, pero esta lista no es mejor que las demás empresas.' },
  duda: { nombre: 'No está claro', orden: 2, color: '#ffcf5c', frase: 'Hay algo bueno, pero no lo bastante para darlo por seguro.' },
  mant: { nombre: 'Mejor mantén la lista', orden: 3, color: '#58a6ff', frase: 'Con esta lista te habría ido mejor comprándola entera y esperando.' },
  // §488: «Busca otra lista» sale también cuando es la lista la que estropea la estrategia (juicioDe, porLista).
  desc: { nombre: 'Descártala', orden: 4, color: '#ff8a8f', frase: 'Ni la lista ni la estrategia aportan.' },
  falta: { nombre: 'Falta la referencia', orden: 5, color: '#9db1c8', frase: 'Pulsa «Calcular» para medir también lo que da mantener la lista.' },
  info: { nombre: 'No cuenta como prueba', orden: 6, color: '#c9a6ff', frase: 'La lista la hiciste hoy, sabiendo ya qué valores habían subido.' },
  ref: { nombre: 'Referencia', orden: -1, color: '#00d4ff' },   // §437: Buy&Hold de la lista, siempre arriba
}
// Todas las empresas del screener, sin elegir ninguna: con qué se compara una vista. Tiene su misma ventaja (solo empresas que siguen existiendo
// hoy), así que lo que gane de más es mérito de elegir. No sale entre las listas que se marcan: se calcula sola cuando hace falta.
const VISTA_TODO = { ...vistaNueva({ sectoresFuera: [] }), universo: { sp500: true, ndx: true, listas: false } }   // §464: sin tus listas, que son de hoy
export const TODO = Object.freeze({ id: 'vista:0', universo: 'vista:0', nombre: 'Todo el screener, sin elegir', regla: reglaDeVista(VISTA_TODO), tipo: 'casi', grupo: '' })
export const VISTA_DE_TODO = Object.freeze({ id: 0, nombre: TODO.nombre, vista: VISTA_TODO })
export const buscaLista = (listas, id) => id === TODO.id ? TODO : listas.find(l => l.id === id)

// Las tres preguntas. fila: { tipo: 'limpia' | 'casi' | 'hoy', r: [tres periodos], d, sp: { r, d }, azar: { pct } | null, filtro?: { r, d } }.
// filas: { clave: fila }, para encontrar sus referencias. Cada respuesta: 2 = sí, 1 = no está claro, 0 = no, null = no se sabe.
//   lista       mantenerla gana a mantener todo el screener (el Nasdaq-100, al S&P 500) Y al S&P 500: en los dos periodos, sí; solo en los 10 años, no está claro.
//   estrategia  gana en los 10 años a mantener la lista y al S&P 500. Para el sí: además a mantener la lista en los DOS periodos y al LISTON_AZAR % de las copias en los dos.
//   ayuda       (§488) la misma estrategia gana más con esta lista que con todas las empresas: en los dos periodos, sí; gana menos en los dos, no.
//   filtro      con el filtro de mercado gana, por punto de caída, al menos un 10 % más, sin costar más de 1 punto al año.
// §488: la fila de la MISMA estrategia, con los mismos ajustes, con todas las empresas (la de «vista:0» o la de una vista tuya sin filtros, que es la misma lista). null si falta.
export const conTodas = (f, filas = {}) => Object.values(filas).find(x => x.reglaLista === TODO.regla && x.estrategiaId === f.estrategiaId && x.regla === f.regla && x.motor === f.motor && mismosAjustes(x.ajustes, f.ajustes)) || null
export function juicioDe(f, filas = {}) {
  const man = f.estrategiaId === MANTENER.id, lista = man ? f : filas[claveMantener(f.listaId)] || null
  const limpia = f.tipo === 'limpia', contra = limpia ? f.sp : filas[claveMantener(TODO.id)] || null, sp = f.sp
  const g = (k) => lista.r[k] > contra.r[k] && lista.r[k] > sp.r[k]
  const L = f.tipo === 'hoy' || !lista || !contra ? null : g(0) && g(1) ? 2 : g(2) ? 1 : 0
  const bate = lista && f.r[2] > lista.r[2] && f.r[2] > sp.r[2]
  const E = man || !lista ? null : bate && f.r[0] > lista.r[0] && f.r[1] > lista.r[1] && f.azar?.pct[0] >= LISTON_AZAR && f.azar?.pct[1] >= LISTON_AZAR ? 2 : bate ? 1 : 0
  const x = f.filtro, F = !x ? null : x.r[2] >= f.r[2] - 1 && x.r[2] / Math.max(x.d[2], 0.1) >= 1.1 * f.r[2] / Math.max(f.d[2], 0.1) ? 2 : 0
  // Con esta lista ni gana al índice ni a mantenerla; con todas las empresas, gana al S&P 500 y a comprarlas y mantenerlas: lo que falla es la lista, no se descarta la estrategia.
  const sinComparar = man || f.tipo === 'hoy' || f.reglaLista === TODO.regla, mia = sinComparar ? null : conTodas(f, filas), todas = filas[claveMantener(TODO.id)]
  const A = !mia ? null : f.r[0] > mia.r[0] && f.r[1] > mia.r[1] ? 2 : f.r[0] < mia.r[0] && f.r[1] < mia.r[1] ? 0 : 1
  const porLista = E === 0 && L === 0 && !!mia && !!todas && mia.r[2] > f.r[2] && mia.r[2] > sp.r[2] && mia.r[2] > todas.r[2]
  const clave = man ? 'ref' : f.tipo === 'hoy' ? 'info' : L == null || E == null ? 'falta' : E === 2 ? (L ? 'usa' : 'otra') : E === 1 ? 'duda' : L === 2 ? 'mant' : L === 1 ? 'duda' : porLista ? 'otra' : 'desc'
  return { clave, lista: L, estrategia: E, filtro: F, ayuda: A, sinComparar, porLista, refLista: lista, refTodo: limpia ? null : contra, refTodas: mia }
}
export const resultadoDe = (f, filas) => juicioDe(f, filas).clave
// §488: «Busca otra lista» porque la lista la estropea (porLista) no es un logro: en la tabla y en el resumen va justo antes de «Descártala».
const ordenDe = (f, todas) => { const j = juicioDe(f, todas); return j.porLista ? 3.5 : RESULTADOS[j.clave].orden }
export const ordenaFilas = (filas, todas = {}) => [...filas].map(f => [ordenDe(f, todas), f]).sort(([x, a], [y, b]) => x - y || (b.r[2] ?? -999) - (a.r[2] ?? -999) || (a.clave < b.clave ? -1 : 1)).map(x => x[1])

function huella(x) {
  const t = JSON.stringify(x)
  let a = 5381, b = 52711
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (Math.imul(a, 33) ^ c) >>> 0; b = (Math.imul(b, 31) + c) >>> 0 }
  return a.toString(36) + b.toString(36)
}
// §426: lo que decide QUÉ empresas pasan una vista (sus filtros encendidos, sectores y universo). Cambiar sus columnas no cuenta, ni (§465)
// llevar «Tus listas»: en el pasado no se miran (el `false` ocupa su sitio, para no dejar viejo lo que ya se calculó sin ellas).
export function reglaDeVista(vista) {
  const v = normalizaVista(vista)
  return huella(['miembros de cada fecha', v.universo.sp500, v.universo.ndx, false, [...v.sectoresFuera].sort(), Object.keys(v.filtros).sort().filter(k => v.filtros[k].on).map(k => [k, v.filtros[k]])])
}

// §439: los filtros encendidos de una vista que NO se conocen en todo el periodo: el PEG esperado (Yahoo solo lo da desde junio de 2024) y los
// que las fotos semanales no guardan (lib/screener/enFecha.js). En esos años la vista se aplica SIN ellos: es otra lista. Texto, o null.
export const DESDE_PEG = '17/06/2024'
const SIN_PASADO = new Set(['aguanta', 'senal'])
export function avisoDePasado(vista) {
  const v = normalizaVista(vista), on = FILTROS_ACTIVOS.filter(f => v.filtros[f.id]?.on), out = []
  if (on.some(f => f.id === 'pegEsp')) out.push(`el PEG esperado solo se conoce desde el ${DESDE_PEG}: antes, la vista se aplica sin ese filtro`)
  for (const f of on) if (SIN_PASADO.has(f.id)) out.push(`el filtro «${f.nombre}» no se conoce en el pasado: la vista se aplica sin él`)
  return out.length ? out.join('; ') : null
}

// ── Las listas que se pueden probar ──
// regla: cambia si cambian los valores que pueden salir (los filtros de la vista, o los valores de tu lista).
// universo: el valor del selector «Universo» de «Comparar»; simbolos: solo en las tuyas (hechas hoy).
export const INDICES_LISTA = [['ndx_todo', 'Nasdaq-100 de cada momento', 'ndx'], ['sp500_todo', 'S&P 500 de cada momento', 'sp500']]   // §463
export function listasParaBuscar({ vistas = [], wlLists = [], watchlist = [] }) {
  const out = INDICES_LISTA.map(([id, nombre, regla]) => ({ id, universo: id, nombre, regla, tipo: 'limpia', grupo: 'Con los valores de cada momento' }))
  for (const v of vistas) out.push({ regla: reglaDeVista(v.vista), id: `vista:${v.id}`, universo: `vista:${v.id}`, nombre: `Vista «${v.nombre}»`, sinPasado: avisoDePasado(v.vista), sinListas: !!normalizaVista(v.vista).universo.listas, tipo: 'casi', grupo: 'Tus vistas del screener, semana a semana' })
  for (const l of wlLists) {
    const simbolos = [...new Set(watchlist.filter(w => (w.list_ids || []).includes(l.id)).map(w => w.symbol))].sort()
    if (simbolos.length) out.push({ regla: huella(simbolos), id: `lista:${l.id}`, universo: 'manual', simbolos, nombre: `Tu lista «${l.name}»`, tipo: 'hoy', grupo: 'Tus listas, hechas hoy (no cuentan como prueba)' })
  }
  return out
}

const paramsDe = (s) => { try { return typeof s?.params === 'string' ? JSON.parse(s.params) : (s?.params || {}) } catch (_) { return {} } }
export const intervaloDe = (s) => paramsDe(s).intervalo === 'semanal' ? 'semanal' : 'diario'
export const esDeTarjetas = (s) => !!s?.definition && typeof s.definition === 'object' && s.definition.tipo === 'editor'

// §451: el filtro de mercado de la tercera pregunta, siempre el mismo (cuantos más se prueben, más fácil es que uno acierte por suerte): no comprar
// con el S&P 500 (SPY) por debajo de su media de 200 sesiones (40 semanas con velas semanales). null si la estrategia ya lleva uno suyo.
export const conFiltroDeMercado = (e) => e?.definition?.filtroMercado ? null
  : { ...e, definition: { ...e.definition, filtroMercado: { ticker: 'SPY', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: intervaloDe(e) === 'semanal' ? 40 : 200, lado: 'encima' } } } } }

// Los ajustes de la cartera: a cuántas posiciones se reparte y a quién se da preferencia si no caben todas.
export const AJUSTES_BUSCADOR = { posiciones: 10, capital: 10000, comisiones: { compra: 0, venta: 0, porcentaje: 0 } }
export const MOMENTUM_N = 120
// La base devuelve los campos en otro orden: se comparan por su valor.
export const mismosAjustes = (a, b) => !!a && !!b && a.posiciones === b.posiciones && a.capital === b.capital && ['compra', 'venta', 'porcentaje'].every(k => (a.comisiones?.[k] || 0) === (b.comisiones?.[k] || 0))
export const reglasDeReparto = (posiciones) => ({ maxPosiciones: posiciones, prioridad: 'momentum', momentumN: MOMENTUM_N, criterioUso: 'desempate', calculoPrioridad: 2 })

// §472: la lista de un plan (lib/planes/lista.js) con el MISMO reparto que «Validar»: la lista, las posiciones y quién entra antes. posiciones null: la lista entera («Buy&Hold»).
export const MAX_POSICIONES_PLAN = 20
export const listaParaPlan = (l, posiciones = null) => ({ universo: l.universo, ...(l.universo === 'manual' ? { simbolos: l.simbolos } : {}), modo: 'concentrado', ...(posiciones == null ? {} : reglasDeReparto(posiciones)) })

// El cuerpo de /api/multibacktest de una combinación. peticion: el campo universo (lib/universoBacktesting.js), o null con una lista tuya.
export function cuerpoDe({ estrategia, simbolos, peticion = null, ajustes }) {
  return { symbols: simbolos, modoAsig: 'concentrado', weights: {},
    cfg: { capitalIni: ajustes.capital, years: null, fromDate: DESDE, toDate: HASTA, sizeRules: reglasDeReparto(ajustes.posiciones ?? AJUSTES_BUSCADOR.posiciones) },
    strategyId: esMantener(estrategia) ? null : estrategia.id, isNoStrategy: esMantener(estrategia), filtros: [], intervalo: intervaloDe(estrategia), comisiones: ajustes.comisiones, ...(peticion ? { universo: peticion } : {}) }
}

// §433: la versión del cálculo. 2 = la estrategia empieza sin nada comprado (ctx.desde). Subirla hace que las filas de antes avisen y se rehagan.
// 3 = el dinero invertido, a su valor de cada día (§440).
export const MOTOR = 3
// La huella de una combinación: si nada ha cambiado (la regla, los valores, los ajustes), la fila ya calculada vale y no se repite.
export function huellaDe({ estrategia, simbolos, peticion = null, ajustes }) {
  const { nombre, descripcion, ...regla } = estrategia.definition || {}
  return huella([regla, paramsDe(estrategia), simbolos, peticion?.mascara || null, ajustes, COPIAS, ORDENES, DESDE, HASTA, ...(ajustes ? [MOTOR] : [])])   // sin ajustes, la regla de la estrategia: no depende del cálculo
}

// §429: la regla de una estrategia (sin su nombre ni su descripción). Una fila vale mientras no cambie.
export const reglaDeEstrategia = (e) => huellaDe({ estrategia: e, simbolos: [], ajustes: null })
// Por qué una fila guardada ya no vale, o null. listaLeida: false mientras se leen las vistas o tus listas. ajustes: null = no se miran.
export function porQueAntigua({ fila: f, estrategia, lista, listaLeida = true, ajustes = null }) {
  if (!estrategia) return 'Esa estrategia ya no existe.'
  if (!lista && !listaLeida) return null
  if (!lista) return f.listaId.startsWith('vista:') ? 'Esa vista del screener ya no existe.' : 'Esa lista ya no existe o está vacía.'
  if (f.regla !== reglaDeEstrategia(estrategia)) return 'La estrategia ha cambiado desde que se calculó: vuelve a pulsar «Calcular».'
  if (f.reglaLista && f.reglaLista !== lista.regla) return `${lista.tipo === 'hoy' ? 'Los valores de esa lista han cambiado' : 'Los filtros de esa vista, o las empresas que mira en cada fecha, han cambiado'} desde que se calculó: vuelve a pulsar «Calcular».`
  if (f.motor !== MOTOR) return 'Calculada con una versión anterior del cálculo: vuelve a pulsar «Calcular».'
  if (ajustes && !mismosAjustes(f.ajustes, ajustesPara(estrategia, ajustes))) return 'Calculada con otros ajustes (posiciones, dinero o comisión): vuelve a pulsar «Calcular».'
  return null
}
// §429: cómo le va a UNA estrategia en las listas donde se ha calculado con su regla de ahora: { clave, n, total, texto } o null si no hay ninguna.
// Manda el mejor resultado; las listas hechas hoy no cuentan (si solo hay de esas, clave 'info').
// filas: TODAS las guardadas (las referencias también), en lista.
export function resumenDe(filas, estrategiaTuya) {
  const estrategia = paraListas(estrategiaTuya), todas = Object.fromEntries((filas || []).map(f => [claveDe(f.estrategiaId, f.listaId), f]))
  const mias = (filas || []).filter(f => f.estrategiaId === estrategia.id && f.listaId !== TODO.id && f.regla === reglaDeEstrategia(estrategia)), cuentan = mias.filter(f => f.tipo !== 'hoy')
  if (!mias.length) return null
  const total = cuentan.length, en = (n) => `${n} de ${total} ${total === 1 ? 'lista' : 'listas'}`
  if (!total) return { clave: 'info', n: mias.length, total, texto: 'Solo en listas hechas hoy' }
  if (estrategia === MANTENER) { const n = cuentan.filter(f => f.r[2] > f.sp.r[2]).length; return { clave: 'ref', n, total, texto: `Referencia: ${n ? en(n) : 'ninguna lista'} gana${n > 1 ? 'n' : ''} al índice` } }
  const js = cuentan.map(f => juicioDe(f, todas))
  for (const [k, por] of [['usa'], ['otra', false], ['duda'], ['mant'], ['falta'], ['otra', true], ['desc']]) { const n = js.filter(j => j.clave === k && (por == null || j.porLista === por)).length; if (n) return { clave: k, n, total, texto: k === 'falta' ? 'Falta calcular la referencia' : `${RESULTADOS[k].nombre} en ${en(n)}` } }
  return null
}

// ── En este navegador: las estrategias y listas marcadas y las posiciones ──
// Lo calculado va en la base desde §426 (lib/combinaciones.js). filas: lo que quedara aquí de antes, para subirlo una vez.
export const CLAVE_BUSCADOR = 'backtesting.buscador'
// §472: con otro número de posiciones que el de «Mejores combinaciones» (solo desde «Validar»), la fila va aparte: `…|5`. Así no pisa a la de siempre.
export const claveDe = (estrategiaId, listaId, posiciones = null) => `${estrategiaId}|${listaId}${posiciones == null ? '' : `|${posiciones}`}`
export const esVariante = (clave) => String(clave).split('|').length > 2
export function leeBuscador(almacen) {
  try { const x = JSON.parse(almacen.getItem(CLAVE_BUSCADOR)); if (x?.v === 1 && x.filas && typeof x.filas === 'object') return x } catch (_) {}
  return { v: 1, filas: {}, estrategias: null, listas: null, ajustes: null }
}
export function guardaBuscador(almacen, x) { try { almacen.setItem(CLAVE_BUSCADOR, JSON.stringify(x)); return true } catch (_) { return false } }
