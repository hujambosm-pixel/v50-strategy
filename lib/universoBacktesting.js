// lib/universoBacktesting.js — el selector «Universo» del Backtesting (docs/builder.md §423): los seis de siempre (lib/universoMc.js) y dos más
// con los valores QUE HABÍA EN CADA MOMENTO, para no probar con una lista hecha hoy sabiendo qué valores subieron:
//   'ndx_todo'    el Nasdaq-100 entero: cada valor recibe entradas solo mientras fue miembro (universo_miembros).
//   'vista:<id>'  una vista del screener: cada lunes, los que la pasaban con lo que se sabía ese día (/api/replay-vista).
// En los dos, la lista forma parte de la SEÑAL (como en los planes, §274): si un valor entra en la lista y la señal sigue
// cumpliéndose, se compra. Lo comprado sigue hasta que lo venda la estrategia, aunque salga de la lista.
import { empresaDe } from './universoDinamico'
import { INICIO_UNIVERSO, nDeUniverso, reglaDeUniverso, cargaUniversoMc, estadoUniversoMc } from './universoMc'
import { esUniversoVista, idDeVista, universoDeSemanas, fechaCorta } from './planes/vistaUniverso'

export const UNIVERSO_NDX = 'ndx_todo'
export const esUniversoConLista = (v) => v === UNIVERSO_NDX || esUniversoVista(v)       // los dos nuevos
export const esUniversoBt = (v) => esUniversoConLista(v) || !!nDeUniverso(v)            // todo lo que no es «Lista manual»
export const NOMBRE_NDX = 'Nasdaq-100 entero, el de cada momento'
export const DESDE_FOTOS = '2011-01-03'
// Valores DISTINTOS como mucho en el periodo: cada uno es una lectura de velas y una simulación.
export const MAX_VALORES_BT = 600
const SIN_FIN = '9999-12-31'

// El Nasdaq-100 entero en [desde, hasta]. miembros: filas de universo_miembros · conPrecios: Set de símbolos con velas guardadas.
// Una clase por empresa: si dos símbolos de la misma empresa coinciden en el tiempo (GOOG y GOOGL), queda el que entró antes (a igualdad,
// el primero por orden alfabético); si no coinciden (cambió de símbolo), valen los dos. Devuelve { mascara, simbolos,
// elegidos: { año: [los del 1 de enero] } (para su Buy&Hold), sinPrecios: [miembros sin velas], total }.
export function universoNdx(miembros, conPrecios, desde, hasta) {
  const tramos = (miembros || []).filter(t => t?.simbolo_yahoo && !t.excluido_motivo && t.desde <= hasta && (t.hasta == null || t.hasta > desde) && (t.hasta == null || t.hasta > t.desde))
    .map(t => ({ s: t.simbolo_yahoo, d: t.desde, h: t.hasta ?? SIN_FIN, e: empresaDe(t.nombre) || t.simbolo_yahoo }))
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.s < b.s ? -1 : a.s > b.s ? 1 : 0))
  const quedan = []
  for (const t of tramos) if (!quedan.some(q => q.e === t.e && q.s !== t.s && q.d < t.h && t.d < q.h)) quedan.push(t)
  const mascara = {}, sin = new Set(), con = new Set()
  for (const t of quedan) {
    if (!conPrecios.has(t.s)) { sin.add(t.s); continue }
    con.add(t.s)
    const l = (mascara[t.s] ||= []), u = l[l.length - 1]
    if (u && t.d <= u[1]) { if (t.h > u[1]) u[1] = t.h } else l.push([t.d, t.h])
  }
  const simbolos = [...con].sort(), elegidos = {}
  for (let y = Number(desde.slice(0, 4)); y <= Number(hasta.slice(0, 4)) && y < 2100; y++) {
    const dia = `${y}-01-01`
    const hay = simbolos.filter(s => mascara[s].some(([d, h]) => d <= dia && dia < h))
    if (hay.length) elegidos[y] = hay
  }
  return { mascara: Object.fromEntries(simbolos.map(s => [s, mascara[s]])), simbolos, elegidos, sinPrecios: [...sin].sort(), total: con.size + sin.size }
}

// Lo que hay que leer de la base para cada universo. pideApi: el fetch con sesión (para /api/replay-vista). vistas: las filas de
// screener_vistas ({ id, nombre, vista }). Lanza si algo falla.
export async function cargaUniversoBt(v, { url, headers, fetch: f = fetch, pideApi, vistas = [] }) {
  if (nDeUniverso(v) && !esUniversoConLista(v)) return cargaUniversoMc(nDeUniverso(v), { url, headers, fetch: f, regla: reglaDeUniverso(v) })
  if (v === UNIVERSO_NDX) {
    const [rm, rp] = await Promise.all([
      f(`${url}/rest/v1/universo_miembros?indice=eq.NDX&select=simbolo,simbolo_yahoo,nombre,desde,hasta,excluido_motivo`, { headers }),
      f(`${url}/rest/v1/precios_simbolos?select=simbolo&velas=gt.0`, { headers }),
    ])
    if (!rm.ok || !rp.ok) throw new Error('No se pudo leer el universo de la base de datos.')
    return { miembros: await rm.json(), conPrecios: (await rp.json()).map(x => x.simbolo) }
  }
  const fila = (vistas || []).find(x => String(x.id) === String(idDeVista(v)))
  if (!fila) throw new Error('esa vista del screener ya no existe: elige otra')
  const pide = async (desde) => {
    const r = await pideApi('/api/replay-vista', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vista: fila.vista, desde }) })
    const j = await r.json().catch(() => null)
    if (!j) throw new Error(`no se pudo leer la vista «${fila.nombre}» (HTTP ${r.status})`)
    return j
  }
  let j = await pide(DESDE_FOTOS)
  if (j.error && !(j.semanas || []).length && j.primera && j.primera > DESDE_FOTOS) j = await pide(j.primera)
  if (j.error) throw new Error(j.error)
  return { ...j, nombre: fila.nombre }
}

export const nombreUniversoBt = (v, datos = null) => v === UNIVERSO_NDX ? NOMBRE_NDX : `Vista «${datos?.nombre || '…'}»`

// El botón de ejecutar, con la forma de estadoUniversoMc: { activo, texto, motivo, universo, peticion }. null con «Lista manual».
// peticion: el campo `universo` de /api/multibacktest. Con varias estrategias se ejecutan una detrás de otra.
export function estadoUniversoBt({ universo: v, datos, fromDate, toDate, estrategias = [] }) {
  const ids = (estrategias || []).filter(Boolean)
  const no = (motivo) => ({ activo: false, texto: `▶ EJECUTAR — ${motivo}`, motivo, universo: null })
  if (!esUniversoBt(v)) return null
  const deN = ids.length ? ` · ${ids.length} ESTRATEGIAS` : ''
  if (!esUniversoConLista(v)) {
    if (ids.includes('__portfolio__')) return no('el universo dinámico no admite ◈ Multicartera')
    const e = estadoUniversoMc({ universo: v, datos, fromDate, toDate, estrategias: ids.slice(0, 1) })
    return !e.activo ? e : { ...e, texto: ids.length > 1 ? e.texto + deN : e.texto,
      peticion: { regla: reglaDeUniverso(v), n: nDeUniverso(v), mascara: e.universo.mascara, elegidos: e.universo.elegidos } }
  }
  const nombre = nombreUniversoBt(v, datos)
  if (!datos) return no(v === UNIVERSO_NDX ? 'cargando el Nasdaq-100…' : 'cargando la vista del screener…')
  if (datos.error) return no(datos.error)
  const inicio = v === UNIVERSO_NDX ? INICIO_UNIVERSO : (datos.primera || DESDE_FOTOS)
  if (!fromDate || fromDate < inicio) return no(`${v === UNIVERSO_NDX ? 'el universo empieza' : 'las fotos del screener empiezan'} el ${fechaCorta(inicio)}`)
  const hasta = toDate || new Date().toISOString().slice(0, 10)
  const u = v === UNIVERSO_NDX ? universoNdx(datos.miembros, new Set(datos.conPrecios), fromDate, hasta) : universoDeSemanas(datos.semanas, fromDate, hasta)
  if (!u.simbolos.length) return no(`${nombre}: ningún valor en ese periodo`)
  if (u.simbolos.length > MAX_VALORES_BT) return no(`pasan la vista ${u.simbolos.length} valores distintos; como mucho, ${MAX_VALORES_BT}: añade algún filtro o acorta el periodo`)
  if (ids.includes('__portfolio__')) return no('este universo no admite ◈ Multicartera')
  if (!ids.length) return no('elige una estrategia')
  return { activo: true, motivo: null, universo: u, texto: `▶ EJECUTAR — ${nombre} (${u.simbolos.length} valores)${ids.length > 1 ? deN : ''}`,
    peticion: { regla: v === UNIVERSO_NDX ? 'indice' : 'vista', n: v === UNIVERSO_NDX ? null : idDeVista(v), nombre, conReferencias: true, mascara: u.mascara, elegidos: u.elegidos || {} } }
}
