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

// ── Para el GRÁFICO (parte 3, §412) ──────────────────────────────────────────────────────────────────
// Una vela del gráfico de horas: { t (segundos UTC del inicio), open, high, low, close, volume, enCurso? }.

// Las velas de una respuesta de Yahoo para el gráfico: las cerradas (las de filasDeYahoo) y, si la sesión sigue, la EN CURSO
// (la última dentro del horario que aún no ha cerrado), marcada enCurso: true.
export function velasGraficoDeYahoo(res, intervalo, ahoraSeg) {
  const cerradas = filasDeYahoo(res, intervalo, ahoraSeg).map(f => ({ t: Date.parse(f.ts) / 1000, open: f.open, high: f.high, low: f.low, close: f.close, volume: f.volumen ?? 0 }))
  const t = res?.timestamp || [], q = res?.indicators?.quote?.[0] || {}, h = horarioDe(res?.meta), dur = DURACION[intervalo]
  for (let i = t.length - 1; i >= 0; i--) {
    const s = t[i]
    if (s + dur <= ahoraSeg) break                     // ya cerrada: está en «cerradas»
    if (s > ahoraSeg || !dentroDeHorario(s, h)) continue
    const o = q.open?.[i], hi = q.high?.[i], lo = q.low?.[i], c = q.close?.[i]
    if (![o, hi, lo, c].every(x => typeof x === 'number' && Number.isFinite(x))) continue
    if (cerradas.length && cerradas[cerradas.length - 1].t >= s) break
    cerradas.push({ t: s, open: o, high: hi, low: lo, close: c, volume: Number.isFinite(q.volume?.[i]) ? q.volume[i] : 0, enCurso: true })
    break
  }
  return cerradas
}

// Lo guardado (leer_velas_intradia: { ts: [...], open, … }) como velas del gráfico.
export function velasDeCache(j) {
  const ts = j?.ts || []
  return ts.map((t, i) => ({ t: Number(t), open: j.open[i], high: j.high[i], low: j.low[i], close: j.close[i], volume: j.volumen?.[i] ?? 0 }))
}

// Junta dos listas por t (manda la segunda: lo último de Yahoo sobre lo guardado) y ordena.
export function juntaVelas(guardadas, nuevas) {
  const m = new Map()
  for (const v of guardadas || []) m.set(v.t, v)
  for (const v of nuevas || []) m.set(v.t, v)
  return [...m.keys()].sort((a, b) => a - b).map(k => m.get(k))
}

// Velas de 4 HORAS a partir de las de 1 hora, como TradingView: cada sesión en tramos de 4 horas desde su apertura (en Nueva York,
// 9:30–13:30 y 13:30–16:00 = 15:30–19:30 y 19:30–22:00 en España). La sesión de una vela es su día en la hora de la bolsa (zona) y su
// apertura, la de la primera vela de ese día. Sin zona (cripto, abierta todo el día), tramos de 4 horas en UTC (0, 4, 8…).
// open de la primera, high el máximo, low el mínimo, close de la última, volumen la suma; t = el inicio de su primera vela.
// enCurso si lo está alguna de sus velas.
export function juntar4h(velas1h, zona = null) {
  const out = []
  const fmt = zona ? new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : null
  const local = (s) => { const p = fmt.formatToParts(new Date(s * 1000)), v = (k) => p.find(x => x.type === k)?.value; return { dia: `${v('year')}-${v('month')}-${v('day')}`, min: Number(v('hour')) * 60 + Number(v('minute')) } }
  let dia = null, apertura = 0, clave = null, actual = null
  for (const b of velas1h || []) {
    let k
    if (fmt) {
      const l = local(b.t)
      if (l.dia !== dia) { dia = l.dia; apertura = l.min }
      k = `${l.dia}|${Math.floor((l.min - apertura) / 240)}`
    } else k = String(Math.floor(b.t / 14400))
    if (k !== clave) {
      if (actual) out.push(actual)
      clave = k
      actual = { t: b.t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }
    } else {
      actual.high = Math.max(actual.high, b.high); actual.low = Math.min(actual.low, b.low); actual.close = b.close; actual.volume += b.volume || 0
    }
    if (b.enCurso) actual.enCurso = true
  }
  if (actual) out.push(actual)
  return out
}

// Velas MENSUALES a partir de las diarias ({ date: 'AAAA-MM-DD', open, high, low, close, volume, enCurso? }), como las semanales:
// date = el primer día del mes con sesión; enCurso si lo está alguna de sus diarias o si es el mes de hoy y aún no ha acabado
// (opciones.mesEnCurso(fechaPrimerDia) → true/false; por defecto, solo por las diarias).
export function mensualesDesdeDiarias(diarias, opciones = {}) {
  const out = []
  let actual = null, mes = null
  for (const b of diarias || []) {
    if (!b || b.close == null || isNaN(b.close)) continue
    const m = String(b.date).slice(0, 7)
    if (m !== mes) {
      if (actual) out.push(actual)
      mes = m
      actual = { date: b.date, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0, sesiones: 1 }
    } else {
      actual.high = Math.max(actual.high, b.high); actual.low = Math.min(actual.low, b.low); actual.close = b.close
      actual.volume += b.volume || 0; actual.sesiones++
    }
    if (b.enCurso) actual.enCurso = true
  }
  if (actual) out.push(actual)
  if (out.length && typeof opciones.mesEnCurso === 'function' && opciones.mesEnCurso(out[out.length - 1].date)) out[out.length - 1].enCurso = true
  return out
}

// El desfase de la hora de España (o de la zona que se pida) con UTC en un instante, en segundos (3600 en invierno, 7200 en verano).
// El gráfico pinta en UTC: para ver la hora de España se le pasa t + desfase (como hace TradingView con su zona horaria).
export function desfaseZona(seg, zona = 'Europe/Madrid') {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(seg * 1000))
  const v = (k) => Number(p.find(x => x.type === k)?.value)
  return (Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) / 1000) - Math.floor(seg)
}

// §413: las velas que el gráfico grande enseña al elegir 15m, 1h, 4h o M. Con hora: fecha = segundos UTC + desfase de la hora de
// España (el gráfico pinta en UTC y así lee la hora de aquí); el desfase solo cambia a la 1:00 UTC de los días del cambio de hora,
// así que se calcula una vez por día y tramo (antes / después de la 1:00 UTC). Sin fechas repetidas ni hacia atrás.
// Mensuales: con las diarias de /api/velas (mensualesDesdeDiarias), fecha = la primera sesión del mes.
export function velasParaVer(velas, intervalo, zona = 'Europe/Madrid') {
  if (intervalo === 'mensual') return mensualesDesdeDiarias(velas)
  const cache = new Map(), out = []
  for (const v of velas || []) {
    if (!v || v.close == null || isNaN(v.close) || !Number.isFinite(v.t)) continue
    const k = Math.floor(v.t / 86400) * 2 + ((((v.t % 86400) + 86400) % 86400) >= 3600 ? 1 : 0)
    let d = cache.get(k)
    if (d == null) { d = desfaseZona(v.t, zona); cache.set(k, d) }
    const date = v.t + d
    if (out.length && date <= out[out.length - 1].date) continue
    out.push({ date, open: v.open, high: v.high, low: v.low, close: v.close, volume: v.volume || 0, ...(v.enCurso ? { enCurso: true } : {}) })
  }
  return out
}
