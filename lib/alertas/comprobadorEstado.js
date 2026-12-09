// lib/alertas/comprobadorEstado.js — §363: ¿está mirando el comprobador de alertas? (boceto bocetos/alertas-patrones.html, ★6).
// El comprobador (scripts/alertas/comprobador.js, tarea de Windows de lunes a viernes de 9:00 a 23:00, hora de España, cada 15 minutos)
// apunta cada pasada en Documentos\TradingSimulator_alertas\_registro.txt con la hora en UTC: «2026-12-09 21:00:01  Pasada: 4 alertas…»
// o «… ✗ ERROR: …». Lógica PURA: la ruta /api/alertas-estado lee el archivo y esto lo interpreta.
//   ultimaPasada(texto) → { cuando: 'ISO', ok, texto } de la última línea «Pasada» o «ERROR» (null si no hay ninguna).
//   estadoComprobador(ultima, ahora) → { texto, aviso, enHorario }: «Última comprobación: hoy 22:15 ✓». aviso = true si estamos en su
//   horario y lleva más de 60 minutos sin pasar (PC apagado, tarea parada o un error en la última pasada).
// Ejemplo: última a las 18:30 de un martes y ahora las 19:45 → 75 min > 60 → «⚠ El comprobador no pasa desde hoy 18:30».
export const MINUTOS_AVISO = 60
const ZONA = 'Europe/Madrid'

export function ultimaPasada(texto) {
  const lineas = String(texto || '').split(/\r?\n/)
  for (let i = lineas.length - 1; i >= 0; i--) {
    const m = lineas[i].match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\s+(Pasada.*|✗ ERROR.*)$/)
    if (m) return { cuando: `${m[1]}T${m[2]}Z`, ok: !m[3].startsWith('✗'), texto: m[3].trim() }
  }
  return null
}

// Día de la semana (1 = lunes … 7 = domingo), fecha y hora en España.
function enEspana(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).map(x => [x.type, x.value]))
  const dias = { lun: 1, mar: 2, mié: 3, jue: 4, vie: 5, sáb: 6, dom: 7 }
  return { dia: dias[String(p.weekday).replace('.', '').toLowerCase()] || 0, fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, h: Number(p.hour) % 24 }
}
export const enHorario = (ahora) => { const e = enEspana(ahora); return e.dia >= 1 && e.dia <= 5 && e.h >= 9 && e.h < 23 }

export function estadoComprobador(ultima, ahora = new Date()) {
  const dentro = enHorario(ahora)
  if (!ultima) return { texto: 'El comprobador de alertas aún no ha pasado nunca', aviso: dentro, enHorario: dentro }
  const u = new Date(ultima.cuando), eu = enEspana(u), ea = enEspana(ahora)
  const ayer = enEspana(new Date(ahora.getTime() - 864e5))
  const cuando = eu.fecha === ea.fecha ? `hoy ${eu.hora}` : eu.fecha === ayer.fecha ? `ayer ${eu.hora}` : `${eu.fecha.split('-').reverse().join('/')} ${eu.hora}`
  const minutos = (ahora - u) / 60000
  if (!ultima.ok) return { texto: `⚠ La última comprobación (${cuando}) dio un error: ${ultima.texto.replace(/^✗ ERROR:\s*/, '')}`, aviso: true, enHorario: dentro }
  if (dentro && minutos > MINUTOS_AVISO) return { texto: `⚠ El comprobador no pasa desde ${cuando} (¿PC apagado o tarea parada?)`, aviso: true, enHorario: dentro }
  return { texto: `Última comprobación: ${cuando} ✓${dentro ? '' : ' · vuelve el próximo día laborable a las 9:00'}`, aviso: false, enHorario: dentro }
}
