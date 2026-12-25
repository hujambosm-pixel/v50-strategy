// lib/buscador.js — «Mejores combinaciones» (antes «Buscar»), en el Backtesting (docs/builder.md §424 y §426): qué combinación de estrategia y lista gana al S&P 500.
// Puro: periodos, cifras por periodo, los resultados, las listas y el cuerpo de la petición (el MISMO de «Comparar» más el campo
// `buscador`, para que la cifra de la fila y la de «Comparar» salgan del mismo cálculo).
import { normalizaVista } from './screener/vista'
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

// ── Los resultados ──
export const RESULTADOS = {
  dem: { nombre: 'Demostrada', orden: 0, color: '#2fd08d' },
  pro: { nombre: 'Prometedora', orden: 1, color: '#ffcf5c' },
  no: { nombre: 'No gana al índice', orden: 2, color: '#9db1c8' },
  info: { nombre: 'No cuenta como prueba', orden: 3, color: '#c9a6ff' },
  ref: { nombre: 'Referencia', orden: -1, color: '#00d4ff' },   // §437: Buy&Hold de la lista, siempre arriba
}
// fila: { tipo: 'limpia' | 'casi' | 'hoy', r: [tres], sp: { r: [tres] }, azar: { pct: [tres] } | null }
export function resultadoDe(f) {
  if (f.estrategiaId === MANTENER.id) return 'ref'
  if (f.tipo === 'hoy') return 'info'
  if (!(f.r?.[2] > f.sp?.r?.[2])) return 'no'
  const dos = f.r[0] > f.sp.r[0] && f.r[1] > f.sp.r[1]
  const merito = !!f.azar && f.azar.pct[0] >= LISTON_AZAR && f.azar.pct[1] >= LISTON_AZAR
  return dos && merito && f.tipo === 'limpia' ? 'dem' : 'pro'
}
export const ordenaFilas = (filas) => [...filas].sort((a, b) => RESULTADOS[resultadoDe(a)].orden - RESULTADOS[resultadoDe(b)].orden || (b.r[2] ?? -999) - (a.r[2] ?? -999) || (a.clave < b.clave ? -1 : 1))

function huella(x) {
  const t = JSON.stringify(x)
  let a = 5381, b = 52711
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (Math.imul(a, 33) ^ c) >>> 0; b = (Math.imul(b, 31) + c) >>> 0 }
  return a.toString(36) + b.toString(36)
}
// §426: lo que decide QUÉ empresas pasan una vista (sus filtros encendidos, sectores y universo). Cambiar sus columnas no cuenta.
export function reglaDeVista(vista) {
  const v = normalizaVista(vista)
  return huella([v.universo.sp500, v.universo.ndx, v.universo.listas, [...v.sectoresFuera].sort(), Object.keys(v.filtros).sort().filter(k => v.filtros[k].on).map(k => [k, v.filtros[k]])])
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
export function listasParaBuscar({ vistas = [], wlLists = [], watchlist = [] }) {
  const out = [{ id: 'ndx_todo', universo: 'ndx_todo', nombre: 'Nasdaq-100 de cada momento', regla: 'ndx', tipo: 'limpia', grupo: 'Con los valores de cada momento' }]
  for (const v of vistas) out.push({ regla: reglaDeVista(v.vista), id: `vista:${v.id}`, universo: `vista:${v.id}`, nombre: `Vista «${v.nombre}»`, sinPasado: avisoDePasado(v.vista), tipo: 'casi', grupo: 'Tus vistas del screener, semana a semana' })
  for (const l of wlLists) {
    const simbolos = [...new Set(watchlist.filter(w => (w.list_ids || []).includes(l.id)).map(w => w.symbol))].sort()
    if (simbolos.length) out.push({ regla: huella(simbolos), id: `lista:${l.id}`, universo: 'manual', simbolos, nombre: `Tu lista «${l.name}»`, tipo: 'hoy', grupo: 'Tus listas, hechas hoy (no cuentan como prueba)' })
  }
  return out
}

const paramsDe = (s) => { try { return typeof s?.params === 'string' ? JSON.parse(s.params) : (s?.params || {}) } catch (_) { return {} } }
export const intervaloDe = (s) => paramsDe(s).intervalo === 'semanal' ? 'semanal' : 'diario'
export const esDeTarjetas = (s) => !!s?.definition && typeof s.definition === 'object' && s.definition.tipo === 'editor'

// Los ajustes de la cartera: a cuántas posiciones se reparte y a quién se da preferencia si no caben todas.
export const AJUSTES_BUSCADOR = { posiciones: 10, capital: 10000, comisiones: { compra: 0, venta: 0, porcentaje: 0 } }
export const MOMENTUM_N = 120
// La base devuelve los campos en otro orden: se comparan por su valor.
export const mismosAjustes = (a, b) => !!a && !!b && a.posiciones === b.posiciones && a.capital === b.capital && ['compra', 'venta', 'porcentaje'].every(k => (a.comisiones?.[k] || 0) === (b.comisiones?.[k] || 0))
export const reglasDeReparto = (posiciones) => ({ maxPosiciones: posiciones, prioridad: 'momentum', momentumN: MOMENTUM_N, criterioUso: 'desempate', calculoPrioridad: 2 })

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
  if (f.reglaLista && f.reglaLista !== lista.regla) return `${lista.tipo === 'hoy' ? 'Los valores de esa lista han cambiado' : 'Los filtros de esa vista han cambiado'} desde que se calculó: vuelve a pulsar «Calcular».`
  if (f.motor !== MOTOR) return 'Calculada con una versión anterior del cálculo: vuelve a pulsar «Calcular».'
  if (ajustes && !mismosAjustes(f.ajustes, ajustesPara(estrategia, ajustes))) return 'Calculada con otros ajustes (posiciones, dinero o comisión): vuelve a pulsar «Calcular».'
  return null
}
// §429: cómo le va a UNA estrategia en las listas donde se ha calculado con su regla de ahora: { clave, n, total, texto } o null si no hay ninguna.
// Manda el mejor resultado; las listas hechas hoy no cuentan (si solo hay de esas, clave 'info').
export function resumenDe(filas, estrategiaTuya) {
  const estrategia = paraListas(estrategiaTuya)
  const mias = (filas || []).filter(f => f.estrategiaId === estrategia.id && f.regla === reglaDeEstrategia(estrategia)), cuentan = mias.filter(f => f.tipo !== 'hoy')
  if (!mias.length) return null
  const total = cuentan.length, en = (n) => `${n} de ${total} ${total === 1 ? 'lista' : 'listas'}`
  if (!total) return { clave: 'info', n: mias.length, total, texto: 'Solo en listas hechas hoy' }
  if (estrategia === MANTENER) { const n = cuentan.filter(f => f.r[2] > f.sp.r[2]).length; return { clave: 'ref', n, total, texto: `Referencia: ${n ? en(n) : 'ninguna lista'} gana${n > 1 ? 'n' : ''} al índice` } }
  for (const k of ['dem', 'pro']) { const n = cuentan.filter(f => resultadoDe(f) === k).length; if (n) return { clave: k, n, total, texto: `${RESULTADOS[k].nombre} en ${en(n)}` } }
  return { clave: 'no', n: total, total, texto: `No gana al índice en ${total === 1 ? 'la lista probada' : `ninguna de ${total} listas`}` }
}

// ── En este navegador: las estrategias y listas marcadas y las posiciones ──
// Lo calculado va en la base desde §426 (lib/combinaciones.js). filas: lo que quedara aquí de antes, para subirlo una vez.
export const CLAVE_BUSCADOR = 'backtesting.buscador'
export const claveDe = (estrategiaId, listaId) => `${estrategiaId}|${listaId}`
export function leeBuscador(almacen) {
  try { const x = JSON.parse(almacen.getItem(CLAVE_BUSCADOR)); if (x?.v === 1 && x.filas && typeof x.filas === 'object') return x } catch (_) {}
  return { v: 1, filas: {}, estrategias: null, listas: null, ajustes: null }
}
export function guardaBuscador(almacen, x) { try { almacen.setItem(CLAVE_BUSCADOR, JSON.stringify(x)); return true } catch (_) { return false } }
