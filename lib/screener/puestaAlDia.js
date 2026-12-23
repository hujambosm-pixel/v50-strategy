// lib/screener/puestaAlDia.js — cuándo se pone al día SOLO el screener (docs/screener.md §47). Lógica PURA: la usan la tarea de Windows
// (scripts/screener/puestaAlDia.js) y la pantalla (el aviso de datos viejos).
//   CUENTAS (SEC, sectores, PEG, splits): una vez por semana, la primera vez que se pueda desde el lunes.
//   PRECIOS (y el piso técnico): una vez por sesión de Nueva York. La caché solo guarda velas de días anteriores al de hoy (UTC), así
//     que la sesión de un martes entra desde el miércoles a la 1:00 (2:00 en verano), hora de España.
//   FOTOS semanales: detrás de los precios, y solo con las cuentas de esa semana ya cargadas.
// Ejemplo: jueves 24/12 a las 9:00, cuentas del lunes 21/12 y precios del 22/12 → tocan los precios del 23/12, no las cuentas.
const DIA = 86400000
const dia = (d) => d.toISOString().slice(0, 10)
export const MAX_INTENTOS = 3        // al día y por paso: si la SEC o Yahoo fallan, no se insiste cada hora todo el día
export const DIAS_PEG = 21
export const DIAS_CUENTAS = 10, DIAS_PRECIOS = 5   // a partir de aquí la pantalla avisa (5 = un puente largo no avisa)

export function lunesDe(fecha) {
  const d = new Date(fecha.slice(0, 10) + 'T00:00:00Z')
  return dia(new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DIA))
}

// La última sesión que ya puede estar en la caché. res: la respuesta de Yahoo (chart v8 de SPY con interval=1h&range=5d).
export function sesionObjetivo(res, ahora = new Date()) {
  const zona = res?.meta?.exchangeTimezoneName || 'America/New_York', hoy = dia(ahora)
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' })
  const fechas = (res?.meta?.tradingPeriods || []).flat().filter(p => p && p.end > p.start && p.end * 1000 <= ahora.getTime()).map(p => f.format(new Date(p.start * 1000))).filter(x => x < hoy)
  return fechas.length ? fechas.sort()[fechas.length - 1] : null
}

const agotado = (estado, paso, hoy) => estado?.intentos?.[paso]?.dia === hoy && estado.intentos[paso].n >= MAX_INTENTOS
// estado: { cuentas: 'AAAA-MM-DD' (el día de la última carga buena), precios: 'AAAA-MM-DD' (la última sesión guardada), intentos }.
export function queToca({ estado = {}, sesion, ahora = new Date() }) {
  const hoy = dia(ahora)
  const faltanCuentas = !estado.cuentas || estado.cuentas < lunesDe(hoy)
  const faltanPrecios = !!sesion && (!estado.precios || estado.precios < sesion)
  return { cuentas: faltanCuentas && !agotado(estado, 'cuentas', hoy), precios: faltanPrecios && !agotado(estado, 'precios', hoy), faltanCuentas, faltanPrecios }
}
export function sumaIntento(estado, paso, ahora = new Date()) {
  const hoy = dia(ahora), i = estado?.intentos?.[paso]
  return { ...estado, intentos: { ...(estado?.intentos || {}), [paso]: { dia: hoy, n: i?.dia === hoy ? i.n + 1 : 1 } } }
}

// El aviso de Windows del PEG esperado (§426). ultimo: la fecha del PEG guardado (la de en medio de las empresas); vale 40 días.
// avisado: lo último que se avisó ('fecha|qué'). Devuelve { clave, titulo, texto } una sola vez por cosa, o null.
// Ejemplo: guardado del 20/11 → vale hasta el 30/12: avisa desde el 27/12, y otra vez desde el 31/12 si Yahoo sigue sin darlo.
export const VIDA_PEG = 40, AVISO_PEG = 3
export function avisoPeg({ ultimo, avisado = null, ahora = new Date() }) {
  if (!ultimo) return null
  const u = String(ultimo).slice(0, 10), quedan = Math.round((Date.parse(u) - Date.parse(dia(ahora))) / DIA) + VIDA_PEG
  const hasta = dia(new Date(Date.parse(u) + VIDA_PEG * DIA)).split('-').reverse().slice(0, 2).join('/')
  const [antes, que] = String(avisado || '|').split('|'), da = (q, titulo, texto) => (avisado === `${u}|${q}` ? null : { clave: `${u}|${q}`, titulo, texto })
  if (quedan < 0) return da('caducado', 'Screener: el PEG esperado ha caducado', `Yahoo no lo da y el guardado valía hasta el ${hasta}. Las vistas que lo usan se quedan vacías. Díselo a Claude para buscar otra medida.`)
  if (quedan <= AVISO_PEG) return da('pronto', 'Screener: el PEG esperado está a punto de caducar', `Yahoo sigue sin darlo y el guardado vale hasta el ${hasta}. Díselo a Claude para buscar otra medida.`)
  return antes && antes !== u && que !== 'vuelve' ? da('vuelve', 'Screener: Yahoo vuelve a dar el PEG esperado', 'Tus vistas que lo usan ya tienen datos nuevos. No hay que hacer nada.') : null
}

// El aviso de la pantalla: null si todo está al día. cuentas y precios: 'AAAA-MM-DD…' (fechaDatos y fechaTecnico de lib/screener/datos.js).
// peg: la fecha del PEG esperado más reciente; null = ninguna empresa lo tiene; undefined = no se mira.
export function avisoDatosViejos({ cuentas, precios, peg, ahora = new Date() }) {
  const dias = (f) => (f ? Math.floor((Date.parse(dia(ahora)) - Date.parse(String(f).slice(0, 10))) / DIA) : null)
  const c = dias(cuentas), p = dias(precios), partes = []
  if (p != null && p > DIAS_PRECIOS) partes.push(`los precios tienen ${p} días`)
  if (c != null && c > DIAS_CUENTAS) partes.push(`las cuentas tienen ${c} días`)
  if (cuentas && peg === null) partes.push('Yahoo no da el PEG esperado')
  else if (peg && dias(peg) > DIAS_PEG) partes.push(`el PEG esperado es del ${String(peg).slice(0, 10).split('-').reverse().join('/')}: Yahoo no da otro`)
  return partes.length ? partes.join(' · ') : null
}
