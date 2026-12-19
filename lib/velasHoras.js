// lib/velasHoras.js — velas de HORAS (15 min y 1 hora) de Yahoo para la caché precios_intradia (docs/builder.md §411).
// Funciones puras (sin red ni base): qué pedir a Yahoo, qué velas de su respuesta se guardan y qué splits trae.
//
// QUÉ SE GUARDA de una respuesta de Yahoo (interval=15m o 1h):
//   · solo velas con los cuatro precios finitos;
//   · solo dentro del horario normal de su bolsa (meta.currentTradingPeriod.regular pasado a la hora de la bolsa; si cruza la
//     medianoche, como los futuros, el tramo da la vuelta). Yahoo añade al final del último día una «vela» de cierre en la hora
//     exacta del final de la sesión (16:00 en Nueva York, volumen 0): queda fuera por estar en el final, no antes;
//   · solo velas CERRADAS: inicio + duración <= ahora (la misma regla que guardar_velas_intradia; la última vela de 1 h de la sesión,
//     15:30–16:00, se guarda a partir de las 16:30 de Nueva York);
//   · sin repetidas (manda la última).
// Las velas de 4 horas no se guardan: se juntan de las de 1 hora.

export const DURACION = Object.freeze({ '15m': 900, '1h': 3600 })
// Lo que Yahoo deja pedir hacia atrás (medido el 19/12/2026): 60 días de 15 min y 730 días de 1 hora. Un poco menos, por si acaso.
export const MAX_DIAS = Object.freeze({ '15m': 59, '1h': 729 })

const minutoLocal = (seg, zona) => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(seg * 1000))
  const v = (t) => Number(p.find(x => x.type === t)?.value)
  return v('hour') * 60 + v('minute')
}

// El horario normal de la bolsa en minutos del día, en su hora: { desde, hasta } (hasta < desde si cruza la medianoche), o null.
export function horarioDe(meta) {
  const reg = meta?.currentTradingPeriod?.regular, zona = meta?.exchangeTimezoneName
  if (!reg || !zona || !(reg.end > reg.start)) return null
  if (reg.end - reg.start >= 86400 - 60) return null   // abierto todo el día (cripto): sin filtro de horario
  return { desde: minutoLocal(reg.start, zona), hasta: minutoLocal(reg.end, zona), zona }
}
export function dentroDeHorario(seg, h) {
  if (!h) return true
  const m = minutoLocal(seg, h.zona)
  return h.desde <= h.hasta ? (m >= h.desde && m < h.hasta) : (m >= h.desde || m < h.hasta)
}

// Las filas para guardar_velas_intradia: [{ ts (ISO, UTC), open, high, low, close, volumen }].
export function filasDeYahoo(res, intervalo, ahoraSeg) {
  const dur = DURACION[intervalo]
  if (!dur) throw new Error(`intervalo no válido: ${intervalo}`)
  const t = res?.timestamp || [], q = res?.indicators?.quote?.[0] || {}, h = horarioDe(res?.meta)
  const porTs = new Map()
  t.forEach((s, i) => {
    const o = q.open?.[i], hi = q.high?.[i], lo = q.low?.[i], c = q.close?.[i]
    if (![o, hi, lo, c].every(x => typeof x === 'number' && Number.isFinite(x))) return
    if (!(s + dur <= ahoraSeg)) return
    if (!dentroDeHorario(s, h)) return
    const v = q.volume?.[i]
    porTs.set(s, { ts: new Date(s * 1000).toISOString(), open: o, high: hi, low: lo, close: c, volumen: Number.isFinite(v) ? Math.round(v) : null })
  })
  return [...porTs.keys()].sort((a, b) => a - b).map(k => porTs.get(k))
}

// Los splits que trae la respuesta (pedida con events=split): [{ seg, factor }] (4:1 → factor 4; 1 por 10 → 0,1), por fecha.
export function splitsDe(res) {
  const ev = res?.events?.splits || {}
  return Object.values(ev).map(x => ({ seg: Number(x.date), factor: Number(x.numerator) / Number(x.denominator) }))
    .filter(x => Number.isFinite(x.seg) && Number.isFinite(x.factor) && x.factor > 0 && x.factor !== 1).sort((a, b) => a.seg - b.seg)
}

// Qué splits hay que aplicar a lo ya guardado: los posteriores a la última revisión, con velas guardadas de antes del split.
// (En la primera descarga Yahoo ya da todo ajustado: sin estado no se aplica ninguno.)
export function splitsPorAplicar(splits, estado) {
  if (!estado?.revisado_en || !estado?.primera) return []
  const rev = Date.parse(estado.revisado_en) / 1000, pri = Date.parse(estado.primera) / 1000
  return splits.filter(s => s.seg > rev && s.seg > pri)
}

// El trozo de URL con el periodo que hay que pedir. Sin nada guardado (o con lo último guardado más viejo de lo que deja Yahoo): todo lo
// que deja, como «range=60d» / «range=730d», que Yahoo cuenta en días de BOLSA (con period1 cuenta días naturales y da bastante menos:
// 2 años de 1 h en vez de casi 3; medido el 20/12/2026). Con algo guardado: desde un día antes de la última vela guardada (así se
// repasa la última y se ven los splits de en medio).
export const RANGO = Object.freeze({ '15m': '60d', '1h': '730d' })
export function periodoPeticion(intervalo, estado, ahoraSeg) {
  const ultima = estado?.ultima ? Date.parse(estado.ultima) / 1000 : null
  if (ultima == null || ultima < ahoraSeg - MAX_DIAS[intervalo] * 86400) return `range=${RANGO[intervalo]}`
  return `period1=${Math.floor(ultima - 86400)}&period2=${Math.floor(ahoraSeg)}`
}

// La última sesión ya CERRADA del todo (su final + 1 hora, para que la última vela de 1 h haya cerrado) según los tradingPeriods de
// una respuesta de 1 hora del SPY: { fecha (AAAA-MM-DD en Nueva York), fin (segundos) }, o null.
export function ultimaSesionCerrada(res, ahoraSeg) {
  const tp = (res?.meta?.tradingPeriods || []).flat().filter(p => p && p.end > p.start && p.end + 3600 <= ahoraSeg)
  if (!tp.length) return null
  const p = tp.reduce((a, b) => (b.end > a.end ? b : a))
  const zona = res.meta.exchangeTimezoneName || 'America/New_York'
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(p.start * 1000))
  return { fecha, fin: p.end }
}
