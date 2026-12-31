// lib/planes/normas.js — LAS REGLAS ÚNICAS de una parte Buy&Hold (docs/builder.md §317; boceto bocetos/reglas-unicas.html, forma A,
// aceptada por Sergi el 03/12). Sustituyen a «Volver a los pesos», «Reglas si… entonces…» y «Escalones»: cada regla tiene las MISMAS
// 4 piezas. Puro: validar y convertir lo de antes; el dinero lo mueve lib/planes/plan.js.
//
// PIEZA (tipo 'pesos'): { …, pesos, aportaciones, normas: [norma] }   (con `normas`, volver / reglas / escalones no se usan)
// norma: {
//   grupo?: texto        escalones enlazados: comparten la pieza 4 (la de la primera del grupo) y, con hondo 'directo', si mientras
//   hondo?: 'directo'|'uno'   esperan se arma una más honda, actúa la más honda (las de antes quedan gastadas).
//   arma: { …cond, veces: 'cada' | 'porCaida' | 'una' }     1 · CUÁNDO SE ARMA y cuántas veces
//   espera: null | cond                                     2 · Y LUEGO ESPERA A (opcional)
//   hace: { tipo: 'pesos', pesos } | { tipo: 'partida' } | { tipo: 'ahora' }                 3 · QUÉ HACE
//       | { tipo: 'mover', pct, de, a, sobre: 'parte' | 'simbolo' } | { tipo: 'vender', de, a? }
//       | { tipo: 'dar', pct (fracción de la parte), de, activo, estrategia }
//   acaba: { tipo: 'momento' | 'queda' | 'cond' | 'meses' | 'estrVende', cond?, meses?, a: 'partida' | 'antes', minMeses?, minVelas? }   4
// }
// cond (lo que miran las piezas 1, 2 y 4), una de:
//   { filas, cuando?: 'pasa' | 'esta', no?: true }   filas del catálogo (no: true = cuando las filas NO se cumplen) (cualquier símbolo, diarias/semanales, Y/O), como los filtros del plan;
//   { caida: { quien, desde: 'maxHist' | 'maxN', n?, pct } }   cierre a un pct % o más por debajo del MÁXIMO DE LA VELA (el de los
//                                           «Niveles de caída»), de toda la historia o de las últimas n velas;
//   { calendario: 'mes' | 'trimestre' | 'anio' }   el primer día de cada periodo (a la apertura);
//   { separa: puntos }                    algún peso se separa más de N puntos de los que tocan ahora;
//   { senal: { estrategia, activo } }     la señal de compra de una estrategia de tarjetas en un valor (actúa el día en que compraría).
//
// CÓMO ACTÚA (todo al cierre; la orden, a la apertura siguiente; una fila semanal, al cierre de la última sesión de la semana):
// · Cada regla tiene SU estado: armada / en curso / gastada. Se ARMA el día en que su condición PASA a cumplirse (el primer día del plan
//   cuenta si ya se cumple); «separa» y el calendario, cada día que tocan. No se arma estando en curso ni gastada.
// · Armada, espera a la pieza 2 («pasa» = el día en que pasa a cumplirse; «esta» = cualquier día que se cumple; sin pieza 2, al momento).
//   Lo armado se recuerda hasta actuar (en un máximo nuevo se olvida, con «una vez por caída»).
// · Veces: 'cada' = se vuelve a armar cuando su condición vuelve a pasar a cumplirse; 'porCaida' = no hasta que el símbolo que cae hace un
//   máximo nuevo (con «caída», un cierre en su máximo; con filas, un cierre por encima del máximo de cierre del día en que actuó);
//   'una' = una sola vez (en un grupo, hasta que el grupo acaba).
// · Una regla que no cambiaría nada (pasar a los pesos que ya hay; mover o vender lo que no se tiene) no actúa ni se gasta.
// · Si varias actúan el mismo día, se aplican de abajo arriba: manda la de MÁS ARRIBA. Lo que acaba ese día va antes.
// · Pieza 4: 'momento' / 'queda' = no queda en curso (un ajuste; o se queda en esos pesos); 'cond' = vuelve el día en que se cumple (o pasa a
//   cumplirse); 'meses' = vuelve N meses después; 'estrVende' (solo con «dar») = cuando la estrategia vende, ese dinero vuelve a la parte.
//   Vuelve a los pesos de partida o a los que había antes de la regla; minMeses / minVelas: «pero no antes de…».
// · «Volver a los pesos de partida» (hace 'partida') acaba también las demás reglas en curso (y los grupos se rearman).
//
// §320 (04/12, reglas en 3 piezas, boceto bocetos/reglas-tres-piezas.html; Sergi: «planes versátiles para cualquier escenario»). AÑADIDOS
// al motor, sin cambiar nada de lo anterior (una regla sin ellos calcula igual):
// · cond { conds: [cond], …}  una LISTA de condiciones (cada una con union 'Y' | 'O' desde la 2.ª; «Y» antes que «O», como las filas).
//   Cada condición de la lista (y cualquier condición) puede llevar:
//     cuando: 'pasa'   solo el día en que pasa a cumplirse (sin él, cualquier día que se cumple);
//     no: true         cuando NO se cumple;
//     ultimas: N       «se ha cumplido en alguna de las últimas N velas» (hoy incluida), de 1 a 500.
// · caida.modo: 'ha'  «HA CAÍDO un pct % en esta caída»: desde el día en que el cierre queda un pct % por debajo del máximo, se sigue
//   cumpliendo aunque rebote, hasta un MÁXIMO NUEVO (un cierre en su máximo). Sin modo (o 'esta'): «ESTÁ AHORA un pct % por debajo».
// · cond { conPasos: def }   la «Condición con pasos» (lib/condiciones/conPasos.js): se cumple el día en que da la señal (sin «tu compra»).
// · cond { peso: { simbolo, op: 'mas' | 'menos', pct } }   el peso de un símbolo en la parte (al cierre) es más / menos de un pct %.
// · cond { caidaPlan: pct }   el plan entero (su valor liquidativo, como «Peor caída») está un pct % o más por debajo de su máximo.
// · arma.cuando: 'esta'   se arma CUALQUIER día que se cumple (sin estar en curso ni gastada), no solo el día en que pasa a cumplirse.
// · norma.soloLibre: true   solo actúa si NINGUNA otra regla está en curso (ni actúa ese mismo día otra de más arriba que quede en curso):
//   para «o TQQQ o BTAL, el que dé primero la entrada».
// · hace { tipo: 'escalones', pasos: [{ pct, hace }] }   «según lo que haya caído»: mira la PRIMERA condición de caída de la pieza 1; el
//   escalón 1 actúa con su pct, los demás con el suyo (más hondos), cada uno con su «qué hace» (no otra tabla). Por dentro se convierte
//   en un grupo de reglas (expandeNormas): directo al más hondo, comparten la pieza 4 (la de la regla). Las demás condiciones de la
//   lista valen para todos los escalones.
// §491 (31/12, volatilidad objetivo; boceto bocetos/volatilidad-objetivo.html). AÑADIDOS, sin cambiar nada de lo anterior:
// · hace { tipo: 'volatilidad', pct (fracción de la parte que se ajusta), objetivo (%), mira (símbolo), velas, normales: [{ simbolo, peso }]
//     (suman 1), apalancado: null | { simbolo, veces }, tope, sobra (símbolo o 'LIQUIDEZ'), margen?, alAnio? }
//   MULTIPLICADOR = objetivo ÷ volatilidad anualizada de `mira` (la de la condición «Volatilidad anualizada»), como mucho `tope`. Hasta ×1:
//   esa parte en los normales y lo demás a `sobra`; por encima: a = (multiplicador − 1) ÷ (veces − 1) en el apalancado y el resto en los
//   normales. Lo que no se ajusta (1 − pct) vuelve a sus pesos de partida, en proporción. Ej.: 60 %, objetivo 25 y volatilidad 20 → ×1,25;
//   a = 0,25 ÷ 2 = 12,5 % → 7,5 % TQQQ y 52,5 % QQQ. margen: solo actúa si el multiplicador se aparta MÁS de eso del que lleva; alAnio: y
//   siempre al empezar el año. Con «Cuándo acaba», sigue ajustando mientras está en curso. Se aplica desde el primer día si su calendario
//   lo permite (ver plan.js). Solo activos: una estrategia decide ella cuándo vende.
// · cond { calendario: 'dia' | 'semana' }: cada día (se arma todos los días en que se cumple lo demás) y el primer día de cada semana.
import { validaFilas, MAX_FILAS_REGLA, MAX_SIMBOLOS_PESOS, validaDar, esClaveEstrategia } from './pesos'
import { validaConPasos, simbolosConPasos } from '../condiciones/conPasos'

export const MAX_NORMAS = 12
export const MAX_CONDS = 6, MAX_ULTIMAS = 500, MAX_PASOS_ESCALONES = 10
export const VECES_NORMA = Object.freeze(['cada', 'porCaida', 'una'])
export const HACE_NORMA = Object.freeze(['pesos', 'partida', 'ahora', 'mover', 'vender', 'dar', 'escalones', 'volatilidad'])
export const ACABA_NORMA = Object.freeze(['momento', 'queda', 'cond', 'meses', 'estrVende'])
export const CALENDARIO_NORMA = Object.freeze(['dia', 'semana', 'mes', 'trimestre', 'anio'])
const RE_SIMBOLO = /^\^?[A-Z0-9][A-Z0-9.=-]{0,14}$/
const esMercado = (s) => s === 'LIQUIDEZ' || (typeof s === 'string' && RE_SIMBOLO.test(s) && s !== 'ETF')
// §329: en una cartera, los pesos, «mover», «vender» y el peso que se mira también pueden nombrar una estrategia ('@' + su id).
const esSimbolo = (s) => esMercado(s) || esClaveEstrategia(s)
const esValor = (s) => esMercado(s) && s !== 'LIQUIDEZ'
const seVende = (s) => esValor(s) || esClaveEstrategia(s)

// Qué clase de condición es (o null).
export function claseCond(c) {
  if (!c || typeof c !== 'object') return null
  if (c.conds !== undefined) return 'lista'   // §320
  if (c.conPasos !== undefined) return 'conPasos'
  if (c.peso !== undefined) return 'peso'
  if (c.caidaPlan !== undefined) return 'caidaPlan'
  if (c.filas !== undefined) return 'filas'
  if (c.caida !== undefined) return 'caida'
  if (c.calendario !== undefined) return 'calendario'
  if (c.separa !== undefined) return 'separa'
  if (c.senal !== undefined) return 'senal'
  return null
}
function validaCond(c, donde, dentro = false) {
  const k = claseCond(c)
  if (!k) return [`${donde}: falta elegir la condición.`]
  const e0 = []   // §320: lo que vale para cualquier condición
  if (c.ultimas !== undefined && !(Number.isInteger(c.ultimas) && c.ultimas >= 1 && c.ultimas <= MAX_ULTIMAS)) e0.push(`${donde}: «en las últimas N velas», de 1 a ${MAX_ULTIMAS}.`)
  if (k !== 'filas') {
    if (c.cuando !== undefined && !['pasa', 'esta'].includes(c.cuando)) e0.push(`${donde}: «pasa a cumplirse» o «se cumple».`)
    if (c.no !== undefined && c.no !== true) e0.push(`${donde}: «no se cumple» es sí o nada.`)
  }
  return [...e0, ...validaCondClase(c, k, donde, dentro)]
}
function validaCondClase(c, k, donde, dentro) {
  if (k === 'lista') {
    if (dentro) return [`${donde}: una lista no puede ir dentro de otra.`]
    if (Array.isArray(c.conds) && !c.conds.length) return [`${donde}: falta elegir la condición (en «+ Añadir condición ▾»).`]   // §337: una regla recién añadida
    if (!Array.isArray(c.conds) || c.conds.length > MAX_CONDS) return [`${donde}: de 1 a ${MAX_CONDS} condiciones.`]
    const e = []
    c.conds.forEach((x, j) => {
      const d = `${donde}, condición ${j + 1}`
      e.push(...validaCond(x, d, true))
      if (j > 0 && !['Y', 'O'].includes(x?.union)) e.push(`${d}: tiene que decir «Y» u «O».`)
    })
    return e
  }
  if (k === 'conPasos') {
    const e = validaConPasos(c.conPasos).map(x => `${donde}: ${x}`)
    const usa = (q) => ['mientras', 'paso1', 'paso2', 'anula'].flatMap(p => c.conPasos?.[p]?.filas || []).some(q)
    if (usa(f => f?.desde === 'compra')) e.push(`${donde}: «tu última compra» solo existe en el Replay; en un plan, elige otro punto de referencia.`)
    if (usa(f => f?.quien === 'valor')) e.push(`${donde}: en un plan, cada condición dice su símbolo (SPY, TQQQ…).`)
    return e
  }
  if (k === 'peso') {
    const q = c.peso || {}, e = []
    if (!esSimbolo(q.simbolo)) e.push(`${donde}: falta el símbolo cuyo peso se mira.`)
    if (!['mas', 'menos'].includes(q.op)) e.push(`${donde}: el peso, más o menos de un %.`)
    if (!(Number.isFinite(q.pct) && q.pct > 0 && q.pct < 100)) e.push(`${donde}: el peso, entre 0 y 100 %.`)
    return e
  }
  if (k === 'caidaPlan') return Number.isFinite(c.caidaPlan) && c.caidaPlan > 0 && c.caidaPlan < 100 ? [] : [`${donde}: la caída del plan, entre 0 y 100 %.`]
  if (k === 'filas') {
    const e = Array.isArray(c.filas) && c.filas.length ? validaFilas(c.filas, donde) : [`${donde}: falta elegir la condición (elígela en el catálogo).`]
    if (c.cuando !== undefined && !['pasa', 'esta'].includes(c.cuando)) e.push(`${donde}: «pasa a cumplirse» o «se cumple».`)
    if (c.no !== undefined && c.no !== true) e.push(`${donde}: «deja de cumplirse» es sí o nada.`)
    return e
  }
  if (k === 'caida') {
    const q = c.caida || {}, e = []
    if (!esValor(q.quien)) e.push(`${donde}: falta el símbolo cuya caída se mide.`)
    if (!['maxHist', 'maxN'].includes(q.desde)) e.push(`${donde}: la caída, desde su máximo histórico o desde el de las últimas N velas.`)
    else if (q.desde === 'maxN' && !(Number.isInteger(q.n) && q.n >= 2 && q.n <= 5000)) e.push(`${donde}: N velas, de 2 a 5000.`)
    if (!(Number.isFinite(q.pct) && q.pct > 0 && q.pct < 100)) e.push(`${donde}: la caída, entre 0 y 100 %.`)
    if (q.modo !== undefined && !['esta', 'ha'].includes(q.modo)) e.push(`${donde}: la caída, «está ahora» o «ha caído en esta caída».`)   // §320
    return e
  }
  if (k === 'calendario') return CALENDARIO_NORMA.includes(c.calendario) ? [] : [`${donde}: cada día, semana, mes, trimestre o año.`]
  if (k === 'separa') return Number.isFinite(c.separa) && c.separa >= 1 && c.separa <= 49 ? [] : [`${donde}: los puntos que se puede separar un peso, de 1 a 49.`]
  const s = c.senal || {}, e = []
  if (!esValor(s.activo)) e.push(`${donde}: falta el valor en el que se mira la señal.`)
  if (!s.estrategia?.definition) e.push(`${donde}: falta elegir la estrategia (una de tarjetas).`)
  return e
}
function validaPesos(ps, donde) {
  if (!Array.isArray(ps) || !ps.length || ps.length > MAX_SIMBOLOS_PESOS) return [`${donde}: de 1 a ${MAX_SIMBOLOS_PESOS} símbolos.`]
  const e = [], vistos = new Set()
  for (const p of ps) {
    if (!esSimbolo(p?.simbolo)) e.push(`${donde}: «${p?.simbolo ?? ''}» no es un símbolo válido.`)
    else if (vistos.has(p.simbolo)) e.push(`${donde}: ${p.simbolo} sale dos veces.`)
    vistos.add(p?.simbolo)
    if (!(Number.isFinite(p?.peso) && p.peso >= 0 && p.peso <= 1)) e.push(`${donde}: cada peso, de 0 a 100 %.`)
  }
  const suma = ps.reduce((t, p) => t + (Number(p?.peso) || 0), 0)
  if (Math.abs(suma - 1) > 1e-9) e.push(`${donde}: los pesos tienen que sumar 100 % (ahora suman ${Math.round(suma * 1000) / 10} %).`)
  return e
}
// §491: «Ajustar según la volatilidad».
export const MAX_VECES_APALANCADO = 5
export function validaVolatilidad(h, d) {
  const e = [], ns = h.normales
  if (!(Number.isFinite(h.pct) && h.pct > 0 && h.pct <= 1)) e.push(`${d}: qué % de la cartera se ajusta, mayor que 0 y como mucho 100.`)
  if (!(Number.isFinite(h.objetivo) && h.objetivo > 0 && h.objetivo <= 200)) e.push(`${d}: falta la volatilidad objetivo (mayor que 0 %).`)
  if (!esValor(h.mira)) e.push(`${d}: falta el símbolo cuya volatilidad se mide.`)
  if (!(Number.isInteger(h.velas) && h.velas >= 2 && h.velas <= 500)) e.push(`${d}: la volatilidad se mide con 2 a 500 velas.`)
  if (!Array.isArray(ns) || !ns.length || ns.length > MAX_SIMBOLOS_PESOS) e.push(`${d}: de 1 a ${MAX_SIMBOLOS_PESOS} activos normales.`)
  else {
    if (ns.some(p => !esValor(p?.simbolo))) e.push(`${d}: falta elegir un activo normal (una estrategia o la liquidez no valen aquí).`)
    if (new Set(ns.map(p => p?.simbolo)).size !== ns.length) e.push(`${d}: hay un activo normal repetido.`)
    if (ns.some(p => !(Number.isFinite(p?.peso) && p.peso >= 0 && p.peso <= 1)) || Math.abs(ns.reduce((t, p) => t + (Number(p?.peso) || 0), 0) - 1) > 1e-9) e.push(`${d}: los activos normales tienen que sumar 100 %.`)
  }
  const usados = (Array.isArray(ns) ? ns : []).map(p => p?.simbolo), a = h.apalancado
  if (a != null) {
    if (!esValor(a.simbolo)) e.push(`${d}: falta el activo apalancado.`)
    else if (usados.includes(a.simbolo)) e.push(`${d}: ${a.simbolo} no puede ser a la vez normal y apalancado.`)
    if (!(Number.isFinite(a.veces) && a.veces > 1 && a.veces <= MAX_VECES_APALANCADO)) e.push(`${d}: el apalancado multiplica por más de 1 y como mucho por ${MAX_VECES_APALANCADO}.`)
  }
  const techo = a != null ? a.veces : 1
  if (!(Number.isFinite(h.tope) && h.tope > 0)) e.push(`${d}: falta el tope del multiplicador.`)
  else if (Number.isFinite(techo) && h.tope > techo + 1e-9) e.push(a != null ? `${d}: el tope no puede pasar de ×${techo}, lo que multiplica el apalancado.` : `${d}: sin un activo apalancado, el tope es ×1 como mucho.`)
  if (!esMercado(h.sobra)) e.push(`${d}: falta a dónde va lo que sobra.`)
  else if (usados.includes(h.sobra) || (a != null && a.simbolo === h.sobra)) e.push(`${d}: lo que sobra tiene que ir a otro sitio (${h.sobra} es de los que se ajustan).`)
  if (h.margen !== undefined && !(Number.isFinite(h.margen) && h.margen >= 0)) e.push(`${d}: el margen, 0 o más.`)
  if (h.alAnio !== undefined && h.alAnio !== true) e.push(`${d}: «y siempre al empezar el año» es sí o nada.`)
  return e
}
// Los pesos que tocan con esa volatilidad (%): { w: { símbolo: fracción }, mult }, o null sin dato. partida: { símbolo: fracción }.
export function pesosVolatilidad(h, vol, partida) {
  if (!(vol > 0)) return null
  const mult = Math.min(h.tope, h.objetivo / vol), a = h.apalancado && mult > 1 ? (mult - 1) / (h.apalancado.veces - 1) : 0
  const w = {}, pon = (s, x) => { if (x > 1e-12) w[s] = (w[s] || 0) + x }
  const enNormales = h.pct * (a > 0 ? 1 - a : Math.min(1, mult))
  for (const p of h.normales) pon(p.simbolo, enNormales * p.peso)
  if (a > 0) pon(h.apalancado.simbolo, h.pct * a)
  pon(h.sobra, h.pct * Math.max(0, 1 - mult))
  const suyos = new Set([...h.normales.map(p => p.simbolo), h.apalancado?.simbolo])
  const otros = Object.entries(partida || {}).filter(([s, x]) => x > 0 && !suyos.has(s)), T = otros.reduce((t, [, x]) => t + x, 0)
  if (T > 0) for (const [s, x] of otros) pon(s, (1 - h.pct) * x / T)
  else pon('LIQUIDEZ', 1 - h.pct)
  return { w, mult }
}
// El multiplicador que lleva AHORA (con lo que vale cada cosa): lo que se comporta la parte que se ajusta ÷ su dinero.
export function multiplicadorAhora(h, valores) {
  const T = Object.values(valores).reduce((t, x) => t + x, 0), v = (s) => valores[s] || 0
  return T > 0 ? (h.normales.reduce((t, p) => t + v(p.simbolo), 0) + (h.apalancado ? h.apalancado.veces * v(h.apalancado.simbolo) : 0)) / (h.pct * T) : 0
}
export function validaNormas(x) {
  const ns = x?.normas
  if (ns === undefined) return []
  if (!Array.isArray(ns) || ns.length > MAX_NORMAS) return [`Las reglas: como mucho ${MAX_NORMAS}.`]
  if (x.reglas !== undefined || x.escalones != null) return ['Una parte con las reglas nuevas no puede llevar también las reglas o los escalones de antes.']
  const e = []
  ns.forEach((r, k) => {
    const d = `Regla ${k + 1}`
    if (r?.grupo !== undefined && !(typeof r.grupo === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(r.grupo))) e.push(`${d}: el nombre del grupo, corto y sin espacios.`)
    if (r?.hondo !== undefined && !['directo', 'uno'].includes(r.hondo)) e.push(`${d}: con uno más hondo, directo o un escalón cada vez.`)
    e.push(...validaCond(r?.arma, `${d} · 1 (cuándo da la señal)`))
    if (!VECES_NORMA.includes(r?.arma?.veces)) e.push(`${d} · 1: cada vez, una vez por caída o solo una vez.`)
    if (r?.soloLibre !== undefined && r.soloLibre !== true) e.push(`${d}: «solo si no hay otra regla en curso» es sí o nada.`)   // §320
    if (r?.espera != null) {
      e.push(...validaCond(r.espera, `${d} · 2 (espera a)`))
      if (['calendario', 'separa'].includes(claseCond(r.espera))) e.push(`${d} · 2: espera a una condición o a la señal de una estrategia.`)
    }
    const h = r?.hace || {}, dh = `${d} · 2 (qué hace)`
    if (!h.tipo) e.push(`${dh}: falta elegir qué hace (en «Elige qué hace ▾»).`)   // §338: una regla recién añadida
    else if (!HACE_NORMA.includes(h.tipo)) e.push(`${dh}: pasar a unos pesos, volver a los de partida, reequilibrar, mover, vender o dar a una estrategia.`)
    else if (h.tipo === 'pesos') e.push(...validaPesos(h.pesos, `${dh} (pesos)`))
    else if (h.tipo === 'mover') {
      if (!esSimbolo(h.de)) e.push(`${dh}: falta de dónde sale el dinero.`)
      if (!esSimbolo(h.a) || h.a === h.de) e.push(`${dh}: falta a dónde va el dinero (distinto de dónde sale).`)
      if (!(Number.isFinite(h.pct) && h.pct > 0 && h.pct <= 100)) e.push(`${dh}: el % que se mueve, mayor que 0 y como mucho 100.`)
      if (!['parte', 'simbolo'].includes(h.sobre)) e.push(`${dh}: el % es de toda la parte o de lo que hay en ${h.de || 'el símbolo'}.`)
    } else if (h.tipo === 'vender') {
      if (!seVende(h.de)) e.push(`${dh}: falta qué se vende (la liquidez no se vende).`)
      if (h.a !== undefined && (!esSimbolo(h.a) || h.a === h.de)) e.push(`${dh}: a dónde va lo vendido (distinto de lo que se vende).`)
    } else if (h.tipo === 'dar') e.push(...validaDar(h, dh))
    else if (h.tipo === 'escalones') e.push(...validaEscalonesNorma(r, dh))   // §320
    else if (h.tipo === 'volatilidad') e.push(...validaVolatilidad(h, dh))   // §491
    const a = r?.acaba || {}, da = `${d} · 3 (cuándo acaba)`
    if (!ACABA_NORMA.includes(a.tipo)) e.push(`${da}: al momento, se queda, vuelve cuando…, vuelve tras N meses o cuando la estrategia venda.`)
    else {
      if (a.tipo === 'cond') { e.push(...validaCond(a.cond, da)); if (['separa', 'senal'].includes(claseCond(a.cond))) e.push(`${da}: vuelve cuando se cumpla una condición o en una fecha.`) }
      if (a.tipo === 'meses' && !(Number.isInteger(a.meses) && a.meses >= 1 && a.meses <= 120)) e.push(`${da}: de 1 a 120 meses.`)
      if (a.tipo === 'estrVende' && h.tipo === 'escalones') e.push(`${da}: «cuando la estrategia venda» no vale para varios escalones; elige vuelve cuando… o tras N meses.`)
      else if (a.tipo === 'estrVende' && h.tipo !== 'dar') e.push(`${da}: «cuando la estrategia venda» solo va con «dar a una estrategia».`)
      if (['cond', 'meses'].includes(a.tipo) && !['partida', 'antes'].includes(a.a)) e.push(`${da}: vuelve a los pesos de partida o a los de antes.`)
      if (a.minMeses !== undefined && !(Number.isInteger(a.minMeses) && a.minMeses >= 0 && a.minMeses <= 120)) e.push(`${da}: «no antes de», de 0 a 120 meses.`)
      if (a.minVelas !== undefined && !(Number.isInteger(a.minVelas) && a.minVelas >= 0 && a.minVelas <= 2000)) e.push(`${da}: «no antes de», de 0 a 2000 velas.`)
    }
  })
  // §321: por dentro, cada escalón es una regla; el motor apunta en un número de 31 cifras qué reglas están en curso.
  const total = ns.reduce((t, r) => t + (r?.hace?.tipo === 'escalones' && Array.isArray(r.hace.pasos) ? r.hace.pasos.length : 1), 0)
  if (total > 30) e.push(`Entre reglas y escalones, como mucho 30 (ahora ${total}).`)
  // En un grupo, la pieza 4 es la de la primera: «cuando la estrategia venda» no se comparte.
  const grupos = new Map()
  ns.forEach((r, k) => { if (r?.grupo) { if (!grupos.has(r.grupo)) grupos.set(r.grupo, []); grupos.get(r.grupo).push(k) } })
  for (const [g, ks] of grupos) {
    if (ks.some((k, j) => j > 0 && k !== ks[j - 1] + 1)) e.push(`Los escalones del grupo «${g}» tienen que ir seguidos.`)
    if (ks.length > 1 && ns[ks[0]]?.acaba?.tipo === 'estrVende') e.push(`Escalones «${g}»: «cuando la estrategia venda» no vale para varios escalones; elige vuelve cuando… o tras N meses.`)
  }
  return e
}

// ── §320: «SEGÚN LO QUE HAYA CAÍDO» ──
// La primera condición de caída de una condición (ella misma, o la primera de su lista), o null.
export function primeraCaida(c) {
  if (!c || typeof c !== 'object') return null
  if (c.caida) return c.caida
  return Array.isArray(c.conds) ? (c.conds.find(x => x?.caida)?.caida || null) : null
}
// La condición con el pct de su primera caída cambiado.
function conPctCaida(c, pct) {
  if (c.caida) return { ...c, caida: { ...c.caida, pct } }
  let hecho = false
  return { ...c, conds: c.conds.map(x => { if (hecho || !x?.caida) return x; hecho = true; return { ...x, caida: { ...x.caida, pct } } }) }
}
function validaEscalonesNorma(r, dh) {
  const ps = r?.hace?.pasos, e = []
  if (!primeraCaida(r?.arma)) e.push(`${dh}: «según lo que haya caído» necesita una condición de caída en «cuándo da la señal».`)
  if (r?.grupo !== undefined) e.push(`${dh}: «según lo que haya caído» ya hace su propio grupo.`)
  if (!Array.isArray(ps) || ps.length < 1 || ps.length > MAX_PASOS_ESCALONES) return [...e, `${dh}: de 1 a ${MAX_PASOS_ESCALONES} escalones.`]
  ps.forEach((p, j) => {
    const d = `${dh}, escalón ${j + 1}`
    if (!(Number.isFinite(p?.pct) && p.pct > 0 && p.pct < 100)) e.push(`${d}: la caída, entre 0 y 100 %.`)
    else if (j > 0 && Number.isFinite(ps[j - 1]?.pct) && !(p.pct > ps[j - 1].pct)) e.push(`${d}: cada escalón, más hondo que el anterior.`)
    const h = p?.hace || {}
    if (!['pesos', 'partida', 'mover', 'vender', 'dar'].includes(h.tipo)) e.push(`${d}: pasar a unos pesos, volver a los de partida, mover, vender o dar a una estrategia.`)
    else if (h.tipo === 'pesos') e.push(...validaPesos(h.pesos, `${d} (pesos)`))
    else if (h.tipo === 'mover') {
      if (!esSimbolo(h.de)) e.push(`${d}: falta de dónde sale el dinero.`)
      if (!esSimbolo(h.a) || h.a === h.de) e.push(`${d}: falta a dónde va el dinero (distinto de dónde sale).`)
      if (!(Number.isFinite(h.pct) && h.pct > 0 && h.pct <= 100)) e.push(`${d}: el % que se mueve, mayor que 0 y como mucho 100.`)
      if (!['parte', 'simbolo'].includes(h.sobre)) e.push(`${d}: el % es de toda la parte o de lo que hay en ${h.de || 'el símbolo'}.`)
    } else if (h.tipo === 'vender') {
      if (!seVende(h.de)) e.push(`${d}: falta qué se vende (la liquidez no se vende).`)
      if (h.a !== undefined && (!esSimbolo(h.a) || h.a === h.de)) e.push(`${d}: a dónde va lo vendido (distinto de lo que se vende).`)
    } else if (h.tipo === 'dar') e.push(...validaDar(h, d))
  })
  return e
}
// Las reglas tal como las usa el motor: cada «según lo que haya caído» pasa a ser un grupo de reglas (una por escalón, con el pct de su
// escalón en la primera caída; directo al más hondo; la pieza 4 es la de la regla). origen[k] = { norma (1, 2…), escalon? } de la k-ésima.
export function expandeNormas(ns) {
  const normas = [], origen = []
  ;(ns || []).forEach((r, k) => {
    if (r?.hace?.tipo !== 'escalones') { normas.push(r); origen.push({ norma: k + 1 }); return }
    const { pasos } = r.hace
    pasos.forEach((p, j) => {
      normas.push({ ...r, grupo: 'esc' + (k + 1), hondo: r.hondo || 'directo', arma: conPctCaida(r.arma, p.pct), hace: p.hace, acaba: j === 0 ? r.acaba : { tipo: 'queda' } })
      origen.push({ norma: k + 1, escalon: j + 1 })
    })
  })
  return { normas, origen }
}
// Las condiciones sueltas de una condición (ella, o las de su lista) y los símbolos cuyas velas hacen falta.
export const condsDe = (c) => !c || typeof c !== 'object' ? [] : Array.isArray(c.conds) ? c.conds.filter(x => x && typeof x === 'object') : [c]
export const quienesDeCond = (c) => condsDe(c).flatMap(x => Array.isArray(x.filas) ? x.filas.map(f => f?.quien) : x.caida ? [x.caida.quien] : x.conPasos ? simbolosConPasos(x.conPasos) : [])

// ── LO DE ANTES → REGLAS ÚNICAS ── (lo usará la pantalla al abrir un plan guardado; ver la cabecera para lo que cambia de comportamiento)
const pesosLista = (ps) => (ps || []).map(p => ({ simbolo: p.simbolo, peso: p.peso }))
export function normasDesdeViejo(x) {
  if (Array.isArray(x?.normas)) return x.normas
  const out = [], v = x?.volver || { cada: 'nunca' }, E = x?.escalones
  // 1. «Volver a los pesos» (salvo «solo después de un escalón», que pasa a ser la pieza 4 de los escalones).
  const volverSolo = v.soloTrasEscalon && E
  if (!volverSolo) {
    if (v.cada === 'mes' || v.cada === 'trimestre' || v.cada === 'anio') out.push({ arma: { calendario: v.cada, veces: 'cada' }, espera: null, hace: { tipo: E ? 'partida' : 'ahora' }, acaba: { tipo: 'momento' } })
    else if (v.cada === 'banda') out.push({ arma: { separa: v.puntos, veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } })
    else if (v.cada === 'condicion') out.push({ arma: { filas: v.filas, veces: 'cada' }, espera: null, hace: { tipo: 'partida' }, acaba: { tipo: 'momento' } })
  }
  // 2. Las reglas «si… entonces…».
  for (const r of x?.reglas || []) {
    const a = r.accion || {}
    const hace = a.tipo === 'pesos' ? { tipo: 'pesos', pesos: pesosLista(a.pesos) }
      : a.tipo === 'moverBloque' ? { tipo: 'mover', pct: a.pct, de: a.de, a: a.a, sobre: 'parte' }
      : a.tipo === 'moverActivo' ? { tipo: 'mover', pct: a.pct, de: a.de, a: a.a, sobre: 'simbolo' }
      : { tipo: 'vender', de: a.de, a: 'LIQUIDEZ' }
    const m = r.mantenerMeses || 0, dt = r.despues?.tipo
    const acaba = dt === 'quedarse' ? { tipo: 'queda' }
      : dt === 'cuando' ? { tipo: 'cond', cond: { filas: r.despues.filas, cuando: 'esta' }, a: 'partida', ...(m ? { minMeses: m } : {}) }
      : m ? { tipo: 'meses', meses: m, a: 'partida' } : { tipo: 'cond', cond: { filas: r.filas, cuando: 'esta' }, a: 'partida', ...(m ? { minMeses: m } : {}) }
    // «después: volver a los de partida» sin mantener: vuelve en cuanto deja de cumplirse (lo de antes volvía al día siguiente).
    if (dt === 'partida' && !m) acaba.cond = { filas: r.filas, cuando: 'esta', no: true }
    out.push({ arma: { filas: r.filas, veces: { porCaida: 'porCaida', siempre: 'cada', unaVez: 'una' }[r.repetir] || 'cada' }, espera: null, hace, acaba })
  }
  // 3. Los escalones: un grupo; su pieza 4 es «volver a los pesos» si era «solo después de un escalón»; si no, se quedan (volver los acaba).
  if (E) {
    const acaba = volverSolo
      ? (v.cada === 'condicion' ? { tipo: 'cond', cond: { filas: v.filas, cuando: 'pasa' }, a: 'partida' } : { tipo: 'cond', cond: { calendario: v.cada }, a: 'partida' })
      : { tipo: 'queda' }
    E.pasos.forEach((p, k) => out.push({
      grupo: 'escalones', hondo: E.hondo,
      arma: { caida: { quien: E.mide.quien, desde: E.mide.desde, ...(E.mide.desde === 'maxN' ? { n: E.mide.n } : {}), pct: p.pct }, veces: E.veces === 'cada' ? 'cada' : 'una' },
      espera: E.confirma ? { filas: E.confirma.filas, cuando: E.confirma.cuando } : null,
      hace: p.dar ? { tipo: 'dar', ...p.dar } : { tipo: 'pesos', pesos: pesosLista(p.pesos) },
      acaba: k === 0 ? acaba : { tipo: 'queda' },
    }))
  }
  return out
}
// La parte con las reglas únicas, sin lo de antes.
export function piezaConNormas(x) {
  const { volver: _v, reglas: _r, escalones: _e, ...resto } = x || {}
  return { ...resto, normas: normasDesdeViejo(x) }
}
export { MAX_FILAS_REGLA }
