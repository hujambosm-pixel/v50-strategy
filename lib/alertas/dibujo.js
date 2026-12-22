// lib/alertas/dibujo.js — la alerta «toca un dibujo» (docs/builder.md §388). PURO.
//
// Es una alerta «Toca el precio» (tipo 'toca') o «Cierra por encima / por debajo» (tipo 'cierra', §390), sin cambios en la base, que
// además lleva en su regla el dibujo que sigue:
//   toca:   regla { nivel, sentido, dibujo: id, firma, movida? } — basta con que el máximo o el mínimo del día toque la línea.
//   cierra: regla { nivel, lado, dibujo: id, firma, espera? }   — solo cuenta el cierre del día al otro lado de la línea (ruptura).   firma = los puntos del dibujo cuando se fijó el sentido (si cambian, se ha
//   movido); movida = el instante en que el comprobador vio que se había movido (ese día solo cuenta el precio de ahora).
// Vale para la línea de tendencia, la que se alarga a la derecha (rayo) y la horizontal. Las inclinadas cuentan ALARGADAS a los dos
// lados (la alerta mira dónde está la recta HOY, aunque hoy quede más allá de sus dos puntos).
// En cada pasada el comprobador lee el dibujo y pone en nivel el precio de la recta en la vela de hoy:
//   · si el dibujo ya no está → la alerta se apaga sin saltar;
//   · «cierra» que se mueve (§422): el lado NO cambia nunca solo (lo decide el usuario en la ventana). Si con la línea en su sitio nuevo
//     el cierre de la sesión anterior ya estaba a ese lado, espera (regla.espera) a que un cierre vuelva al otro lado y la rompa de nuevo.
//   · «toca» que se ha movido (firma distinta) → el sentido se vuelve a decidir con el precio de ahora y ese día solo cuenta el precio de
//     ahora (como una alerta recién creada: lo que pasó antes en el día no la hace saltar).
import { escala, indiceDeFecha, precioEnRecta } from '../dibujos/geometria'
import { sentidoToca, diaNY, yaPasado, conEspera } from './motor'

export const DIBUJOS_CON_ALERTA = Object.freeze(['tendencia', 'rayo', 'horizontal'])
export const conAlerta = (d) => !!d && DIBUJOS_CON_ALERTA.includes(d.tipo)
export const esAlertaDibujo = (a) => (a?.tipo === 'toca' || a?.tipo === 'cierra') && a?.regla?.dibujo != null
// Para «cierra»: si la línea está por encima del precio de ahora, la ruptura es cerrar POR ENCIMA; si está por debajo, POR DEBAJO.
export const ladoDibujo = (nivel, ahora) => (Number.isFinite(nivel) && Number.isFinite(ahora) ? (nivel >= ahora ? 'encima' : 'debajo') : null)
export const firmaDibujo = (d) => JSON.stringify((d?.puntos || []).map(p => [p.fecha, p.precio]))

// El precio del dibujo en la vela `fecha`. fechas = las de las velas diarias (en orden). null si no se puede.
export function nivelDeDibujo(d, fechas, fecha) {
  if (!conAlerta(d)) return null
  if (d.tipo === 'horizontal') return d.puntos?.[0]?.precio ?? null
  if (!fechas?.length || !fecha) return null
  const esc = escala(fechas)   // diarias en el comprobador; en el gráfico semanal, el lunes de la semana (solo para proponer el nivel)
  const [a, b] = d.puntos.map(p => ({ i: indiceDeFecha(esc, p.fecha), p: p.precio }))
  const i = indiceDeFecha(esc, fecha)
  if (![a?.i, b?.i, i].every(Number.isFinite)) return null
  const n = precioEnRecta(a, b, i)
  return Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null
}

// La alerta nueva para la ventana, ya rellena: «toca» en el precio de la línea hoy, «una vez». §418: velas = las de horas del gráfico
// donde se pulsa la 🔔 ('15m' | '1h' | '4h'); sin ellas, diarias.
export function alertaDeDibujo(simbolo, d, fechas, ahora, tipo = 'toca', velas = null) {
  const fecha = fechas?.[fechas.length - 1]
  const nivel = nivelDeDibujo(d, fechas, fecha)
  const regla = tipo === 'cierra' ? { nivel, lado: ladoDibujo(nivel, ahora) || 'encima', dibujo: d.id, firma: firmaDibujo(d) } : { nivel, sentido: sentidoToca(nivel, ahora) || 'sube', dibujo: d.id, firma: firmaDibujo(d) }
  if (velas) regla.velas = velas
  return { simbolo: String(simbolo || '').toUpperCase(), tipo, regla,
    despues: velas === '15m' ? 'una_al_dia' : 'una_vez', activa: true, caduca: null, nota: null }
}

// En la ventana: la misma línea, avisando de otra forma (toca ↔ cierra). ahora = el precio de ahora; lado = el elegido para «cierra».
export function cambiaFormaDibujo(a, tipo, ahora, lado = null) {
  const { nivel, dibujo, firma, velas } = a.regla || {}, v = velas ? { velas } : {}
  const l = lado || ladoDibujo(nivel, ahora) || 'encima'
  return { ...a, tipo, regla: tipo === 'cierra' ? { nivel, lado: l, dibujo, firma, ...(yaPasado(l, ahora, nivel) ? { espera: true } : {}), ...v } : { nivel, sentido: sentidoToca(nivel, ahora) || 'sube', dibujo, firma, ...v } }
}

// Lo que hace el comprobador con una alerta de dibujo en una pasada → { apagar } | { alerta (para el motor), cambios (para la base) }.
// dibujos = los del valor (de dibujos_grafico); fechas = las de las velas diarias hasta hoy; fecha = la de hoy; ahora = el precio de ahora;
// cierreAyer = el cierre de la sesión anterior (sin él, el precio de ahora).
export function preparaAlertaDibujo(a, dibujos, fechas, fecha, ahora, instante, cierreAyer = null) {
  const d = (dibujos || []).find(x => x.id === a.regla.dibujo)
  if (!conAlerta(d)) return { apagar: true }
  const nivel = nivelDeDibujo(d, fechas, fecha)
  if (!(Number.isFinite(nivel) && nivel > 0)) return { alerta: null, cambios: {} }
  const firma = firmaDibujo(d), movido = firma !== a.regla.firma
  const nivelAyer = nivelDeDibujo(d, fechas, fechas[fechas.indexOf(fecha) - 1]) ?? nivel
  const regla = a.tipo === 'cierra'
    ? conEspera({ ...a.regla, nivel, firma, ...(movido ? { espera: true } : {}) }, cierreAyer ?? ahora, nivelAyer)
    : { ...a.regla, nivel, firma, sentido: movido ? (sentidoToca(nivel, ahora) || a.regla.sentido) : a.regla.sentido, ...(movido ? { movida: new Date(instante).toISOString() } : {}) }
  const cambia = movido || !!regla.espera !== !!a.regla.espera || Math.abs(nivel - (a.regla.nivel ?? NaN)) > 1e-9 || !Number.isFinite(a.regla.nivel)
  // El día en que se movió cuenta como el de creación (para el motor: solo el precio de ahora).
  const hoyMovida = regla.movida && diaNY(regla.movida) >= fecha
  return { alerta: { ...a, regla, ...(hoyMovida ? { creada: regla.movida } : {}) }, cambios: cambia ? { regla } : {} }
}
