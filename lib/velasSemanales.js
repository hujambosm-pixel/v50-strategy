// lib/velasSemanales.js — las velas semanales se CONSTRUYEN a partir de las diarias.
//
// POR QUÉ. Yahoo, con interval=1wk, devuelve DOS velas para la última semana: la del lunes, agregada,
// y otra fechada en el último día negociado que contiene solo ese día. Comprobado en los tres símbolos
// de referencia: 1.045 velas semanales, de las que `2026-09-28` aparece dos veces —una fechada en su
// lunes y otra en el viernes `2026-10-02`, con otro open y otro low—. El motor tomaba la segunda como
// una semana más, así que la última «semana» del histórico era en realidad un día, y la decisión del
// bucle para la última barra se tomaba con la vela del lunes de LA MISMA semana. Era el único salto
// distinto de 7 días en toda la serie.
//
// Construyéndolas desde las diarias no hay duplicados posibles: una semana es una clave, y la clave es
// su lunes. De paso se gana que el open, el high, el low, el close y el volumen de cada semana salen de
// los mismos datos que el backtest diario, así que las dos temporalidades dejan de poder divergir.
//
// COMPROBADO contra las semanales de Yahoo en todo el histórico disponible (20 años, ^GSPC, AAPL y
// NVDA): 1.043 de 1.043 semanas cerradas coinciden en open, high, low y close. La única diferencia está
// en la PRIMERA semana de la serie, y no es un fallo: la serie diaria empieza un martes, así que a esa
// semana le faltan los días anteriores al inicio de la descarga y su open es el del martes. Yahoo, que
// ve más historia, usa el del lunes. Se resuelve solo pidiendo un poco más de histórico diario del que
// se va a usar —datos.js ya pide `years + 1` y recorta después—, y en cualquier caso afecta a una sola
// semana, la más antigua de la descarga.
//
// NO hace falta descargar más histórico para cubrir el mismo rango: la diaria a 20 años son ~5.031
// velas y sigue siendo diaria (cero huecos de más de 5 días), así que el mismo rango de calendario
// cubre exactamente las mismas semanas.

// Lunes de la semana de una fecha, en UTC. Es la clave de agrupación y la fecha de la vela, igual que
// hace Yahoo: una semana se fecha en su lunes aunque el lunes sea festivo y no haya sesión.
export function lunesDeSemana(fecha) {
  const d = new Date(String(fecha).slice(0, 10) + 'T00:00:00Z')   // §416: también con hora
  if (isNaN(d.getTime())) return null
  const dow = d.getUTCDay()                 // 0 domingo … 6 sábado
  d.setUTCDate(d.getUTCDate() - (dow === 0 ? 6 : dow - 1))
  return d.toISOString().slice(0, 10)
}

// Agrega una serie diaria en semanas de lunes a viernes.
//   open    del primer día con sesión de la semana
//   high    el máximo de la semana
//   low     el mínimo de la semana
//   close   del último día con sesión
//   volume  la suma
//   date    el lunes de esa semana
// `sesiones` dice cuántos días la componen: una semana con menos de 5 es festiva, truncada por el
// principio de la descarga o la semana en curso. No se usa para decidir nada —eso sería cambiar el
// comportamiento de las estrategias—, pero queda ahí para quien lo necesite.
// `saltos` (§489): los huecos entre dos sesiones de la semana que dejan atrás un nivel que la semana aún no había tocado, para que una
// orden puesta en ese nivel se llene como en la realidad (precioAlSubir, precioAlBajar). Solo aparece en las semanas que los tienen.
//   { sube: [[hasta, abre, mínimo]…], baja: [[hasta, abre]…] } — «hasta»: el máximo (o el mínimo) de la semana hasta la víspera; «abre»: la
//   apertura del día, ya más allá; «mínimo»: el de la semana desde ese día (lo que ve quien compra en ese salto).
// Las barras tienen que llegar ordenadas por fecha, que es como las sirve el proveedor.
// `opciones.semanaEnCurso(lunes)` permite a quien llama marcar la última semana como no cerrada.
// Una semana está en curso si lo dice esa función —el viernes todavía no ha cerrado— o si alguna de
// sus velas diarias viene con `enCurso`. El campo solo aparece cuando es true, para que una serie
// con el mercado cerrado siga siendo byte a byte la de siempre.
export function semanalesDesdeDiarias(diarias, opciones = {}) {
  if (!Array.isArray(diarias) || !diarias.length) return []
  const enCursoDe = typeof opciones.semanaEnCurso === 'function' ? opciones.semanaEnCurso : () => false
  const out = []
  let actual = null
  let diariaAbierta = false
  for (const b of diarias) {
    if (!b || b.close == null || isNaN(b.close)) continue
    const lunes = lunesDeSemana(b.date)
    if (lunes == null) continue
    if (!actual || actual.date !== lunes) {
      if (actual) out.push(actual)
      diariaAbierta = !!b.enCurso
      actual = {
        date: lunes,
        open: b.open ?? b.close, high: b.high ?? b.close, low: b.low ?? b.close, close: b.close,
        volume: Number(b.volume) || 0,
        sesiones: 1,
      }
      continue
    }
    if (b.enCurso) diariaAbierta = true
    const hi = b.high ?? b.close, lo = b.low ?? b.close
    for (const s of actual.saltos?.sube || []) if (lo < s[2]) s[2] = lo
    if (b.open != null && b.open > actual.high) ((actual.saltos ??= {}).sube ??= []).push([actual.high, b.open, lo])
    if (b.open != null && b.open < actual.low) ((actual.saltos ??= {}).baja ??= []).push([actual.low, b.open])
    if (hi != null && hi > actual.high) actual.high = hi
    if (lo != null && lo < actual.low) actual.low = lo
    actual.close = b.close
    actual.volume += Number(b.volume) || 0
    actual.sesiones++
  }
  if (actual) out.push(actual)
  if (out.length) {
    const ultima = out[out.length - 1]
    if (diariaAbierta || enCursoDe(ultima.date) === true) out[out.length - 1] = { ...ultima, enCurso: true }
  }
  return out
}

// §489: el precio al que se llena una orden puesta en `nivel` cuando el precio llega a él subiendo (compra stop, objetivo) o bajando
// (stop de venta, compra límite) dentro de la vela `b`. Si la vela abre ya más allá, a la apertura; si el nivel queda en un hueco entre
// dos sesiones de la semana, a la apertura del día que lo salta; si no, al nivel. En velas diarias no hay `saltos`: lo de siempre.
// Ejemplo: orden de compra en 100; el martes llega a 98 y el miércoles abre en 104 → compra a 104, no a 100.
export function precioAlSubir(b, nivel) {
  if (b.open >= nivel) return b.open
  for (const [hasta, abre] of b.saltos?.sube || []) if (nivel > hasta && nivel <= abre) return abre
  return nivel
}
export function precioAlBajar(b, nivel) {
  if (b.open <= nivel) return b.open
  for (const [hasta, abre] of b.saltos?.baja || []) if (nivel < hasta && nivel >= abre) return abre
  return nivel
}

// La semana que ve quien ha comprado a `precio` en uno de sus saltos: abre a ese precio y su mínimo es el de ese día en adelante (lo de antes
// de comprar no puede hacer saltar su stop). Si no compró en un salto, la vela tal cual.
export function velaDesdeElSalto(b, precio) {
  const s = b.open === precio ? null : (b.saltos?.sube || []).find(x => x[1] === precio)
  return s ? { ...b, open: precio, low: s[2] } : b
}

export default semanalesDesdeDiarias
