// lib/planes/cartera.js — EL PLAN CON UNA SOLA CARTERA (docs/builder.md §325; boceto bocetos/plan-parte-unica.html, aceptado por Sergi
// el 06/12: «sí, a todas»). Puro: el formato nuevo, su validación y la conversión de los planes guardados (formato 1, con partes) al
// nuevo y de vuelta. De momento el motor (lib/planes/plan.js) sigue calculando el formato 1: planDesdeCartera da el plan de siempre
// cuando la cartera se puede calcular así (solo activos, o una sola estrategia al 100 %); los demás casos llegarán con el motor nuevo.
//
// FORMATO 2 (el de siempre, sin `piezas` ni `reparto`, y con `cartera`):
// {
//   tipo: 'plan', formato: 2, calculo, nombre?, descripcion?, dinero, impuestos, costes, periodo,
//   cartera: {
//     piezas: [pieza],                 de 1 a MAX_PIEZAS_CARTERA; sus pesos (fracciones) suman 1
//     aportaciones: 'ahora' | 'partida' | 'atras' | 'liquidez',   a dónde va el dinero nuevo (como en la parte Buy&Hold de hoy)
//     normas: [norma],                 las reglas únicas (lib/planes/normas.js), que miran y mueven la cartera entera
//     id?: texto,                      el id de la parte Buy&Hold de la que salió (para volver al formato 1 sin cambiar nada)
//   },
// }
// pieza, una de:
//   { id, tipo: 'activo', simbolo, peso }       comprar y mantener un símbolo de la caché, o 'LIQUIDEZ' (efectivo que no rinde)
//   { id, tipo: 'estrategia', peso, estrategia, activo, ocioso, … }   una estrategia de tarjetas con SU dinero: los mismos campos de la
//       pieza estrategia de hoy (lib/planes/estrategia.js: donde/lista, ociosoRegla, aportacionDentro, apalancamiento, velas, filtros).
//       Su `ocioso` es dónde espera su dinero mientras no hay operación (liquidez, un símbolo o una regla).
// La CLAVE de una pieza (con la que las reglas la nombrarán): el símbolo si es un activo; '@' + id si es una estrategia.
//
// CONVERSIÓN DE LO GUARDADO (carteraDesdePlan):
//   · una parte Buy&Hold → un activo por símbolo, con su peso × el % de la parte; sus reglas (las de antes se convierten con
//     piezaConNormas) pasan a la cartera y sus aportaciones también;
//   · una parte con estrategia → una pieza estrategia con su %;
//   · un símbolo en dos partes Buy&Hold → un solo activo con la suma de los pesos.
// Avisos (las cifras pueden cambiar, aceptado por Sergi): con varias partes, las reglas de una parte Buy&Hold miran ahora la cartera
// entera; con varias estrategias, cada una tiene su dinero (ya no una cuenta común con un ocioso compartido).
import { validaPiezaEstrategia } from './estrategia'
import { validaNormas, piezaConNormas } from './normas'
import { APORTACIONES_PESOS, clavesEstrategia } from './pesos'

export const FORMATO_CARTERA = 2
export const MAX_PIEZAS_CARTERA = 12
export const TIPOS_PIEZA_CARTERA = Object.freeze(['activo', 'estrategia'])
export const AVISO_REGLAS_CARTERA = 'Las reglas de la parte Buy&Hold miran ahora toda la cartera: revisa sus % (las cifras pueden cambiar).'
export const AVISO_CUENTA_COMUN = 'Cada estrategia tiene ahora su propio dinero y su propio dinero ocioso (antes compartían uno): las cifras pueden cambiar.'
export const AVISO_TIPO_VIEJO = 'Este plan tiene un tipo de parte antiguo que la cartera no conoce: no se puede convertir.'
const RE_SIMBOLO = /^\^?[A-Z0-9][A-Z0-9.=-]{0,14}$/
const RE_ID = /^[A-Za-z0-9_-]{1,30}$/
const esSimbolo = (s) => s === 'LIQUIDEZ' || (typeof s === 'string' && RE_SIMBOLO.test(s) && s !== 'ETF')
const redondea = (x) => Math.round(x * 1e12) / 1e12

export const esPlanCartera = (plan) => plan?.formato === FORMATO_CARTERA && !!plan?.cartera
export const claveDe = (p) => p?.tipo === 'estrategia' ? `@${p.id}` : p?.simbolo
export const piezasCartera = (plan) => Array.isArray(plan?.cartera?.piezas) ? plan.cartera.piezas : []
export const estrategiasDe = (plan) => piezasCartera(plan).filter(p => p.tipo === 'estrategia')
export const activosDe = (plan) => piezasCartera(plan).filter(p => p.tipo === 'activo')
// Los pesos de partida como objeto { clave: fracción } (lo que hoy es objetivoDe de la parte Buy&Hold, con las estrategias dentro).
export const pesosPartida = (plan) => Object.fromEntries(piezasCartera(plan).map(p => [claveDe(p), p.peso]))

// Los errores de la cartera de un plan (lista vacía si está bien). Cada uno dice qué pieza.
export function validaCartera(plan) {
  const c = plan?.cartera
  if (!c || typeof c !== 'object') return ['Falta la cartera del plan.']
  const ps = c.piezas, e = []
  if (!Array.isArray(ps) || !ps.length) return ['La cartera está vacía: añade un activo o una estrategia.']
  if (ps.length > MAX_PIEZAS_CARTERA) e.push(`La cartera: como mucho ${MAX_PIEZAS_CARTERA} piezas.`)
  const ids = new Set(), claves = new Set()
  ps.forEach((p, k) => {
    const d = `Pieza ${k + 1}`
    if (!TIPOS_PIEZA_CARTERA.includes(p?.tipo)) { e.push(`${d}: tiene que ser un activo o una estrategia.`); return }
    if (!RE_ID.test(String(p.id ?? ''))) e.push(`${d}: le falta su identificador.`)
    else if (ids.has(p.id)) e.push(`${d}: su identificador «${p.id}» está repetido.`)
    ids.add(p.id)
    if (!(Number.isFinite(p.peso) && p.peso > 0 && p.peso <= 1)) e.push(`${d}: su % tiene que ser mayor que 0 y como mucho 100 %.`)
    if (p.tipo === 'activo') {
      if (p.simbolo === '' || p.simbolo == null) e.push(`${d}: falta elegir el activo.`)
      else if (!esSimbolo(p.simbolo)) e.push(`${d}: «${p.simbolo}» no es un símbolo válido (en mayúsculas, como SPY, TQQQ o ^GSPC).`)
      else if (claves.has(p.simbolo)) e.push(`${d}: ${p.simbolo === 'LIQUIDEZ' ? 'la liquidez' : p.simbolo} sale dos veces en la cartera.`)
      claves.add(p.simbolo)
    } else e.push(...validaPiezaEstrategia(p).map(m => `${d} (${p.estrategia?.name || 'estrategia'}): ${m}`))
  })
  const suma = ps.reduce((t, p) => t + (Number(p?.peso) || 0), 0)
  if (Math.abs(suma - 1) > 1e-9) e.push(`Los % de la cartera tienen que sumar 100 % (ahora suman ${Math.round(suma * 1000) / 10} %).`)
  if (!APORTACIONES_PESOS.includes(c.aportaciones)) e.push('El dinero que le llega: según los pesos de ahora, los de partida, al que más se ha quedado atrás o a la liquidez.')
  if (c.normas !== undefined) {
    e.push(...validaNormas({ normas: c.normas }))
    // §329: una regla solo puede nombrar ('@' + id) una estrategia que está en la cartera.
    const hay = new Set(ps.filter(p => p?.tipo === 'estrategia').map(p => `@${p.id}`))
    for (const k of clavesEstrategia({ normas: c.normas })) if (!hay.has(k)) e.push(`Las reglas nombran «${k}», que no es ninguna estrategia de la cartera.`)
  }
  if (c.id !== undefined && !RE_ID.test(String(c.id))) e.push('El identificador de la cartera no es válido.')
  return e
}

// Un plan guardado (formato 1, con partes) → { plan (formato 2) | null, avisos }. Un plan que ya es formato 2 vuelve tal cual.
export function carteraDesdePlan(plan) {
  if (esPlanCartera(plan)) return { plan, avisos: [] }
  const { piezas = [], reparto: _r, formato: _f, ...resto } = plan || {}
  if (piezas.some(x => x?.tipo !== 'estrategia' && x?.tipo !== 'pesos')) return { plan: null, avisos: [AVISO_TIPO_VIEJO] }
  const partesPesos = piezas.filter(x => x.tipo === 'pesos'), nEstr = piezas.length - partesPesos.length
  const avisos = [], out = [], porSimbolo = new Map(), normas = []
  for (const x of piezas) {
    const w = Number(x.peso) || 0
    if (x.tipo === 'estrategia') { out.push({ ...x, peso: redondea(w) }); continue }
    const conNormas = x.normas !== undefined ? x : piezaConNormas(x)
    for (const p of x.pesos || []) {
      const q = redondea(w * (Number(p.peso) || 0))
      if (porSimbolo.has(p.simbolo)) { const a = porSimbolo.get(p.simbolo); a.peso = redondea(a.peso + q); continue }
      const a = { id: p.simbolo || `a${out.length + 1}`, tipo: 'activo', simbolo: p.simbolo, peso: q }
      if (p.simbolo) porSimbolo.set(p.simbolo, a)
      out.push(a)
    }
    normas.push(...(conNormas.normas || []))
  }
  if (normas.length && piezas.length > 1) avisos.push(AVISO_REGLAS_CARTERA)
  if (nEstr > 1) avisos.push(AVISO_CUENTA_COMUN)
  // Las aportaciones: las de la parte Buy&Hold si es la única parte; si no, según los pesos de partida (lo que hacía el reparto entre partes).
  const aportaciones = partesPesos.length === 1 && piezas.length === 1 ? partesPesos[0].aportaciones || 'ahora' : 'partida'
  const cartera = { piezas: out, aportaciones, normas, ...(partesPesos.length === 1 && piezas.length === 1 ? { id: partesPesos[0].id } : {}) }
  return { plan: { ...resto, formato: FORMATO_CARTERA, cartera }, avisos }
}

// §326: lo que dice el plan cuando su cartera todavía no se puede calcular con el motor de hoy.
// §490: hasta 8 estrategias (antes 4). Cada una con lista tarda lo suyo en calcularse.
export const MAX_ESTRATEGIAS_CARTERA = 8
export const AVISO_CARTERA_TODAVIA = `Esta cartera no se puede calcular: como mucho ${MAX_ESTRATEGIAS_CARTERA} estrategias.`
// §326: el plan que calcula el motor: el de formato 1 tal cual; una cartera, convertida (null si todavía no se puede).
export const planParaMotor = (plan) => esPlanCartera(plan) ? planDesdeCartera(plan) : plan
// §327: cómo se reparte el dinero nuevo entre las piezas (reparto.aportacionesA del formato 1) según el de la cartera.
const APORTACION_ENTRE = Object.freeze({ partida: 'pesos', atras: 'infraponderada', ahora: 'ahora' })
// REPARTO del formato 1 cuando el plan tiene una sola parte (el que pone planDe en lib/builder/planPantalla.js).
const REPARTO_UNA = Object.freeze({ aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } })
// La cartera → el plan de formato 1 que calcula el motor de hoy, o null si todavía no se puede. Solo activos → una parte Buy&Hold; una
// sola estrategia al 100 % → su parte. §327: activos y estrategias de UN valor juntos (sin reglas) → los activos en una parte Buy&Hold
// (cada uno con su peso dentro de ella) y cada estrategia en su parte, con reparto.cuenta 'piezas': cada pieza con su dinero (la
// estrategia, con su ocioso). Las aportaciones entre piezas: 'partida' → con los pesos, 'atras' → a la más atrasada, 'ahora' → según lo
// que vale cada una; dentro de los activos, igual. §328: también varias estrategias, con lista (cada una con sus candidatos en
// datos.listas[id]) y cada una con su regla del ocioso.
// §329: con REGLAS (o con el dinero nuevo a la liquidez), la cartera entera es una parte Buy&Hold que MANDA (la primera: peso 1, sus pesos
// = los de todas las piezas, las estrategias con su clave '@' + id, y las reglas) y cada estrategia es su parte con su dinero, y
// reparto.cuenta 'cartera': todo el dinero nuevo entra por la que manda, que pone o quita el % de cada estrategia (ver lib/planes/plan.js).
export function planDesdeCartera(plan) {
  if (!esPlanCartera(plan)) return plan || null
  const { cartera, formato: _f, ...resto } = plan, ps = cartera.piezas || []
  const est = ps.filter(p => p.tipo === 'estrategia'), act = ps.filter(p => p.tipo === 'activo')
  let piezas = null
  if (!est.length && act.length) {
    piezas = [{ id: cartera.id || 'b2', peso: 1, tipo: 'pesos', pesos: act.map(p => ({ simbolo: p.simbolo, peso: p.peso })), normas: cartera.normas || [], aportaciones: cartera.aportaciones }]
  } else if (est.length === 1 && !act.length && !(cartera.normas || []).length) {
    piezas = [{ ...est[0], peso: 1 }]
  } else if (est.length && est.length <= MAX_ESTRATEGIAS_CARTERA && ((cartera.normas || []).length || cartera.aportaciones === 'liquidez')) {   // §329: con reglas
    const ids = new Set(est.map(p => p.id))
    let idM = cartera.id || 'cartera'; while (ids.has(idM)) idM += '_'
    const manda = { id: idM, peso: 1, tipo: 'pesos', pesos: ps.map(p => ({ simbolo: claveDe(p), peso: p.peso })), normas: cartera.normas || [], aportaciones: cartera.aportaciones }
    return { ...resto, formato: 1, piezas: [manda, ...est], reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null }, cuenta: 'cartera' } }
  } else if (est.length && est.length <= MAX_ESTRATEGIAS_CARTERA && !(cartera.normas || []).length && APORTACION_ENTRE[cartera.aportaciones]) {   // §328: también con listas
    const wA = act.reduce((t, p) => t + p.peso, 0), ids = new Set(est.map(p => p.id))
    let idA = cartera.id || 'activos'; while (ids.has(idA)) idA += '_'
    const pa = act.length ? [{ id: idA, peso: wA, tipo: 'pesos', pesos: act.map(p => ({ simbolo: p.simbolo, peso: p.peso / wA })), normas: [], aportaciones: cartera.aportaciones }] : []
    return { ...resto, formato: 1, piezas: [...pa, ...est], reparto: { aportacionesA: APORTACION_ENTRE[cartera.aportaciones], rebalanceo: { calendario: 'nunca', banda: null }, cuenta: 'piezas' } }
  }
  if (!piezas) return null
  return { ...resto, formato: 1, piezas, reparto: { ...REPARTO_UNA, rebalanceo: { ...REPARTO_UNA.rebalanceo } } }
}
