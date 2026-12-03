// lib/builder/normasPesos.js — lo que pinta la sección «3 · Reglas» de una parte Buy&Hold del plan (las REGLAS ÚNICAS, docs/builder.md
// §317–§318; boceto bocetos/reglas-unicas.html, forma A): la frase de cada regla, «Así se lee», «+ Añadir escalón», subir, duplicar,
// borrar y los ejemplos de «Cargar un ejemplo». Puro: no toca la red ni React.
//
// Las reglas se guardan en la parte de pantalla (b.normas) TAL CUAL las entiende el motor (lib/planes/normas.js: pesos en FRACCIONES,
// «mover» en %, «dar» en fracción). Los pesos de partida de la parte siguen en % (§197).
import { normasDesdeViejo, piezaConNormas, claseCond, MAX_NORMAS } from '../planes/normas'
import { fraseFilasRegla, textoPesos, nombreSimbolo, EJEMPLOS_PESOS } from './reglasPesos'
import { filaNueva, envuelve } from './tarjetas'
import { fotoDe } from '../pruebaAzar'
export { MAX_NORMAS }

const num = (x) => { const n = Math.round(Number(x) * 100) / 100; return Number.isFinite(n) ? String(n).replace('.', ',') : '…' }
const redondea = (x) => Math.round(x * 1e6) / 1e6
const mayus = (s) => typeof s === 'string' ? s.trim().toUpperCase() : s
const copia = (x) => JSON.parse(JSON.stringify(x))

// ── Al motor: los símbolos en mayúsculas, sin espacios (idempotente: lo ya limpio no cambia) ──
const filasMotor = (fs) => (fs || []).map(f => ({ ...f, quien: mayus(f.quien) }))
function condMotor(c) {
  const k = claseCond(c)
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
  return h
}
export const normasMotor = (ns) => (ns || []).map(r => ({ ...r, arma: r.arma ? condMotor(r.arma) : r.arma, ...(r.espera ? { espera: condMotor(r.espera) } : {}),
  hace: haceMotor(r.hace), acaba: r.acaba?.cond ? { ...r.acaba, cond: condMotor(r.acaba.cond) } : r.acaba }))
// Las reglas de una parte guardada: las suyas o, si es de antes (volver, reglas, escalones), convertidas.
export const normasDePieza = (p) => normasMotor(normasDesdeViejo(p))
// Un plan guardado con sus partes Buy&Hold ya en reglas únicas (para saber si la pantalla tiene cambios: al abrir, lo de antes se
// convierte y eso no cuenta como cambio).
export const planConNormas = (plan) => !plan?.piezas ? plan : ({ ...plan, piezas: plan.piezas.map(p => p.tipo !== 'pesos' || Array.isArray(p.normas) ? p : { ...piezaConNormas(p), normas: normasDePieza(p) }) })

// ── Las piezas por defecto ──
const partida = (b) => (b?.pesos || []).filter(p => p?.simbolo).map(p => ({ simbolo: mayus(p.simbolo), peso: redondea((Number(p.peso) || 0) / 100) }))
const sims = (b) => partida(b).map(p => p.simbolo).filter(s => s !== 'LIQUIDEZ')
const filaCat = (clave, quien, p = {}, { velas = 'diarias', union, env } = {}) => {
  const f = filaNueva(clave)
  return { quien, si: envuelve({ ...f, cond: { ...f.cond, p: { ...f.cond.p, ...p } }, ...(env !== undefined ? { env } : {}) }), velas, ...(union ? { union } : {}) }
}
// Una condición nueva de cada clase (pieza: 'arma' | 'espera' | 'acaba').
export function condNueva(clase, b, estrategias = [], pieza = 'arma') {
  const s = sims(b)[0] || 'SPY'
  if (clase === 'filas') return { filas: [], ...(pieza !== 'arma' ? { cuando: pieza === 'espera' ? 'pasa' : 'esta' } : {}) }
  if (clase === 'caida') return { caida: { quien: s, desde: 'maxHist', pct: 10 } }
  if (clase === 'calendario') return { calendario: 'anio' }
  if (clase === 'separa') return { separa: 5 }
  return { senal: { estrategia: estrategias[0] ? fotoDe(estrategias[0]) : null, activo: s } }
}
// Qué clases de condición vale en cada pieza (el motor no admite las demás ahí).
export const CLASES_COND = Object.freeze({
  arma: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['calendario', 'Empieza un mes, trimestre o año'], ['separa', 'Un peso se separa del que le toca'], ['senal', 'Sale la señal de una estrategia']],
  espera: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['senal', 'Sale la señal de una estrategia']],
  acaba: [['filas', 'Una condición del catálogo'], ['caida', 'Cae un % desde su máximo'], ['calendario', 'Empieza un mes, trimestre o año']],
})
export const VECES_TEXTO = Object.freeze([['cada', 'Cada vez que pase'], ['porCaida', 'Una vez por caída'], ['una', 'Solo una vez']])
export const HACE_TEXTO = Object.freeze([['pesos', 'Pasar a estos pesos'], ['partida', 'Volver a los pesos de partida'], ['ahora', 'Reequilibrar a los pesos que tocan'], ['mover', 'Mover un %'], ['vender', 'Vender un símbolo'], ['dar', 'Dar un % a una estrategia']])
export const ACABA_TEXTO = Object.freeze([['momento', 'Al momento (es un ajuste)'], ['queda', 'Se queda así'], ['cond', 'Vuelve cuando se cumpla…'], ['meses', 'Vuelve tras N meses'], ['estrVende', 'Vuelve cuando la estrategia venda']])
export const CALENDARIO_TEXTO = Object.freeze([['mes', 'un mes nuevo'], ['trimestre', 'un trimestre nuevo'], ['anio', 'un año nuevo']])
export const DESDE_TEXTO = Object.freeze([['maxHist', 'su máximo histórico'], ['maxN', 'el máximo de las últimas N velas']])
export const CUANDO_TEXTO = Object.freeze([['pasa', 'el día en que pasa a cumplirse'], ['esta', 'cualquier día que se cumpla']])
export const HONDO_TEXTO = Object.freeze([['directo', 'Directo al más hondo'], ['uno', 'Un escalón cada vez']])

// Qué hace por defecto al cambiar de tipo.
export function haceNuevo(tipo, b, estrategias = []) {
  const s = sims(b), de = s[0] || 'SPY', a = s[1] || 'LIQUIDEZ'
  if (tipo === 'pesos') return { tipo, pesos: partida(b) }
  if (tipo === 'mover') return { tipo, pct: 20, de, a, sobre: 'parte' }
  if (tipo === 'vender') return { tipo, de }
  if (tipo === 'dar') return { tipo, pct: 0.1, de, activo: '', estrategia: estrategias[0] ? fotoDe(estrategias[0]) : null }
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
export const normaNueva = (b) => ({ arma: { caida: { quien: sims(b)[0] || 'SPY', desde: 'maxHist', pct: 10 }, veces: 'porCaida' }, espera: null, hace: { tipo: 'pesos', pesos: partida(b) },
  acaba: acabaNuevo('cond', null, b) })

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
  if (k === 'filas') { const t = fraseFilasRegla(c.filas); return c.no ? `deja de cumplirse que ${t}` : t }
  if (k === 'caida') { const q = c.caida; return `${nombreSimbolo(q.quien)} cae un ${pctTexto(q.pct)} desde ${q.desde === 'maxN' ? `el máximo de sus últimas ${num(q.n)} velas` : 'su máximo histórico'}` }
  if (k === 'calendario') return `empieza ${CALENDARIO_TEXTO.find(([v]) => v === c.calendario)?.[1] || 'un periodo nuevo'}`
  if (k === 'separa') return `un peso se separa más de ${num(c.separa)} puntos del que le toca`
  if (k === 'senal') return `sale la señal de compra de ${estNombre(c.senal?.estrategia)} en ${c.senal?.activo || '…'}`
  return '…'
}
const conCuando = (c) => claseCond(c) === 'filas' && c.cuando === 'pasa' && !/^pasa a cumplirse/.test(textoCond(c)) ? ' (el día en que pasa a cumplirse)' : ''
export function textoHace(h) {
  if (h?.tipo === 'pesos') return `pasa a ${textoPesos(h.pesos)}`
  if (h?.tipo === 'partida') return 'vuelve a los pesos de partida'
  if (h?.tipo === 'ahora') return 'vuelve a los pesos que tocan (reequilibra)'
  if (h?.tipo === 'mover') return h.sobre === 'simbolo' ? `mueve el ${pctTexto(h.pct)} de lo que hay en ${nombreSimbolo(h.de)} a ${nombreSimbolo(h.a)}` : `mueve un ${pctTexto(h.pct)} de toda la parte de ${nombreSimbolo(h.de)} a ${nombreSimbolo(h.a)}`
  if (h?.tipo === 'vender') return `vende todo ${nombreSimbolo(h.de)} y ${h.a ? `lo pasa a ${nombreSimbolo(h.a)}` : 'lo reparte entre los demás'}`
  if (h?.tipo === 'dar') return `da el ${pctTexto((Number(h.pct) || 0) * 100)} de la parte (sale de ${nombreSimbolo(h.de)}) a ${estNombre(h.estrategia)} en ${h.activo || '…'}`
  return 'hace…'
}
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
  const veces = kc === 'calendario' || kc === 'separa' ? '' : r.arma?.veces === 'porCaida' ? ' (una vez por caída)' : r.arma?.veces === 'una' ? ' (solo una vez)' : ''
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
  { id: 'dar', nombre: 'SPY que da dinero a una estrategia en las caídas', bloque: (ests = []) => ({ pesos: [{ simbolo: 'SPY', peso: 100 }], aportaciones: 'ahora', normas: [
    { arma: { caida: { quien: 'SPY', desde: 'maxHist', pct: 15 }, veces: 'porCaida' }, espera: null, hace: { tipo: 'dar', pct: 0.3, de: 'SPY', activo: 'QQQ', estrategia: ests[0] ? fotoDe(ests[0]) : null }, acaba: { tipo: 'estrVende' } }] }) },
])

// ── Textos de los «?» ──
export const AYUDA_NORMAS = Object.freeze({
  reglas: 'Cada regla tiene 4 piezas: 1 · cuándo se arma; 2 · y luego espera a (opcional); 3 · qué hace; 4 · cuándo acaba. Todo se mira al cierre de cada día y las órdenes van a la apertura siguiente (una condición con velas semanales, al cierre del viernes → lunes). Cada regla lleva su propia cuenta: varias pueden estar en marcha a la vez; si dos actúan el mismo día, manda la de más arriba (↑ para subirla). '
    + 'Lo que antes era «Volver a los pesos» ahora es una regla más (por ejemplo, «Empieza un año nuevo → Reequilibrar a los pesos que tocan»). Ejemplo: 10.000 € en 90 % SPY + 10 % TQQQ y la regla «SPY cae un 10 % → pasar a 80/20; vuelve a los de partida cuando el SPY está en su máximo histórico». El SPY cae un 11 % y la parte vale 8.650 €: a la apertura siguiente queda en 6.920 € de SPY y 1.730 € de TQQQ.',
  arma: '1 · Cuándo se arma. La regla se arma el día en que esto PASA a cumplirse (el primer día del plan cuenta si ya se cumple), no todos los días que se cumple. «Cada vez que pase»: se vuelve a armar cuando deja de cumplirse y vuelve a cumplirse. «Una vez por caída»: no vuelve a valer hasta que ese símbolo hace un máximo nuevo. «Solo una vez»: una vez en todo el plan (en escalones, hasta que vuelven). '
    + '«Cae un % desde su máximo» mide la caída con el máximo de la vela, como el indicador «Niveles de caída desde el máximo». Ej.: máximo 100, cierre 89 → ha caído un 11 %: se arma la de −10 %.',
  espera: '2 · Y luego espera a (opcional). Armada, la regla no actúa hasta que se cumple también esto. «El día en que pasa a cumplirse»: espera a un cambio (p. ej., el día en que el TQQQ pasa a cerrar sobre su EMA 20). «Cualquier día que se cumpla»: si ya se cumple, actúa enseguida. Ej.: el SPY cae un 11 % el lunes (se arma); el TQQQ cruza su EMA 20 el viernes; la orden va el lunes siguiente.',
  hace: '3 · Qué hace. «Pasar a estos pesos»: reparte toda la parte así. «Volver a los pesos de partida»: y acaba las demás reglas en marcha. «Reequilibrar a los pesos que tocan»: vuelve a los pesos de ese momento (los de partida o los que dejó otra regla). «Mover un %»: de toda la parte o de lo que hay en un símbolo. «Vender un símbolo»: entero, a otro o repartido entre los demás. «Dar un % a una estrategia»: aparta ese % de la parte para que una estrategia de tarjetas compre y venda con sus señales en su valor. '
    + 'Ej.: parte de 10.000 €, «mover un 20 % de toda la parte de QQQ a TQQQ» vende 2.000 € de QQQ y compra 2.000 € de TQQQ; «mover el 50 % de lo que hay en GLD» con 3.000 € en GLD mueve 1.500 €.',
  acaba: '4 · Cuándo acaba. «Al momento»: es un ajuste (p. ej., reequilibrar) y no queda nada en marcha. «Se queda así»: los pesos se quedan hasta que otra regla cambie algo. «Vuelve cuando se cumpla…» o «tras N meses»: vuelve a los pesos de partida o a los que había antes de la regla («pero no antes de…» evita que una condición que entra y sale la haga ir y venir cada pocos días). «Cuando la estrategia venda»: solo con «Dar un % a una estrategia». '
    + 'En escalones, la pieza 4 es la misma para todos (la del escalón 1). Ej.: actúa el 10 de marzo con «tras 12 meses» → vuelve el 10 de marzo del año siguiente.',
  escalon: '＋▾ Añadir escalón: copia la regla con un 10 % más de caída y 10 puntos más del símbolo que sube; las dos quedan enlazadas como escalones: comparten la pieza 4 y, si mientras esperan a la pieza 2 llega a uno más hondo, va directo al más hondo. Ej.: 90 SPY / 10 TQQQ; escalón 1 −10 % → 80/20; el escalón 2 queda −20 % → 70/30.',
  hondo: 'Si, mientras un escalón espera a la pieza 2, la caída llega a otro más hondo: «Directo al más hondo» pasa a los pesos del más hondo (los de antes no actúan); «Un escalón cada vez» actúa el primero y el más hondo espera otra vez.',
  ejemplos: 'Ejemplos inventados para empezar; luego puedes cambiarlo todo. Cargar uno cambia los pesos de partida, el dinero que le llega y las reglas de esta parte (no su % del plan). Los que dan dinero a una estrategia o miran su señal toman la primera de tus estrategias de tarjetas: cámbiala en su regla.',
})
