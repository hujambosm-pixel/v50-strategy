// lib/builder/normasPesos.js — lo que pinta la sección «3 · Reglas» de una parte Buy&Hold del plan (las REGLAS ÚNICAS, docs/builder.md
// §317–§318; boceto bocetos/reglas-unicas.html, forma A): la frase de cada regla, «Así se lee», «+ Añadir escalón», subir, duplicar,
// borrar y los ejemplos de «Cargar un ejemplo». Puro: no toca la red ni React.
//
// §321 (04/12, reglas en 3 piezas; boceto bocetos/reglas-tres-piezas.html): cada regla en pantalla es 1 · CUÁNDO DA LA SEÑAL (una lista
// de condiciones con «y además / o bien»: arma = { conds, veces, cuando?, …}), 2 · QUÉ HACE (con «Según lo que haya caído» = la tabla de
// escalones) y 3 · CUÁNDO ACABA. Fuera «Y luego espera a» y los escalones como reglas enlazadas: al abrir, lo guardado se convierte
// (enTresPiezas; «espera a» pasa a ser una condición más de la lista con «y además»; un grupo de escalones, una regla con su tabla).
//
// Las reglas se guardan en la parte de pantalla (b.normas) TAL CUAL las entiende el motor (lib/planes/normas.js: pesos en FRACCIONES,
// «mover» en %, «dar» en fracción). Los pesos de partida de la parte siguen en % (§197).
import { normasDesdeViejo, piezaConNormas, claseCond, primeraCaida, MAX_NORMAS, MAX_CONDS, MAX_PASOS_ESCALONES } from '../planes/normas'
import { conPasosNueva, fraseConPasos } from '../replay/conPasosPantalla'
import { fraseFilasRegla, textoPesos, nombreSimbolo, EJEMPLOS_PESOS } from './reglasPesos'
import { filaNueva, envuelve } from './tarjetas'
import { fotoDe } from '../fotoEstrategia'
import { entraDentroDelDia } from './entraSale'
export { MAX_NORMAS, MAX_CONDS, MAX_PASOS_ESCALONES }

const num = (x) => { const n = Math.round(Number(x) * 100) / 100; return Number.isFinite(n) ? String(n).replace('.', ',') : '…' }
const redondea = (x) => Math.round(x * 1e6) / 1e6
const mayus = (s) => typeof s === 'string' ? (s.trim().startsWith('@') ? s.trim() : s.trim().toUpperCase()) : s   // §331: '@' + id (una estrategia de la cartera), tal cual
const copia = (x) => JSON.parse(JSON.stringify(x))

// ── Al motor: los símbolos en mayúsculas, sin espacios (idempotente: lo ya limpio no cambia) ──
const filasMotor = (fs) => (fs || []).map(f => ({ ...f, quien: mayus(f.quien) }))
function condMotor(c) {
  const k = claseCond(c)
  if (k === 'lista') return { ...c, conds: (c.conds || []).map(condMotor) }   // §321
  if (k === 'peso') return { ...c, peso: { ...c.peso, simbolo: mayus(c.peso.simbolo) } }
  if (k === 'filas') return { ...c, filas: filasMotor(c.filas) }
  if (k === 'caida') return { ...c, caida: { ...c.caida, quien: mayus(c.caida.quien) } }
  if (k === 'senal') return { ...c, senal: { ...c.senal, activo: mayus(c.senal.activo) } }
  return c
}
function haceMotor(h) {
  if (!h) return h
  if (h.tipo === 'pesos') return { ...h, pesos: (h.pesos || []).map(p => ({ ...p, simbolo: mayus(p.simbolo) })) }
  if (h.tipo === 'mover') return { ...h, de: mayus(h.de), a: mayus(h.a) }
  if (h.tipo === 'vender') return { ...h, de: mayus(h.de), ...(h.a !== undefined ? { a: mayus(h.a) } : {}) }
  if (h.tipo === 'dar') return { ...h, de: mayus(h.de), activo: mayus(h.activo) }
  if (h.tipo === 'volatilidad') return { ...h, mira: mayus(h.mira), normales: (h.normales || []).map(p => ({ ...p, simbolo: mayus(p.simbolo) })), apalancado: h.apalancado ? { ...h.apalancado, simbolo: mayus(h.apalancado.simbolo) } : null, sobra: mayus(h.sobra) }   // §491
  if (h.tipo === 'escalones') return { ...h, pasos: (h.pasos || []).map(p => ({ ...p, hace: haceMotor(p.hace) })) }   // §321
  return h
}
export const normasMotor = (ns) => (ns || []).map(r => ({ ...r, arma: r.arma ? condMotor(r.arma) : r.arma, ...(r.espera ? { espera: condMotor(r.espera) } : {}),
  hace: haceMotor(r.hace), acaba: r.acaba?.cond ? { ...r.acaba, cond: condMotor(r.acaba.cond) } : r.acaba }))
// §321 · DE 4 PIEZAS A 3. Una condición suelta de la pieza 1 pasa a ser la lista de una (sin «veces» ni «cuando», que son de la regla);
// «espera a» entra en la lista con «y además» (y entonces una caída de la pieza 1 pasa a «ha caído», que se recuerda hasta un máximo
// nuevo, como recordaba lo armado); «un peso se separa» suelto se arma cualquier día que se cumple (como antes). Un grupo de escalones
// cuya pieza 1 es una caída pasa a UNA regla «según lo que haya caído» (la pieza 1 y 4 de la primera; cada escalón, su % y su «qué
// hace»); si no lo es, quedan reglas sueltas. Lo que ya está en 3 piezas no cambia.
const sinVeces = (c) => { const { veces: _v, cuando: _c, ...x } = c || {}; return x }
const enTres = (r) => {
  if (!r?.arma || Array.isArray(r.arma.conds)) { if (r?.espera === undefined) return r; const { espera: _e, ...x } = r; return x }
  const a = sinVeces(r.arma), k = claseCond(a), conEspera = !!r.espera
  const item = conEspera && k === 'caida' ? { ...a, caida: { ...a.caida, modo: 'ha' } } : a
  const conds = [item, ...(conEspera ? [{ ...r.espera, union: 'Y' }] : [])]
  const { espera: _e, ...x } = r
  return { ...x, arma: { conds, veces: r.arma.veces, ...(k === 'separa' && !conEspera ? { cuando: 'esta' } : {}) } }
}
export function enTresPiezas(ns) {
  const xs = ns || [], out = []
  for (let k = 0; k < xs.length; k++) {
    const r = xs[k]
    if (!r?.grupo) { out.push(enTres(r)); continue }
    let z = k
    while (z + 1 < xs.length && xs[z + 1]?.grupo === r.grupo) z++
    const g = xs.slice(k, z + 1)
    k = z
    if (!g.every(x => claseCond(x.arma) === 'caida')) { for (const x of g) { const { grupo: _g, hondo: _h, ...y } = x; out.push(enTres(y)) } continue }
    const { grupo: _g, hondo: _h, ...r0 } = enTres(g[0])
    out.push({ ...r0, hace: { tipo: 'escalones', pasos: g.map(x => ({ pct: x.arma.caida.pct, hace: x.hace })) } })
  }
  return out
}
// Las reglas de una parte guardada: las suyas o, si es de antes (volver, reglas, escalones), convertidas; siempre en 3 piezas.
export const normasDePieza = (p) => normasMotor(enTresPiezas(normasDesdeViejo(p)))
// Un plan guardado con sus partes Buy&Hold ya en reglas únicas (para saber si la pantalla tiene cambios: al abrir, lo de antes se
// convierte y eso no cuenta como cambio).
export const planConNormas = (plan) => !plan?.piezas ? plan : ({ ...plan, piezas: plan.piezas.map(p => p.tipo !== 'pesos' ? p : { ...piezaConNormas(p), normas: normasDePieza(p) }) })

// ── Las piezas por defecto ──
const partida = (b) => (b?.pesos || []).filter(p => p?.simbolo).map(p => ({ simbolo: mayus(p.simbolo), peso: redondea((Number(p.peso) || 0) / 100) }))
const sims = (b) => partida(b).map(p => p.simbolo).filter(s => s !== 'LIQUIDEZ' && !s.startsWith('@'))   // §335: una estrategia de la cartera («@id») no tiene velas
const filaCat = (clave, quien, p = {}, { velas = 'diarias', union, env } = {}) => {
  const f = filaNueva(clave)
  return { quien, si: envuelve({ ...f, cond: { ...f.cond, p: { ...f.cond.p, ...p } }, ...(env !== undefined ? { env } : {}) }), velas, ...(union ? { union } : {}) }
}
// Una condición nueva de cada clase (pieza: 'arma' | 'espera' | 'acaba').
export function condNueva(clase, b, estrategias = [], pieza = 'arma') {
  const s = sims(b)[0] || 'SPY'
  if (clase === 'filas') return { filas: [], ...(pieza !== 'arma' ? { cuando: pieza === 'espera' ? 'pasa' : 'esta' } : {}) }
  if (clase === 'caida') return { caida: { quien: s, desde: 'maxHist', pct: 10, ...(pieza === 'lista' ? { modo: 'ha' } : {}) } }   // §321: en la lista, «ha caído»
  if (clase === 'peso') return { peso: { simbolo: sims(b)[1] || s, op: 'mas', pct: 30 } }
  if (clase === 'caidaPlan') return { caidaPlan: 20 }
  if (clase === 'conPasos') return { conPasos: conPasosNueva(s) }
  if (clase === 'calendario') return { calendario: 'anio' }
  if (clase === 'separa') return { separa: 5 }
  return { senal: { estrategia: estrategias[0] ? fotoDe(estrategias[0]) : null, activo: s } }
}
// Qué clases de condición vale en cada pieza (el motor no admite las demás ahí).
export const CLASES_COND = Object.freeze({
  lista: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['peso', 'El peso de un símbolo en la parte'], ['caidaPlan', 'El plan cae un % desde su máximo'],   // §321
    ['calendario', 'Cada día, semana, mes, trimestre o año'], ['separa', 'Un peso se separa del que le toca'], ['senal', 'Sale la señal de una estrategia'], ['conPasos', 'Una condición con pasos']],
  arma: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['calendario', 'Cada día, semana, mes, trimestre o año'], ['separa', 'Un peso se separa del que le toca'], ['senal', 'Sale la señal de una estrategia']],
  espera: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['senal', 'Sale la señal de una estrategia']],
  acaba: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['calendario', 'Cada día, semana, mes, trimestre o año']],
})
export const VECES_TEXTO = Object.freeze([['cada', 'Cada vez que pase'], ['porCaida', 'Una vez por caída'], ['una', 'Solo una vez']])
// §322 (05/12, Sergi): «Una vez por caída» solo se ofrece si la señal lleva una condición «Cae un % desde su máximo» (con una condición
// del catálogo no volvería a valer hasta un máximo nuevo de su símbolo: con TQQQ, años). vecesDe(r): las opciones de esa regla (la que
// tenga, aunque ya no valga, sigue en la lista para no cambiarla sin decirlo); ajustaVeces(r): al cambiar la regla, si ya no hay caída,
// «Una vez por caída» pasa a «Cada vez que pase».
export const hayCaida = (r) => !!primeraCaida(r?.arma)
export const vecesDe = (r) => VECES_TEXTO.filter(([v]) => v !== 'porCaida' || hayCaida(r) || r?.arma?.veces === 'porCaida')
export const ajustaVeces = (r) => r?.arma?.veces === 'porCaida' && !hayCaida(r) ? { ...r, arma: { ...r.arma, veces: 'cada' } } : r
export const HACE_TEXTO = Object.freeze([['pesos', 'Pasar a estos pesos'], ['partida', 'Volver a los pesos de partida'], ['ahora', 'Reequilibrar a los pesos que tocan'], ['mover', 'Mover un %'], ['vender', 'Vender un símbolo'], ['dar', 'Dar un % a una estrategia'], ['volatilidad', 'Ajustar según la volatilidad'], ['escalones', 'Según lo que haya caído (escalones)']])
export const HACE_ESCALON = Object.freeze(HACE_TEXTO.filter(([v]) => !['ahora', 'volatilidad', 'escalones'].includes(v)))   // §321: lo que puede hacer cada escalón
export const MODO_CAIDA = Object.freeze([['ha', 'ha caído (en esta caída)'], ['esta', 'está ahora']])
export const OP_PESO = Object.freeze([['mas', 'pesa más del'], ['menos', 'pesa menos del']])
export const ARMA_CUANDO = Object.freeze([['pasa', 'el día en que pasa a cumplirse'], ['esta', 'cualquier día que se cumpla']])
export const ACABA_TEXTO = Object.freeze([['momento', 'Al momento (es un ajuste)'], ['queda', 'Se queda así'], ['cond', 'Vuelve cuando se cumpla…'], ['meses', 'Vuelve tras N meses'], ['estrVende', 'Vuelve cuando la estrategia venda']])
export const CALENDARIO_TEXTO = Object.freeze([['dia', 'cada día'], ['semana', 'una semana nueva'], ['mes', 'un mes nuevo'], ['trimestre', 'un trimestre nuevo'], ['anio', 'un año nuevo']])
export const textoCalendario = (v) => v === 'dia' ? 'cada día' : `empieza ${CALENDARIO_TEXTO.find(([x]) => x === v)?.[1] || 'un periodo nuevo'}`   // §491
export const DESDE_TEXTO = Object.freeze([['maxHist', 'su máximo histórico'], ['maxN', 'el máximo de las últimas N velas']])
export const CUANDO_TEXTO = Object.freeze([['pasa', 'el día en que pasa a cumplirse'], ['esta', 'cualquier día que se cumpla']])
export const HONDO_TEXTO = Object.freeze([['directo', 'Directo al más hondo'], ['uno', 'Un escalón cada vez']])

// Qué hace por defecto al cambiar de tipo.
export function haceNuevo(tipo, b, estrategias = []) {
  const s = sims(b), de = s[0] || 'SPY', a = s[1] || 'LIQUIDEZ'
  if (tipo === 'escalones') return { tipo, pasos: [{ pct: 10, hace: haceNuevo('pesos', b, estrategias) }] }   // §321
  if (tipo === 'pesos') return { tipo, pesos: partida(b) }
  if (tipo === 'mover') return { tipo, pct: 20, de, a, sobre: 'parte' }
  if (tipo === 'vender') return { tipo, de }
  if (tipo === 'dar') return { tipo, pct: 0.1, de, activo: '', estrategia: estrategias[0] ? fotoDe(estrategias[0]) : null }
  // §491: con los activos de la cartera y sin números puestos por la app: el objetivo lo escribe él; sin apalancado, el tope es ×1.
  if (tipo === 'volatilidad') { const p = partida(b).find(x => x.simbolo === s[0]); return { tipo, pct: p?.peso > 0 ? p.peso : 1, objetivo: '', mira: s[0] || '', velas: 20, normales: [{ simbolo: s[0] || '', peso: 1 }], apalancado: null, tope: 1, sobra: 'LIQUIDEZ' } }
  return { tipo }
}
export function acabaNuevo(tipo, r, b) {
  const a = r?.acaba?.a || 'partida'
  if (tipo === 'cond') return { tipo, cond: r?.acaba?.cond || { filas: [filaCat('enMaximoHistorico', sims(b)[0] || 'SPY', { margen: 0 })], cuando: 'esta' }, a }
  if (tipo === 'meses') return { tipo, meses: r?.acaba?.meses || 12, a }
  return { tipo }
}
// «+ Añadir regla»: el primer símbolo cae un 10 % desde su máximo histórico (una vez por caída) → pasa a unos pesos (de entrada, los de
// partida: se cambian) → vuelve a los de partida cuando ese símbolo está en su máximo histórico.
// §321: en 3 piezas: la pieza 1 es una lista con esa caída («ha caído»). §322: «Cada vez que pase» por defecto (Sergi, 05/12).
// §337 (Sergi, 06/12: «sale eso sin haber podido decidir yo el tipo de regla o condición»): la regla nueva nace SIN condición (la elige
// él en «+ Añadir condición ▾»; hasta entonces lo dice en rojo), pasa a unos pesos (los de partida, para cambiarlos) y «Se queda así».
// §338 (Sergi, «haz la A»): «+ Añadir regla ▾» pregunta primero qué la pone en marcha (clase, de CLASES_COND.lista) y nace con esa
// condición («Una condición del catálogo» nace vacía y abre el catálogo); «Qué hace» empieza EN BLANCO (lo elige él) y «Se queda así».
export const normaNueva = (b, clase = null, estrategias = []) => ({ arma: { conds: clase && clase !== 'filas' ? [condNueva(clase, b, estrategias, 'lista')] : [], veces: 'cada' },
  hace: {}, acaba: { tipo: 'queda' } })
// §321 · «Según lo que haya caído»: la pieza 1 manda el % del escalón 1 (su primera caída); si no hay caída en la lista, se pone una
// al principio. «+ Añadir escalón» copia el último con un 10 % más y, si pasa a unos pesos, 10 puntos más del símbolo que sube (si mueve
// o da, 10 puntos más). Ej.: 90 SPY / 10 TQQQ, escalón 1 −10 % → 80/20; el escalón 2 queda −20 % → 70/30.
export function ajustaEscalones(r, b) {
  if (r?.hace?.tipo !== 'escalones') return r
  let arma = r.arma
  if (!primeraCaida(arma)) arma = { ...arma, conds: [{ caida: { quien: sims(b)[0] || 'SPY', desde: 'maxHist', pct: r.hace.pasos?.[0]?.pct || 10, modo: 'ha' } }, ...(arma?.conds || []).map((c, j) => j === 0 ? { ...c, union: 'Y' } : c)] }
  const q = primeraCaida(arma), pasos = (r.hace.pasos || []).map((p, j) => j === 0 ? { ...p, pct: q.pct } : p)
  return { ...r, arma, hace: { ...r.hace, pasos }, ...(r.acaba?.tipo === 'estrVende' ? { acaba: { tipo: 'queda' } } : {}) }
}
export function anadePaso(r, b) {
  const ps = r.hace.pasos, u = copia(ps[ps.length - 1])
  u.pct = Math.min(99, redondea((Number(u.pct) || 0) + 10))
  const h = u.hace
  if (h?.tipo === 'pesos') {
    const base = Object.fromEntries(partida(b).map(p => [p.simbolo, p.peso])), qs = h.pesos
    const sube = qs.find(p => p.peso > (base[p.simbolo] || 0) + 1e-9) || qs[qs.length - 1]
    const baja = qs.filter(p => p !== sube && p.peso >= 0.1 - 1e-9).sort((x, y) => y.peso - x.peso)[0]
    if (sube && baja) { sube.peso = redondea(sube.peso + 0.1); baja.peso = redondea(baja.peso - 0.1) }
  } else if (h?.tipo === 'mover') h.pct = Math.min(100, redondea((Number(h.pct) || 0) + 10))
  else if (h?.tipo === 'dar') h.pct = Math.min(1, redondea((Number(h.pct) || 0) + 0.1))
  return { ...r, hace: { ...r.hace, pasos: [...ps, u] } }
}

// ── Grupos (escalones): reglas seguidas con el mismo `grupo`; la pieza 4 es la de la primera ──
// Las unidades de la lista: cada regla suelta o cada grupo entero, con sus posiciones [desde, hasta].
export function unidades(ns) {
  const out = []
  ns.forEach((r, k) => { const u = out[out.length - 1]; if (r.grupo && u && ns[u[0]].grupo === r.grupo) u[1] = k; else out.push([k, k]) })
  return out
}
const unidadDe = (ns, k) => unidades(ns).find(([a, z]) => k >= a && k <= z)
// El nombre en pantalla: «Regla N» (N = su posición) o «Escalón j» dentro de su grupo.
export function nombreNorma(ns, k) {
  const r = ns[k]
  if (!r?.grupo) return `Regla ${k + 1}`
  const [a] = unidadDe(ns, k)
  return `Escalón ${k - a + 1}`
}
export const esPrimeraDelGrupo = (ns, k) => !ns[k]?.grupo || unidadDe(ns, k)[0] === k
const idGrupo = (ns) => { let j = 1; const usados = new Set(ns.map(r => r.grupo)); while (usados.has(`e${j}`)) j++; return `e${j}` }
const sinGrupo = (r) => { const { grupo: _g, hondo: _h, ...x } = r; return x }
// Deja bien los grupos: uno que se ha quedado con una sola regla deja de ser grupo; la pieza 4 de todos, la de la primera.
function arreglaGrupos(ns) {
  const out = ns.map(r => ({ ...r }))
  for (const [a, z] of unidades(out)) {
    if (!out[a].grupo) continue
    if (a === z) { out[a] = sinGrupo(out[a]); continue }
    for (let k = a + 1; k <= z; k++) out[k] = { ...out[k], acaba: copia(out[a].acaba), hondo: out[a].hondo || 'directo' }
  }
  return out
}
// «＋▾ Añadir escalón»: copia el último escalón del grupo (o la regla, que pasa a ser el escalón 1) con un 10 % más de caída y, si pasa a
// unos pesos, 10 puntos más del símbolo que sube; si mueve o da, 10 puntos más. Ej.: 90 SPY / 10 TQQQ, escalón 1 −10 % → 80/20;
// el escalón 2 queda −20 % → 70/30.
export function anadeEscalon(ns, k, b) {
  let xs = ns.map(r => ({ ...r }))
  if (!xs[k].grupo) xs[k] = { ...xs[k], grupo: idGrupo(xs), hondo: xs[k].hondo || 'directo' }
  const [, z] = unidadDe(xs, k), u = copia(xs[z])
  if (u.arma?.caida) u.arma.caida.pct = Math.min(99, redondea((Number(u.arma.caida.pct) || 0) + 10))
  const h = u.hace
  if (h?.tipo === 'pesos') {
    const base = Object.fromEntries(partida(b).map(p => [p.simbolo, p.peso])), ps = h.pesos
    const sube = ps.find(p => p.peso > (base[p.simbolo] || 0) + 1e-9) || ps[ps.length - 1]
    const baja = ps.filter(p => p !== sube && p.peso >= 0.1 - 1e-9).sort((x, y) => y.peso - x.peso)[0]
    if (sube && baja) { sube.peso = redondea(sube.peso + 0.1); baja.peso = redondea(baja.peso - 0.1) }
  } else if (h?.tipo === 'mover') h.pct = Math.min(100, redondea((Number(h.pct) || 0) + 10))
  else if (h?.tipo === 'dar') h.pct = Math.min(1, redondea((Number(h.pct) || 0) + 0.1))
  xs.splice(z + 1, 0, u)
  return { normas: arreglaGrupos(xs), nueva: z + 1 }
}
// Subir (la regla o su grupo entero) por encima de lo de arriba. Devuelve la posición nueva de la regla k.
export function subeNorma(ns, k) {
  const us = unidades(ns), j = us.findIndex(([a, z]) => k >= a && k <= z)
  if (j <= 0) return { normas: ns, nueva: k }
  const [a, z] = us[j], [a0] = us[j - 1], xs = [...ns]
  const bloque = xs.splice(a, z - a + 1)
  xs.splice(a0, 0, ...bloque)
  return { normas: xs, nueva: a0 + (k - a) }
}
// Duplicar: una regla suelta igual, debajo de su regla o de su grupo.
export function duplicaNorma(ns, k) {
  const [, z] = unidadDe(ns, k), xs = [...ns]
  xs.splice(z + 1, 0, sinGrupo(copia(ns[k])))
  return { normas: xs, nueva: z + 1 }
}
export const borraNorma = (ns, k) => arreglaGrupos(ns.filter((_, j) => j !== k))
// Cambiar una regla. Si es la primera de un grupo, su pieza 4 y «directo / uno» valen para todo el grupo.
export const cambiaNorma = (ns, k, f) => arreglaGrupos(ns.map((r, j) => j === k ? f(r) : r))
export const cambiaHondo = (ns, k, hondo) => { const [a, z] = unidadDe(ns, k); return ns.map((r, j) => j >= a && j <= z ? { ...r, hondo } : r) }

// ── Las frases («Así se lee» y la línea plegada de cada regla) ──
const estNombre = (e) => e?.name ? `«${e.name}»` : 'una estrategia (sin elegir)'
const pctTexto = (x) => `${num(x)} %`
export function textoCond(c) {
  const k = claseCond(c)
  if (k === 'lista') return (c.conds || []).map((x, j) => `${j ? (x.union === 'O' ? ' o bien ' : ' y además ') : ''}${textoItem(x)}`).join('') || '…'   // §321
  if (k === 'filas') { const t = fraseFilasRegla(c.filas); return c.no ? `deja de cumplirse que ${t}` : t }
  if (k === 'caida') { const q = c.caida, desde = q.desde === 'maxN' ? `el máximo de sus últimas ${num(q.n)} velas` : 'su máximo histórico'
    if (q.modo === 'ha') return `${nombreSimbolo(q.quien)} ha caído un ${pctTexto(q.pct)} desde ${desde} (en esta caída: se recuerda hasta un máximo nuevo)`
    if (q.modo === 'esta') return `${nombreSimbolo(q.quien)} está ahora un ${pctTexto(q.pct)} o más por debajo de ${desde}`
    return `${nombreSimbolo(q.quien)} cae un ${pctTexto(q.pct)} desde ${desde}` }
  if (k === 'peso') return `${nombreSimbolo(c.peso.simbolo)} pesa ${c.peso.op === 'menos' ? 'menos' : 'más'} del ${pctTexto(c.peso.pct)} de la parte`
  if (k === 'caidaPlan') return `tu plan está un ${pctTexto(c.caidaPlan)} o más por debajo de su máximo`
  if (k === 'conPasos') { const t = fraseConPasos(c.conPasos).replace(/\.$/, ''); return `da señal la condición con pasos «${t ? t[0].toLowerCase() + t.slice(1) : '…'}»` }
  if (k === 'calendario') return textoCalendario(c.calendario)
  if (k === 'separa') return `un peso se separa más de ${num(c.separa)} puntos del que le toca`
  if (k === 'senal') return `sale la señal de compra de ${estNombre(c.senal?.estrategia)} en ${c.senal?.activo || '…'}${entraDentroDelDia(c.senal?.estrategia?.definition) ? ' (compra dentro del día: la regla actúa el día siguiente, cuando ya se sabe)' : ''}`   // §341
  return '…'
}
const conCuando = (c) => claseCond(c) === 'filas' && c.cuando === 'pasa' && !/^pasa a cumplirse/.test(textoCond(c)) ? ' (el día en que pasa a cumplirse)' : ''
// §321: una condición de la lista con lo que lleva encima («no», «el día en que pasa», «en las últimas N velas»).
function textoItem(x) {
  let t = textoCond(x)
  if (x?.no && claseCond(x) !== 'filas') t = `no se cumple que ${t}`
  if (x?.cuando === 'pasa') t += claseCond(x) === 'filas' && /^pasa a cumplirse/.test(t) ? '' : ' (el día en que pasa a cumplirse)'
  if (x?.ultimas > 1) t += ` en alguna de las últimas ${num(x.ultimas)} velas`
  return t
}
export function textoHace(h) {
  if (h?.tipo === 'pesos') return `pasa a ${textoPesos(h.pesos)}`
  if (h?.tipo === 'partida') return 'vuelve a los pesos de partida'
  if (h?.tipo === 'ahora') return 'vuelve a los pesos que tocan (reequilibra)'
  if (h?.tipo === 'mover') return h.sobre === 'simbolo' ? `mueve el ${pctTexto(h.pct)} de lo que hay en ${nombreSimbolo(h.de)} a ${nombreSimbolo(h.a)}` : `mueve un ${pctTexto(h.pct)} de toda la parte de ${nombreSimbolo(h.de)} a ${nombreSimbolo(h.a)}`
  if (h?.tipo === 'vender') return `vende todo ${nombreSimbolo(h.de)} y ${h.a ? `lo pasa a ${nombreSimbolo(h.a)}` : 'lo reparte entre los demás'}`
  if (h?.tipo === 'dar') return `da el ${pctTexto((Number(h.pct) || 0) * 100)} de la parte (sale de ${nombreSimbolo(h.de)}) a ${estNombre(h.estrategia)} en ${h.activo || '…'}`
  if (h?.tipo === 'volatilidad') { const a = h.apalancado, ns = h.normales || []   // §491
    return `ajusta el ${pctTexto((Number(h.pct) || 0) * 100)} de la cartera a una volatilidad del ${h.objetivo > 0 ? pctTexto(h.objetivo) : '…'} (la de ${h.mira || '…'} en ${num(h.velas)} velas) con ${ns.map(p => `${ns.length > 1 ? `${pctTexto((Number(p.peso) || 0) * 100)} ` : ''}${p.simbolo || '…'}`).join(' + ')}${a ? ` y ${a.simbolo || '…'} (×${num(a.veces)})` : ''}, tope ×${num(h.tope)}; lo que sobra, a ${nombreSimbolo(h.sobra)}${h.margen > 0 ? `; solo si el multiplicador se aparta más de ${num(h.margen)}${h.alAnio ? ' y siempre al empezar el año' : ''}` : ''}` }
  if (h?.tipo === 'escalones') return `según lo que haya caído: ${(h.pasos || []).map((p, j) => `con un ${pctTexto(p.pct)}${j ? '' : ' o más'}, ${textoHace(p.hace)}`).join('; ')}`   // §321
  return 'hace…'
}
// §491: lo que hizo un ajuste por volatilidad (apunte del motor): «Volatilidad 20 % → multiplicador ×1,25».
export const textoAjusteVol = (h) => `Volatilidad ${pctTexto(Math.round(h.vol * 10) / 10)} → multiplicador ×${num(h.mult)}${h.inicio ? ' (el primer día)' : ''}`
export function textoAcaba(a) {
  const vuelta = a?.a === 'antes' ? 'a los pesos que había antes' : 'a los pesos de partida'
  const min = a?.minMeses ? `, pero no antes de ${num(a.minMeses)} ${a.minMeses === 1 ? 'mes' : 'meses'}` : a?.minVelas ? `, pero no antes de ${num(a.minVelas)} velas` : ''
  if (a?.tipo === 'momento') return ''
  if (a?.tipo === 'queda') return ' y se queda así'
  if (a?.tipo === 'cond') return `; cuando ${textoCond(a.cond)}${conCuando(a.cond)}${min}, vuelve ${vuelta}`
  if (a?.tipo === 'meses') return `; ${a.meses === 1 ? 'al mes' : `a los ${num(a.meses)} meses`} vuelve ${vuelta}`   // §319: «al mes» (no «a los 1 mes»)
  if (a?.tipo === 'estrVende') return '; cuando la estrategia vende, ese dinero vuelve a la parte'
  return ''
}
export function fraseNorma(ns, k) {
  const r = ns[k] || {}, c = r.arma || {}, kc = claseCond(c)
  const soloAjuste = kc === 'calendario' || kc === 'separa' || (kc === 'lista' && (c.conds || []).length === 1 && ['calendario', 'separa'].includes(claseCond(c.conds[0])))
  const veces = (soloAjuste ? '' : r.arma?.veces === 'porCaida' ? ' (una vez por caída)' : r.arma?.veces === 'una' ? ' (solo una vez)' : '') + (r.soloLibre ? ', si no hay otra regla en curso' : '')   // §321
  const espera = r.espera ? `, espera a esto: ${textoCond(r.espera)}${conCuando(r.espera)}; entonces` : ','
  const a0 = r.grupo ? ns[unidadDe(ns, k)[0]].acaba : r.acaba
  return `Cuando ${textoCond(c)}${veces}${espera} ${textoHace(r.hace)}${textoAcaba(a0)}.`
}
const LLEGA = { ahora: 'según los pesos de ese momento', partida: 'según los pesos de partida', atras: 'al activo que más se ha quedado atrás', liquidez: 'a la liquidez de la parte' }
// Las líneas de «Así se lee» de una parte de pantalla (pesos de partida en %).
export function lineasNormas(b) {
  const ns = Array.isArray(b?.normas) ? b.normas : []
  return [
    `La parte empieza con ${textoPesos(b?.pesos, true)}; el dinero que le llega va ${LLEGA[b?.aportaciones] || LLEGA.ahora}.`,
    ...(ns.length ? ns.map((_, k) => `${nombreNorma(ns, k)}: ${fraseNorma(ns, k)}`) : ['Sin reglas: compra el primer día y mantiene hasta el final.']),
    ...(ns.length ? ['Todo se mira al cierre y se hace a la apertura siguiente (una condición semanal, al cierre del viernes). Si varias actúan el mismo día, manda la de más arriba.'] : []),
  ]
}
// Cuántas reglas y escalones: «2 reglas · 3 escalones».
export function cuentaNormas(ns) {
  const us = unidades(ns || []), g = us.filter(([a, z]) => z > a), nR = us.length - g.length, nE = g.reduce((t, [a, z]) => t + z - a + 1, 0)
  return [nR ? (nR === 1 ? '1 regla' : `${nR} reglas`) : '', nE ? (nE === 1 ? '1 escalón' : `${nE} escalones`) : ''].filter(Boolean).join(' · ')
}

// ── «Cargar un ejemplo» ──
// Nombres inventados. Cada uno da { pesos (%), aportaciones, normas }. Los cinco de antes (§199, §280, §311) convertidos tal cual y tres
// del boceto. Los que usan una estrategia toman la primera de tarjetas (si no hay, piden elegirla).
const deViejo = (id) => () => { const v = EJEMPLOS_PESOS.find(e => e.id === id).bloque(); return { pesos: v.pesos, aportaciones: v.aportaciones, normas: normasMotor(normasDesdeViejo(v)) } }
const maxHist = (s) => ({ filas: [filaCat('enMaximoHistorico', s, { margen: 0 })], cuando: 'esta' })
export const EJEMPLOS_NORMAS = Object.freeze([
  { id: 'todo', nombre: 'Todo junto: reglas de tipos distintos', bloque: (ests = []) => {
    const e = ests[0] ? fotoDe(ests[0]) : null
    return { pesos: [{ simbolo: 'SPY', peso: 60 }, { simbolo: 'QQQ', peso: 30 }, { simbolo: 'GLD', peso: 10 }], aportaciones: 'ahora', normas: [
      { arma: { separa: 5, veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } },
      { arma: { filas: [filaCat('precioVsMedia', 'QQQ', { lado: 'debajo', tipo: 'EMA', periodo: 200 })], veces: 'cada' }, espera: null, hace: { tipo: 'mover', pct: 30, de: 'QQQ', a: 'GLD', sobre: 'parte' },
        acaba: { tipo: 'cond', cond: { filas: [filaCat('precioVsMedia', 'QQQ', { lado: 'encima', tipo: 'EMA', periodo: 200 })], cuando: 'esta' }, a: 'antes' } },
      { arma: { filas: [filaCat('rsiNivel', 'SPY', { periodo: 14, umbral: 30, lado: 'debajo' })], veces: 'cada' },
        espera: { filas: [filaCat('mediaVsMedia', 'SPY', { tipoRapida: 'EMA', periodoRapida: 10, tipoLenta: 'EMA', periodoLenta: 20, lado: 'encima' }, { env: 'cruza' })], cuando: 'pasa' },
        hace: { tipo: 'mover', pct: 10, de: 'GLD', a: 'TQQQ', sobre: 'parte' }, acaba: { tipo: 'meses', meses: 6, a: 'antes' } },
      ...[[20, 0.2], [30, 0.3]].map(([pct, d]) => ({ grupo: 'e1', hondo: 'directo', arma: { caida: { quien: 'SPY', desde: 'maxHist', pct }, veces: 'porCaida' }, espera: null,
        hace: { tipo: 'dar', pct: d, de: 'SPY', activo: 'QQQ', estrategia: e }, acaba: { tipo: 'cond', cond: maxHist('SPY'), a: 'partida' } })),
      { arma: { senal: { estrategia: e, activo: 'GLD' }, veces: 'cada' }, espera: null, hace: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.5 }, { simbolo: 'QQQ', peso: 0.25 }, { simbolo: 'GLD', peso: 0.25 }] },
        acaba: { tipo: 'cond', cond: { filas: [filaCat('precioVsMedia', 'GLD', { lado: 'debajo', tipo: 'EMA', periodo: 50 })], cuando: 'esta' }, a: 'antes' } },
    ] }
  } },
  { id: 'escalones', nombre: '90/10 que sube TQQQ por escalones', bloque: deViejo('escalones') },
  { id: 'reserva', nombre: 'SPY de reserva que compra en caídas', bloque: deViejo('reserva') },
  { id: 'caidas', nombre: '80/20 que vuelve cada año y compra en caídas', bloque: deViejo('caidas') },
  { id: 'rota', nombre: '60/40 que rota en caídas', bloque: deViejo('rota') },
  { id: 'refugioOro', nombre: 'Oro como refugio', bloque: deViejo('refugio') },
  { id: 'refugio', nombre: 'Refugio: todo a oro cuando el SPY pierde su EMA 200', bloque: () => ({ pesos: [{ simbolo: 'SPY', peso: 100 }], aportaciones: 'ahora', normas: [
    { arma: { filas: [filaCat('precioVsMedia', 'SPY', { lado: 'debajo', tipo: 'EMA', periodo: 200 })], veces: 'cada' },
      espera: { filas: [filaCat('rsiNivel', 'SPY', { periodo: 14, umbral: 50, lado: 'debajo' })], cuando: 'esta' }, hace: { tipo: 'pesos', pesos: [{ simbolo: 'GLD', peso: 1 }] },
      acaba: { tipo: 'cond', cond: { filas: [filaCat('mediaVsMedia', 'SPY', { tipoRapida: 'EMA', periodoRapida: 50, tipoLenta: 'EMA', periodoLenta: 200, lado: 'encima' })], cuando: 'pasa' }, a: 'partida' } }] }) },
  { id: 'tqqqBtal', nombre: 'TQQQ o BTAL: el primero que cruce su media, al 100 %', bloque: () => ({ pesos: [{ simbolo: 'LIQUIDEZ', peso: 100 }], aportaciones: 'ahora', normas: ['TQQQ', 'BTAL'].map(s => ({   // §321
    soloLibre: true, arma: { conds: [{ filas: [filaCat('precioVsMedia', s, { lado: 'encima', tipo: 'EMA', periodo: 32 })] }], veces: 'cada' }, hace: { tipo: 'pesos', pesos: [{ simbolo: s, peso: 1 }] },
    acaba: { tipo: 'cond', cond: { filas: [filaCat('precioVsMedia', s, { lado: 'debajo', tipo: 'EMA', periodo: 32 })], cuando: 'esta' }, a: 'partida' } })) }) },
  { id: 'mitades', nombre: 'Mitad en TQQQ y mitad en BTAL, cada uno solo sobre su media', bloque: () => ({ pesos: [{ simbolo: 'LIQUIDEZ', peso: 100 }], aportaciones: 'ahora', normas: [['TQQQ', 20], ['BTAL', 50]].flatMap(([s, p]) => [
    { arma: { conds: [{ filas: [filaCat('precioVsMedia', s, { lado: 'encima', tipo: 'EMA', periodo: p })] }], veces: 'cada' }, hace: { tipo: 'mover', pct: 50, de: 'LIQUIDEZ', a: s, sobre: 'parte' }, acaba: { tipo: 'queda' } },
    { arma: { conds: [{ filas: [filaCat('precioVsMedia', s, { lado: 'debajo', tipo: 'EMA', periodo: p })] }], veces: 'cada' }, hace: { tipo: 'vender', de: s, a: 'LIQUIDEZ' }, acaba: { tipo: 'queda' } }]) }) },
  { id: 'volatilidad', nombre: 'SPY y oro: menos SPY cuando el mercado está nervioso', bloque: () => ({ pesos: [{ simbolo: 'SPY', peso: 70 }, { simbolo: 'GLD', peso: 30 }], aportaciones: 'ahora', normas: [   // §491
    { arma: { conds: [{ calendario: 'mes' }], veces: 'cada' }, hace: { tipo: 'volatilidad', pct: 0.7, objetivo: 15, mira: 'SPY', velas: 20, normales: [{ simbolo: 'SPY', peso: 1 }], apalancado: null, tope: 1, sobra: 'LIQUIDEZ' }, acaba: { tipo: 'momento' } }] }) },
  { id: 'dar', nombre: 'SPY que da dinero a una estrategia en las caídas', bloque: (ests = []) => ({ pesos: [{ simbolo: 'SPY', peso: 100 }], aportaciones: 'ahora', normas: [
    { arma: { caida: { quien: 'SPY', desde: 'maxHist', pct: 15 }, veces: 'porCaida' }, espera: null, hace: { tipo: 'dar', pct: 0.3, de: 'SPY', activo: 'QQQ', estrategia: ests[0] ? fotoDe(ests[0]) : null }, acaba: { tipo: 'estrVende' } }] }) },
])

// ── Textos de los «?» ──
// §321: los ejemplos, en 3 piezas.
for (const e of EJEMPLOS_NORMAS) { const f = e.bloque; Object.defineProperty(e, 'bloque', { value: (ests) => { const x = f(ests); return { ...x, normas: normasMotor(enTresPiezas(x.normas)) } } }) }
export const AYUDA_NORMAS = Object.freeze({
  volatilidad: 'La volatilidad mide cuánto se mueve un activo. Esta opción lleva menos cuando se mueve mucho y más cuando está tranquilo. Multiplicador = objetivo ÷ volatilidad. Ejemplo con 10.000 €, el 60 % ajustado y un objetivo del 25 %: si la volatilidad es el 40 %, 25 ÷ 40 = ×0,63 → de los 6.000 €, 3.750 € siguen dentro y 2.250 € van a «lo que sobra». Los otros 4.000 € vuelven a sus pesos de partida. '
    + 'Con un activo apalancado puede pasar de ×1: si la volatilidad es el 20 %, 25 ÷ 20 = ×1,25 → con uno que multiplica por 3, 5.250 € en el normal y 750 € en el apalancado (5.250 + 3 × 750 = 7.500 = 6.000 × 1,25). Se aplica desde el primer día del plan. Solo ajusta activos: una estrategia decide ella cuándo vende.',
  topeVol: 'El tope es lo máximo que puede llegar a multiplicar esta regla. Ejemplo: objetivo 25 % y volatilidad 10 % → tocaría ×2,5; con tope ×2 se queda en ×2. Sin activo apalancado, el tope es ×1.',
  margenVol: 'Para no hacer órdenes por cambios pequeños: solo actúa si el multiplicador que toca se aparta más de este número del que llevas. Ejemplo con 0,5: llevas ×1,20 y toca ×1,60 → no hace nada; toca ×1,80 → ajusta. Vacío = ajusta siempre.',
  reglas: 'Cada regla tiene 3 piezas: 1 · cuándo da la señal (una o varias condiciones); 2 · qué hace; 3 · cuándo acaba. Todo se mira al cierre de cada día y las órdenes van a la apertura siguiente (una condición con velas semanales, al cierre del viernes → lunes). Cada regla lleva su propia cuenta: varias pueden estar en marcha a la vez; si dos actúan el mismo día, manda la de más arriba (↑ para subirla). '
    + 'Lo que antes era «Volver a los pesos» es una regla más (por ejemplo, «Empieza un año nuevo → Reequilibrar a los pesos que tocan»). Ejemplo: 10.000 € en 90 % SPY + 10 % TQQQ y la regla «SPY ha caído un 10 % → pasar a 80/20; vuelve a los de partida cuando el SPY está en su máximo histórico». El SPY cae un 11 % y la parte vale 8.650 €: a la apertura siguiente queda en 6.920 € de SPY y 1.730 € de TQQQ.',
  arma: '1 · Cuándo da la señal. Una o varias condiciones unidas con «y además» (tienen que cumplirse las dos) u «o bien» (basta una); «y además» va antes que «o bien», como en las estrategias. La regla se arma el día en que el conjunto PASA a cumplirse (el primer día del plan cuenta si ya se cumple) o, si eliges «cualquier día que se cumpla», cualquier día en que se cumple y no está ya en marcha. '
    + '«Cada vez que pase»: vuelve a valer cuando deja de cumplirse y vuelve a cumplirse. «Una vez por caída»: no vuelve a valer hasta que ese símbolo hace un máximo nuevo. «Solo una vez»: una vez en todo el plan. Ej.: «SPY ha caído un 10 % y además TQQQ cierra sobre su EMA 20»: el SPY cae un 11 % el lunes; el TQQQ cruza su EMA 20 el viernes; la orden va el lunes siguiente.',
  opciones: 'Cada condición de la lista puede contar «cualquier día que se cumpla» (un estado: el cierre está sobre la media) o «solo el día en que pasa a cumplirse» (un cambio: el día del cruce); «NO se cumple» la da la vuelta; y «en las últimas N velas» la da por buena si se cumplió en alguna de las N últimas velas, hoy incluida (vacío = solo hoy). '
    + 'Ej.: «el RSI pasa a estar por debajo de 30, en las últimas 5 velas, y además el SPY cierra sobre su EMA 10»: si el RSI bajó de 30 el martes y el SPY cruza la EMA 10 el viernes, se cumple (del martes al viernes van 4 velas).',
  modoCaida: '«Ha caído (en esta caída)»: desde el día en que el cierre queda ese % por debajo del máximo, se sigue cumpliendo aunque rebote, hasta que hace un máximo nuevo. «Está ahora»: solo los días en que está ese % o más por debajo. Ej.: máximo 100; cae a 89 (−11 %) y rebota a 95 (−5 %): con 10 %, «ha caído» se sigue cumpliendo a 95; «está ahora», no.',
  peso: 'Se mira al cierre: lo que vale ese símbolo dentro de la parte ÷ lo que vale toda la parte. Ej.: 15.000 € en la parte y 10.000 € en TQQQ → TQQQ pesa el 66,7 %: «pesa más del 60 %» se cumple.',
  caidaPlan: 'La caída de TODO el plan desde su máximo, con su valor liquidativo (como la «Peor caída»: las aportaciones no cuentan como subida). Ej.: tu plan llega a valer 20.000 € y baja a 16.000 € sin aportar nada → está un 20 % por debajo: «un 15 % o más» se cumple.',
  soloLibre: 'La regla no actúa si otra regla está en marcha (o si otra de más arriba empieza ese mismo día). Sirve para «una cosa u otra». Ej.: regla 1 «TQQQ cruza su EMA 32 → 100 % TQQQ, hasta que cierre por debajo» y regla 2 igual con BTAL, las dos con esta casilla: entra en la primera que cruce y la otra espera a que salga.',
  hace: '2 · Qué hace. «Pasar a estos pesos»: reparte toda la parte así. «Volver a los pesos de partida»: y acaba las demás reglas en marcha. «Reequilibrar a los pesos que tocan»: vuelve a los pesos de ese momento (los de partida o los que dejó otra regla). «Mover un %»: de toda la parte o de lo que hay en un símbolo. «Vender un símbolo»: entero, a otro o repartido entre los demás. «Dar un % a una estrategia»: aparta ese % de la parte para que una estrategia de tarjetas compre y venda con sus señales en su valor. «Según lo que haya caído»: una tabla de escalones. '
    + 'Ej.: parte de 10.000 €, «mover un 20 % de toda la parte de QQQ a TQQQ» vende 2.000 € de QQQ y compra 2.000 € de TQQQ; «mover el 50 % de lo que hay en GLD» con 3.000 € en GLD mueve 1.500 €.',
  escalones: 'Según lo que haya caído: mira la PRIMERA condición de caída de «Cuándo da la señal» (el escalón 1 es su %); las demás condiciones valen para todos los escalones. Cada escalón actúa una vez por caída; si de golpe llega a uno más hondo, va directo al más hondo. Todos comparten «Cuándo acaba». '
    + '«+ Añadir escalón» copia el último con un 10 % más de caída y 10 puntos más del símbolo que sube. Ej.: 90 SPY / 10 TQQQ; con un 10 % → 80/20; con un 20 % → 70/30. Si el SPY pasa de −5 % a −22 % en un día, va directo a 70/30.',
  acaba: '3 · Cuándo acaba. «Al momento»: es un ajuste (p. ej., reequilibrar) y no queda nada en marcha. «Se queda así»: los pesos se quedan hasta que otra regla cambie algo. «Vuelve cuando se cumpla…» o «tras N meses»: vuelve a los pesos de partida o a los que había antes de la regla («pero no antes de…» evita que una condición que entra y sale la haga ir y venir cada pocos días). «Cuando la estrategia venda»: solo con «Dar un % a una estrategia». '
    + 'Ej.: actúa el 10 de marzo con «tras 12 meses» → vuelve el 10 de marzo del año siguiente.',
  ejemplos: 'Ejemplos inventados para empezar; luego puedes cambiarlo todo. Cargar uno cambia los pesos de partida, el dinero que le llega y las reglas de esta parte (no su % del plan). Los que dan dinero a una estrategia o miran su señal toman la primera de tus estrategias de tarjetas: cámbiala en su regla.',
})
