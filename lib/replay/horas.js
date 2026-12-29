// lib/replay/horas.js — el Replay con velas de 15 minutos, 1 hora, 4 horas y mensuales (docs/builder.md §416). PURO.
//
// FECHAS. En el Replay una vela con hora lleva la fecha como texto 'AAAA-MM-DDTHH:MM' (hora de España), así se ordena, se compara y se
// guarda igual que las diarias ('AAAA-MM-DD'). El gráfico quiere segundos: paraGrafico() las cambia solo al pintar. Las mensuales
// llevan 'AAAA-MM-DD' (la primera sesión del mes), como en el gráfico.
//
// QUÉ SE SABE EN CADA VELA. Con velas de horas se puede mirar también una condición en velas DIARIAS o SEMANALES: vale la última
// sesión ya CERRADA al cierre de esa vela. Ej.: a las 16:30 del martes, la del lunes; en la última vela del martes, la del martes.
import { velasParaVer, mensualesDesdeDiarias } from '../velasHoras'
import { serieFila } from '../planes/pesos'
import { alineaReferencia } from '../condiciones/nucleo'
import { graficoIndicadores, defDeFilas } from '../indicadoresGrafico'

export const DE_VER = Object.freeze(['15m', '1h', '4h', 'mensual'])
export const esDeVer = (iv) => DE_VER.includes(iv)
export const NOMBRE_VELAS = Object.freeze({ diario: 'diarias', semanal: 'semanales', mensual: 'mensuales', '15m': 'de 15 minutos', '1h': 'de 1 hora', '4h': 'de 4 horas' })
export const conHora = (f) => typeof f === 'string' && f.length > 10 && f[10] === 'T'

export const aTexto = (seg) => new Date(seg * 1000).toISOString().slice(0, 16)
export const aSegundos = (f) => (conHora(f) ? Date.parse(f + ':00Z') / 1000 : f)

// La historia del Replay con lo que da /api/velas-horas (o, en mensuales, las diarias de /api/velas): solo velas CERRADAS.
// hoyMes ('AAAA-MM'): el mes en curso no cuenta.
export function historiaVer(velas, iv, hoyMes = new Date().toISOString().slice(0, 7)) {
  if (iv === 'mensual') return mensualesDesdeDiarias((velas || []).filter(v => v && !v.enCurso), { mesEnCurso: (f) => f.slice(0, 7) >= hoyMes }).filter(v => !v.enCurso)
  return velasParaVer(velas, iv).filter(v => !v.enCurso).map(v => ({ ...v, date: aTexto(v.date) }))
}

// Para cada vela, la última sesión ya cerrada cuando ella cierra ('AAAA-MM-DD'; sirve para comparar, puede no ser día de bolsa).
export function diasConocidos(velas) {
  const vs = velas || []
  return vs.map((v, i) => {
    if (!conHora(v.date)) return v.date.slice(0, 8) + '31'                                  // mensual: el mes entero
    const dia = v.date.slice(0, 10), sig = vs[i + 1]
    return !sig || sig.date.slice(0, 10) !== dia ? dia : diaAntes(dia)
  })
}
const diaAntes = (d) => new Date(Date.parse(d + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10)

// Cómo se mira cada fila en un Replay con estas velas: «diarias» = las del Replay (como en el semanal); «dias» = velas diarias de
// verdad; «semanales» = semanas hechas con las diarias. ctx = { velas (las del Replay, todas), graf(q), dias(q) }.
export function serieDeVer({ velas, graf, dias }) {
  const con = diasConocidos(velas), porFecha = new Map(velas.map((v, i) => [v.date, con[i]]))
  return (f, fechas) => {
    if (f.velas !== 'dias' && f.velas !== 'semanales') return serieFila(f, graf, fechas)
    return serieFila(f, (q) => dias(q) || [], fechas.map(x => porFecha.get(x) || x.slice(0, 10)))
  }
}

// Las medias (y demás) de las filas que miran velas DIARIAS, puestas en las velas que ya se ven (sin futuro: cada una lleva lo de su
// última sesión cerrada). todas = las velas del Replay hasta el final (para saber cuál es la última de su día).
export function graficoDias(filas, bars, simbolo, diarias, todas) {
  const fs = (filas || []).filter(f => (f.quien === simbolo || f.quien === 'valor') && f.velas === 'dias')
  if (!fs.length || !bars?.length || !diarias?.length) return null
  const con = diasConocidos(todas).slice(0, bars.length), dias = diarias.filter(v => !v.enCurso && v.date <= con[con.length - 1])
  if (!dias.length) return null
  const g = graficoIndicadores(defDeFilas(fs), dias, {})
  if (!g) return null
  const fd = dias.map(v => v.date)
  return { ...g, series: (g.series || []).filter(s => Array.isArray(s.valores)).map(s => ({ ...s, clave: `${s.clave}_dias`, nombre: `${s.nombre} (diarias)`, valores: alineaReferencia(con, fd, s.valores) })) }
}

// Si se pide un día anterior a los datos: 100 velas después de la primera (o un tercio), para empezar con algo de historia a la vista.
export const inicioConHistoria = (velas) => velas[Math.max(1, Math.min(100, Math.floor(velas.length / 3)))].date
// La primera vela de ese día (o del siguiente con bolsa), sin ser la última de todas.
export function velaDelDia(velas, dia) {
  if (!Array.isArray(velas) || velas.length < 3 || !dia) return null
  if (dia < velas[0].date.slice(0, 10)) return inicioConHistoria(velas)
  let i = velas.findIndex(v => v.date >= dia)
  if (i < 0) i = velas.length - 2
  return velas[Math.min(Math.max(i, 1), velas.length - 2)].date
}
// La vela de hace N días (naturales) desde la última.
export function velaHaceDias(velas, n) {
  if (!Array.isArray(velas) || velas.length < 3) return null
  return velaDelDia(velas, new Date(Date.parse(velas[velas.length - 1].date.slice(0, 10) + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10))
}
export const diasCargados = (velas) => (Array.isArray(velas) && velas.length > 1 ? (Date.parse(velas[velas.length - 1].date.slice(0, 10)) - Date.parse(velas[0].date.slice(0, 10))) / 864e5 : 0)

// Cambiar de velas a mitad de Replay sin enseñar el futuro: la fecha con la que buscar la última vela YA CERRADA de las velas nuevas
// (`a`), estando en la vela `fecha` de unas velas `de`. todas = las velas del Replay de ahora.
export function fechaAlCambiar(fecha, de, a, todas) {
  if (!esDeVer(de) && !esDeVer(a)) return fecha                                             // D ↔ W: lo de siempre (§263)
  let dia = null
  if (esDeVer(de)) { const i = (todas || []).findIndex(v => v.date === fecha); dia = i >= 0 ? diasConocidos(todas)[i] : fecha.slice(0, 10) }
  else dia = de === 'semanal' ? mas(fecha, 4) : fecha
  if (a === 'mensual') return finDeMes(dia) ? dia : dia.slice(0, 8) + '00'                  // el mes sin acabar no se ve
  if (a === 'semanal') return mas(dia, -4)                                                  // la semana (su lunes) cuyo viernes ya pasó
  if (a === 'diario') return dia
  // De horas a horas, la misma hora: una vela que empieza después no se ve, y la que empezaba antes pero cierra después, tampoco.
  // Ej.: en la de 1 h de las 17:30 (cierra a las 18:30), con 15 min se llega a la de las 18:15. Si era la última del día, el día entero.
  if (conHora(fecha) && dia < fecha.slice(0, 10)) return aTexto(aSegundos(fecha) + (MIN[de] - MIN[a]) * 60)
  return dia + 'T23:59'
}
const MIN = { '15m': 15, '1h': 60, '4h': 240 }
const valida = (d) => { const x = new Date(d + 'T12:00:00Z'); return !isNaN(x.getTime()) && x.toISOString().slice(0, 10) === d }
const mas = (d, n) => { let x = d; while (!valida(x) && Number(x.slice(8)) > 28) x = x.slice(0, 8) + String(Number(x.slice(8)) - 1).padStart(2, '0'); return new Date(Date.parse(x + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10) }
const finDeMes = (d) => !valida(d) || mas(d, 1).slice(0, 7) !== d.slice(0, 7)

// Lo que recibe el gráfico: las fechas con hora, en segundos. Con velas de días devuelve lo mismo que entra.
export const velasGrafico = (vs) => (vs?.length && conHora(vs[0].date) ? vs.map(v => ({ ...v, date: aSegundos(v.date) })) : vs)
const cambia = (l, campos) => (Array.isArray(l) && l.length ? l.map(x => { const y = { ...x }; for (const c of campos) if (conHora(y[c])) y[c] = aSegundos(y[c]); return y }) : l)
export const tradesGrafico = (l) => cambia(l, ['entryDate', 'exitDate'])
export const marcasGrafico = (l) => cambia(l, ['date'])
export const cajasGrafico = (l) => cambia(l, ['desde', 'hasta'])
// §479: una curva { fecha, valor } como la quiere EquityChart ({ date, value }; con hora, en segundos).
export const curvaGrafico = (l) => cambia((l || []).filter(x => x && Number.isFinite(x.valor)).map(x => ({ date: x.fecha, value: x.valor })), ['date'])
