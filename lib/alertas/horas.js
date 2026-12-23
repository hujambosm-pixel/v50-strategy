// lib/alertas/horas.js — las alertas con velas de 15 MINUTOS, 1 HORA y 4 HORAS (docs/builder.md §418; boceto bocetos/alertas-horas.html,
// aceptado por Sergi el 22/12). PURO: no lee la base ni Yahoo. Lo usa scripts/alertas/comprobador.js en cada pasada (cada 5 minutos).
//
// QUÉ ALERTAS: «Cierra por encima / por debajo», «Señal de una estrategia» y las de un dibujo («toca» o «cierra») con regla.velas de
// horas, y «Condición del catálogo» con alguna fila de horas (f.velas). Las demás siguen en lib/alertas/motor.js, sin cambios.
//
// CUÁNDO SE MIRA: cada vela, una vez, cuando ha CERRADO (la última de la sesión cierra con la bolsa: la de 1 h de las 21:30, a las 22:00).
//   En cada pasada se miran, en orden, las velas de la sesión de hoy que cerraron desde la última que se miró (o desde que la alerta se
//   creó o se cambió): así, si el PC estuvo apagado un rato, no se pierden. Las de días anteriores no.
//   Ej.: alerta «cierra por encima de 100» en 1 h. Cierres 16:30 → 99,5; 17:30 → 99,7; 18:30 → 100,6: salta con la vela de 17:30 a 18:30.
//   Solo «toca un dibujo» mira además la vela en curso (tocar es tocar).
// CONDICIONES CON VELAS MEZCLADAS: se miran al cierre de las más pequeñas; las demás filas valen lo de su última vela ya cerrada
//   (diarias: hasta que cierra el día, las de ayer), como en el Replay con velas de horas (§416).
import { desfaseZona, juntar4h } from '../velasHoras'
import { serieFilas, serieFila } from '../planes/pesos'
import { senalDe } from '../screener/senales'
import { tickersDe } from '../fotoEstrategia'
import { VELAS_HORAS, esHoras, decide, diaNY, filasDe, fmt, sentidoToca, avisaDe, resultadoEstrategia, yaPasado, conEspera, fraseEstrategia } from './motor'
import { esAlertaDibujo, nivelDeDibujo, firmaDibujo, conAlerta } from './dibujo'

export const DUR = Object.freeze({ '15m': 900, '1h': 3600, '4h': 14400 })
export const BASE = Object.freeze({ '15m': '15m', '1h': '1h', '4h': '1h' })   // las de 4 h se juntan de las de 1 h
export const NOMBRE_CORTO = Object.freeze({ '15m': '15 min', '1h': '1 h', '4h': '4 h' })
export const MARGEN = 20   // segundos tras el cierre, para que Yahoo ya tenga la vela entera
// Si la pasada empieza justo al cerrar una vela (la tarea pasa a y cuarto en punto), cuántos segundos esperar para no dejarla para la
// siguiente, 5 minutos después. Todas cierran en un cuarto de hora exacto.
export const esperaCierre = (ahora) => { const r = ahora % 900; return r < MARGEN ? Math.ceil(MARGEN - r) : 0 }

// Las velas de horas de una alerta (las más pequeñas de sus filas), o null si no va con velas de horas.
export function velasAlerta(a) {
  if (!a || a.ambito === 'lista' || a.ambito === 'vista') return null
  const r = a.regla || {}
  if (a.tipo === 'condicion') return VELAS_HORAS.find(v => (r.filas || []).some(f => f?.velas === v)) || null
  if (a.tipo === 'cierra' || a.tipo === 'estrategia' || esAlertaDibujo(a)) return esHoras(r.velas) ? r.velas : null
  return null
}

// Lo que hace falta: [{ simbolo, base ('15m' | '1h'), historia }] y los símbolos que también necesitan velas diarias.
export function necesita(a, def = null) {
  const iv = velasAlerta(a), horas = [], diarias = []
  if (!iv) return { horas, diarias }
  const pon = (simbolo, v, historia) => { if (!horas.some(x => x.simbolo === simbolo && x.base === BASE[v])) horas.push({ simbolo, base: BASE[v], historia }); else if (historia) horas.find(x => x.simbolo === simbolo && x.base === BASE[v]).historia = true }
  pon(a.simbolo, iv, a.tipo !== 'cierra' || a.regla?.dibujo != null)
  if (a.tipo === 'condicion') for (const f of filasDe(a)) { if (esHoras(f.velas)) pon(f.quien, f.velas, true); else if (!diarias.includes(f.quien)) diarias.push(f.quien) }
  if (a.tipo === 'estrategia' && def) { try { for (const t of tickersDe(def)) pon(t, iv, true) } catch (_) {} }
  return { horas, diarias }
}

// Las velas de un símbolo preparadas para mirar alertas. brutas = [{ t (segundos UTC), open, high, low, close, volume }] de 15 min o 1 h,
// con la que está en curso al final. sesion = { start, end } de hoy (segundos) o null (cripto: abierta todo el día); zona = la de su bolsa.
// → [{ t, fin, date ('AAAA-MM-DDTHH:MM', hora de España), open, high, low, close, volume, cerrada, hoy, ultima }]
//   fin = cuándo cierra; hoy = de la sesión de hoy; ultima = la última de su día (con ella se conoce la vela diaria de ese día).
export function preparaVelas(brutas, iv, { sesion = null, zona = null, ahora }) {
  const vs = iv === '4h' ? juntar4h(brutas, sesion ? zona : null) : (brutas || []), dur = DUR[iv], desfases = new Map()
  const out = []
  for (const v of vs) {
    if (!v || ![v.open, v.high, v.low, v.close].every(Number.isFinite)) continue
    const hoy = sesion ? v.t >= sesion.start && v.t < sesion.end : v.t >= ahora - 86400
    const fin = sesion && hoy ? Math.min(v.t + dur, sesion.end) : v.t + dur
    const k = Math.floor(v.t / 3600)
    if (!desfases.has(k)) desfases.set(k, desfaseZona(v.t))
    const date = new Date((v.t + desfases.get(k)) * 1000).toISOString().slice(0, 16)
    out.push({ t: v.t, fin, date, open: v.open, high: v.high, low: v.low, close: v.close, volume: v.volume || 0, cerrada: fin + MARGEN <= ahora, hoy })
  }
  out.forEach((v, i) => { const sig = out[i + 1]; v.ultima = sig ? sig.date.slice(0, 10) !== v.date.slice(0, 10) : !!sesion && (v.hoy ? v.fin === sesion.end : true) })
  return out
}

const diaAntes = (d) => new Date(Date.parse(d + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10)
const segundos = (date) => Date.parse(date + ':00Z') / 1000

// ¿Se cumple en la vela k? ctx: { velas (las de la alerta, preparadas), horasDe(símbolo, velas) → preparadas | null, diariasDe(símbolo),
//   estrategia: { name, definition, params } | null, dibujo, desde (segundos: lo que pasó antes no cuenta) } → como seCumple del motor.
export function seCumpleHoras(a, k, ctx) {
  const v = ctx.velas[k], r = a.regla || {}, no = (motivo) => ({ cumple: null, motivo })
  if (!v) return no('falta la vela')
  const nivel = r.dibujo != null ? nivelEnVela(ctx.dibujo, ctx.velas, k) : r.nivel
  if (a.tipo === 'cierra') {
    if (!(nivel > 0)) return no('la línea no tiene precio')
    const si = yaPasado(r.lado, v.close, nivel)
    if (si && r.espera) return { cumple: false, nivel }
    return si ? { cumple: true, precio: v.close, nivel } : { cumple: false, nivel }
  }
  if (a.tipo === 'toca') {
    if (!(nivel > 0)) return no('la línea no tiene precio')
    const parcial = v.t < (ctx.desde ?? -Infinity)   // la vela en que se creó: solo cuenta el precio de ahora (el último)
    const sube = r.sentido !== 'baja', p = parcial ? v.close : sube ? v.high : v.low
    if (sube ? p < nivel : p > nivel) return { cumple: false, nivel }
    return { cumple: true, nivel, precio: parcial ? v.close : (sube ? v.open > nivel : v.open < nivel) ? v.open : nivel }
  }
  if (a.tipo === 'condicion') {
    const dia = v.ultima ? v.date.slice(0, 10) : diaAntes(v.date.slice(0, 10))
    let falta = null
    const serieDe = (f) => {
      if (!esHoras(f.velas)) {
        const d = ctx.diariasDe(f.quien)
        if (!d?.length || (v.ultima && d[d.length - 1].date < dia)) { falta = f.quien; return [null] }
        return serieFila(f, () => d, [dia])
      }
      const vs = (ctx.horasDe(f.quien, f.velas) || []).filter(x => x.fin <= v.fin && x.cerrada)
      // Otro símbolo que aún no tiene la vela de este momento (Yahoo se retrasa): se deja para la próxima pasada.
      if (!vs.length || (f.velas === velasAlerta(a) && vs[vs.length - 1].fin < v.fin)) { falta = f.quien; return [null] }
      return serieFila({ ...f, velas: 'diarias' }, () => vs, [vs[vs.length - 1].date])
    }
    const si = serieFilas(filasDe(a), null, [v.date], serieDe)[0] === true
    if (falta) return no(`faltan las velas de ${falta}`)
    return si ? { cumple: true, precio: v.close } : { cumple: false }
  }
  if (a.tipo === 'estrategia') {
    const e = ctx.estrategia
    if (!e) return no('la estrategia ya no existe')
    const p = typeof e.params === 'string' ? JSON.parse(e.params || '{}') : (e.params || {}), refs = {}
    let ts = []
    try { ts = tickersDe(e.definition) } catch (_) {}
    for (const t of ts) refs[t] = (ctx.horasDe(t, r.velas) || []).filter(x => x.cerrada)
    const s = senalDe({ def: e.definition, params: p, velas: ctx.velas.slice(0, k + 1), referencias: refs, conSalida: avisaDe(r) !== 'entrada' })
    if (!s) return no('faltan las velas')
    if (s.error) return no(s.error)
    return resultadoEstrategia(r, s, { entra: s.hace === 0, cierre: v.close, nombre: e.name, clave: v.date })
  }
  return no('esta alerta no va con velas de horas')
}

// El precio de la línea en la vela k (alargada a los dos lados, como en el gráfico con esas velas).
export function nivelEnVela(dibujo, velas, k) {
  if (!conAlerta(dibujo) || !velas[k]) return null
  const fechas = velas.map(x => segundos(x.date))
  return nivelDeDibujo(dibujo, fechas, fechas[k])
}

// Lo que identifica a la alerta tal como está: si cambia, se empieza a mirar desde el cambio (el precio de una línea no cuenta).
export const huellaAlerta = (a) => { const { nivel, movida, espera, ultimaSalida, ...r } = a.regla || {}; return JSON.stringify([a.tipo, r.dibujo != null ? r : { ...r, nivel }]) }

// Una PASADA de una alerta con velas de horas. estado = lo de la pasada anterior ({ huella, visto }) o null; ahora = segundos.
// ctx como arriba, con dibujos (los del valor) en vez de dibujo, y zona.
// → { saltos: [{ precio, vela, resultado, regla }], cambios (para la base), estado (para la próxima), motivo? }
export function pasadaHoras(alerta, ctx, estado, ahora) {
  let a = { ...alerta }
  const cambios = {}, saltos = [], zona = ctx.zona || 'America/New_York', iso = new Date(ahora * 1000).toISOString()
  const pon = (c) => { a = { ...a, ...c }; Object.assign(cambios, c) }
  const fin = (motivo, visto) => ({ saltos, cambios, estado: { huella: huellaAlerta(a), visto }, ...(motivo ? { motivo } : {}) })
  const creada = Math.max(...[a.creada, a.actualizada].map(x => (x ? Date.parse(x) / 1000 : 0)).filter(Number.isFinite), 0)
  let visto = estado && estado.huella === huellaAlerta(a) ? estado.visto : creada
  if (a.caduca && diaNY(ahora * 1000, zona) > a.caduca) { pon({ activa: false }); return fin('caducada', visto) }
  const vs = ctx.velas || []
  if (!vs.length) return fin('faltan las velas', visto)
  const ult = vs.length - 1
  let dibujo = null
  if (a.regla?.dibujo != null) {
    dibujo = (ctx.dibujos || []).find(d => d.id === a.regla.dibujo)
    if (!conAlerta(dibujo)) { pon({ activa: false }); return fin('la línea ya no está, se apaga', visto) }
    const nivel = nivelEnVela(dibujo, vs, ult), firma = firmaDibujo(dibujo), movida = firma !== a.regla.firma, precio = vs[ult].close
    if (!(nivel > 0)) return fin('la línea no tiene precio ahora', visto)
    if (movida || Math.abs(nivel - (a.regla.nivel ?? NaN)) > 1e-9 || !Number.isFinite(a.regla.nivel)) {
      pon({ regla: { ...a.regla, nivel, firma, ...(movida ? a.tipo === 'cierra' ? { espera: true } : { sentido: sentidoToca(nivel, precio) || a.regla.sentido } : {}) } })
    }
    if (movida) visto = ahora
  }
  // §422: «espera» (la línea se puso donde el precio ya estaba a ese lado): hasta que cierre una vela al otro lado. Antes de cada vela se
  // mira el cierre de la anterior.
  const ponEspera = (k) => {
    if (a.tipo !== 'cierra' || !a.regla?.espera || k < 0) return
    const r = conEspera(a.regla, vs[k].close, dibujo ? nivelEnVela(dibujo, vs, k) : a.regla.nivel)
    if (!r.espera) pon({ regla: r })
  }
  ponEspera(vs.findLastIndex(v => v.cerrada && v.fin <= Math.max(visto, vs[0].fin)))
  const c = { ...ctx, dibujo, desde: visto }
  const mira = (k) => {
    const v = vs[k], res = seCumpleHoras(a, k, c)
    const d = decide(a, res, { fecha: diaNY(v.t * 1000, zona), zona }, iso)
    if (Object.keys(d.cambios).length) pon(d.cambios)
    if (d.salta) saltos.push({ precio: d.precio ?? null, vela: v, resultado: d.resultado || res, regla: a.regla })
    return res
  }
  for (let k = 0; k <= ult && a.activa !== false; k++) {
    const v = vs[k]
    if (!v.hoy || !v.cerrada || v.fin <= visto) continue
    ponEspera(k - 1)
    const res = mira(k)
    if (res.cumple == null) return fin(res.motivo, visto)   // no se sabe: se vuelve a intentar en la próxima pasada
    visto = v.fin
  }
  // «Toca un dibujo» mira también la vela en curso (no se da por vista).
  if (a.activa !== false && a.tipo === 'toca' && vs[ult].hoy && !vs[ult].cerrada) mira(ult)
  return fin(null, visto)
}

// ── El texto del aviso ──
const hhmm = (seg) => { const d = new Date((seg + desfaseZona(seg)) * 1000).toISOString(); return d.slice(11, 16) }
// → { titulo, texto }. Ej.: «ACME cerró por encima de 100,00 (1 h)» · «Vela de 17:30 a 18:30 · cierre 100,60».
export function fraseSaltoHoras(a, salto) {
  const v = salto.vela, r = salto.regla || a.regla || {}, res = salto.resultado || {}, iv = NOMBRE_CORTO[velasAlerta(a)] || ''
  const tramo = `Vela de ${hhmm(v.t)} a ${hhmm(v.fin)}`, linea = `tu línea (${fmt(res.nivel)})`
  if (a.tipo === 'toca') return { titulo: `${a.simbolo} tocó ${linea} (${iv})`, texto: `${tramo} · ${r.sentido === 'baja' ? 'mínimo' : 'máximo'} ${fmt(r.sentido === 'baja' ? v.low : v.high)}` }
  if (a.tipo === 'cierra') return { titulo: `${a.simbolo} cerró por ${r.lado === 'debajo' ? 'debajo' : 'encima'} de ${r.dibujo != null ? linea : fmt(r.nivel)} (${iv})`, texto: `${tramo} · cierre ${fmt(v.close)}` }
  if (a.tipo === 'estrategia') return fraseEstrategia(a.simbolo, res.nombre || r.nombre || 'tu estrategia', res, { cola: ` (${iv})`, al: tramo, dentro: tramo, cierre: res.tipoSenal === 'nivel' ? null : v.close, separa: ' · ' })
  return { titulo: `${a.simbolo}: se cumple tu condición (${iv})`, texto: `${tramo} · cierre ${fmt(v.close)}` }
}
