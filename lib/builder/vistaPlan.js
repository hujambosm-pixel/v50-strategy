// lib/builder/vistaPlan.js — lo que la pantalla del plan dice de una VISTA DEL SCREENER usada como valores (docs/builder.md §275).
// Puro: los filtros de la vista en una línea, cuántos valores hay cada semana y los avisos.
import { FILTROS } from '../screener/filtros'
import { textoEncendido } from '../screener/opciones'
import { normalizaVista } from '../screener/vista'
import { avisoNoSeAplica } from '../replay/vistaReplay'
import { universoDeSemanas } from '../planes/vistaUniverso'

// La primera foto del screener que se pide (si las fotos empiezan más tarde, /api/replay-vista lo dice y se pide desde su primera).
export const DESDE_FOTOS = '2011-01-03'

// Los filtros encendidos de la vista, como en la línea de encendidos del screener: ['ROCE ≥ 25 %', …], y los sectores que quita.
export function filtrosDeVista(vista) {
  const v = normalizaVista(vista || {})
  const filtros = FILTROS.filter(f => !f.proximamente && v.filtros[f.id]?.on).map(f => `${f.columna || f.nombre} ${textoEncendido(f, v.filtros[f.id])}`)
  return { filtros, sectoresFuera: (v.sectoresFuera || []).length }
}
export function lineaFiltros(vista) {
  const { filtros, sectoresFuera } = filtrosDeVista(vista)
  const partes = [...filtros, ...(sectoresFuera ? [`sin ${sectoresFuera} sector${sectoresFuera === 1 ? '' : 'es'}`] : [])]
  return partes.length ? partes.join(' · ') : 'Ningún filtro encendido'
}

// §465: una vista con «Tus listas» las usa hoy, no en el pasado. Texto, o null si no las lleva.
export const SIN_TUS_LISTAS = 'Sin contar «Tus listas»: en el pasado solo cuentan las empresas que estaban en el índice en cada fecha, porque tus listas las hiciste sabiendo cuáles subieron.'
export const notaListas = (vista) => normalizaVista(vista || {}).universo.listas ? SIN_TUS_LISTAS : null

// Cuántos valores pasan cada semana del periodo (el menor y el mayor) y cuántos distintos.
export function cuentaVista(semanas, desde, hasta) {
  const u = universoDeSemanas(semanas, desde, hasta)
  const n = (semanas || []).filter(([l], k, s) => (s[k + 1]?.[0] ?? '9999-12-31') > desde && l <= hasta).map(s => new Set(s[1]).size)
  return { distintos: u.simbolos.length, semanas: n.length, min: n.length ? Math.min(...n) : 0, max: n.length ? Math.max(...n) : 0 }
}
export const textoCuenta = (c) => !c.semanas ? '' : `Cada lunes, entre ${c.min} y ${c.max} valores · ${c.distintos} distintos en el periodo`

// El filtro que no se aplica en todo el periodo (el PEG esperado antes de junio de 2024), con el texto del Replay.
export function avisoVista(datos) {
  if (!datos || datos.error || !(datos.noSeAplican || []).length) return null
  const nombre = (id) => { const f = FILTROS.find(x => x.id === id); return f ? (f.columna || f.nombre) : id }
  return avisoNoSeAplica(datos.noSeAplican, datos.seAplicaDesde || {}, nombre) || null
}

// §277: las dos filas de «comprar y mantener» con una vista (su «?» en la tabla).
export const AYUDA_BH_VISTA = {
  ACTIVO: 'Comprar y mantener la vista, siguiendo su lista. El primer lunes se compra a partes iguales todo lo que pasa la vista. Cada lunes se vende lo que ha SALIDO y ese dinero se reparte a partes iguales SOLO entre los que han ENTRADO; lo que sigue en la lista no se toca (así no hay órdenes de más). Si sale algo y no entra nadie, el dinero espera en liquidez; si entran valores sin dinero de una venta, no se compran. Cada aportación compra un solo valor: el de la lista con menos dinero. Con las comisiones e impuestos de tu plan y vendiendo todo el último día. Ejemplo: con 10.000 € y 4 valores, 2.500 € en cada uno; un lunes sale C (vale 3.000 €) y entran E y F: se vende C y se compran E y F con 1.500 € cada uno; A, B y D no se tocan.',
  VISTA_PRIMER: 'Comprar y mantener la lista del PRIMER lunes del plan, sin tocarla nunca. La lista se calcula con lo que se sabía ese día (los precios y las cuentas de entonces: si el PER era 15 y hoy es 40, cuenta el 15). Cada aportación compra un solo valor de esa lista: el que tiene menos dinero. Con las comisiones e impuestos de tu plan y vendiendo todo el último día. Ejemplo: con 10.000 € y 20 valores el primer lunes, 500 € en cada uno, y ya no se vende ninguno hasta el final.',
}
export const AYUDA_VISTA = 'Cada LUNES, los valores que se pueden comprar son los que pasaban esta vista del screener con lo que se sabía ese día (las cuentas publicadas hasta entonces y los precios hasta el viernes). La estrategia decide cuándo comprar y cuándo vender: lo comprado se queda aunque el valor salga de la lista. Si la señal de la estrategia es «de estado» (p. ej. «cierre por encima de su media»), compra en cuanto el valor entra en la lista si se sigue cumpliendo. Se usa la vista tal como está ahora en el screener: si la cambias allí, el plan cambia. Cuentan las empresas que estaban en el S&P 500 o el Nasdaq-100 ese lunes; «Tus listas», no. Límites: no hay datos antes de 2011 y faltan los precios de parte de las empresas que desaparecieron, así que el pasado sale algo mejor de lo que fue. Ejemplo: la vista «Empresas con poca deuda» deja pasar 25 valores el lunes 05/03/2018; si «Sigue la tendencia» da señal en 3 de ellos esa semana, solo esos 3 se pueden comprar.'

// §278: los filtros de la vista que se pueden poner «al revés» en la tabla de «Tu dinero»: los encendidos que se aplican en alguna semana
// (no el de la señal de una estrategia, que las fotos no tienen). [{ id, texto: 'ROCE ≥ 25 %' }].
export function filtrosParaReves(vista, datos) {
  const v = normalizaVista(vista || {})
  const nunca = new Set((datos?.noSeAplican || []).filter(id => !datos?.seAplicaDesde?.[id]))
  return FILTROS.filter(f => !f.proximamente && !f.conEstrategia && v.filtros[f.id]?.on && !nunca.has(f.id))
    .map(f => ({ id: f.id, texto: `${f.columna || f.nombre} ${textoEncendido(f, v.filtros[f.id])}` }))
}
export const nombreReves = (texto) => `Tu plan con «${texto}» al revés`
export const AYUDA_REVES = 'Para saber si un filtro de la vista ayuda: la misma estrategia, con el mismo dinero, pero cada lunes solo con los valores que cumplen TODOS los demás filtros de la vista y NO ese. Un valor al que le falta el dato de ese filtro no entra en ninguno de los dos grupos. Si sale mucho peor que tu plan, el filtro ayuda; si sale parecido o mejor, ese filtro sobra. Ejemplo: tu plan con «ROCE ≥ 25 %» acaba en 23.800 € y «al revés» (las de ROCE menor de 25 %) en 15.000 €: el filtro te aportó unos 8.800 €. Mira también cuántos valores quedan (junto al desplegable): con muy pocos, casi todo tu dinero se queda en el ocioso y la cifra dice más del ocioso que del filtro. No se guarda con el plan: se calcula al elegirlo.'
