// scripts/comprobaciones/alertas-comprobador.js — §363: «Última comprobación» de las alertas (lib/alertas/comprobadorEstado.js) con un
// registro inventado y horas hechas a mano (en España: UTC+1 en diciembre). No usa la red ni la base. Termina en 0 si todo va bien.
const { preparaEsm } = require('../guardian/cargaEsm')
let fallos = 0, n = 0
const ok = (c, msg) => { n++; console.log(`${c ? 'OK  ' : 'MAL '} ${msg}`); if (!c) fallos++ }
;(async () => {
  await preparaEsm()
  const E = require('../../lib/alertas/comprobadorEstado')
  const reg = ['2026-12-08 20:45:01  Pasada: 4 alertas, 4 símbolos con precio, 0 saltan.', '2026-12-08 20:46:02  ★ SALTA AAA tocó 10', '2026-12-08 21:00:01  Pasada: 4 alertas, 4 símbolos con precio, 1 saltan.', ''].join('\r\n')
  const u = E.ultimaPasada(reg)
  ok(u && u.cuando === '2026-12-08T21:00:01Z' && u.ok && u.texto.startsWith('Pasada: 4 alertas'), `última pasada del registro (${JSON.stringify(u)})`)
  ok(E.ultimaPasada('') === null && E.ultimaPasada('2026-12-08 10:00:00  ✗ ERROR: base caída').ok === false, 'sin pasadas: null; un error cuenta como pasada con fallo')
  // Martes 08/12/2026, 22:10 en España (21:10 UTC): en horario, 10 minutos desde las 22:00 → bien.
  const e1 = E.estadoComprobador(u, new Date('2026-12-08T21:10:00Z'))
  ok(e1.texto === 'Última comprobación: hoy 22:00 ✓' && !e1.aviso && e1.enHorario, `a los 10 minutos: «${e1.texto}»`)
  // Martes 23:30 (fuera de horario): sin aviso y dice cuándo vuelve.
  const e2 = E.estadoComprobador(u, new Date('2026-12-08T22:30:00Z'))
  ok(!e2.aviso && !e2.enHorario && e2.texto === 'Última comprobación: hoy 22:00 ✓ · vuelve el próximo día laborable a las 9:00', `fuera de horario: «${e2.texto}»`)
  // Miércoles 09/12 a las 10:15 (en horario), la última fue ayer a las 22:00 → 12 h 15 min > 60 → aviso.
  const e3 = E.estadoComprobador(u, new Date('2026-12-09T09:15:00Z'))
  ok(e3.aviso && e3.texto === '⚠ El comprobador no pasa desde ayer 22:00 (¿PC apagado o tarea parada?)', `en horario y 12 h sin pasar: «${e3.texto}»`)
  // Sábado 12/12 a las 12:00: fuera de horario, sin aviso.
  ok(!E.estadoComprobador(u, new Date('2026-12-12T11:00:00Z')).aviso && !E.enHorario(new Date('2026-12-12T11:00:00Z')), 'el sábado no avisa')
  // Justo en el límite: martes 18:30 → 19:30 (60 min, sin aviso) y 19:31 (aviso).
  const u2 = { cuando: '2026-12-08T17:30:00Z', ok: true, texto: 'Pasada' }
  ok(!E.estadoComprobador(u2, new Date('2026-12-08T18:30:00Z')).aviso && E.estadoComprobador(u2, new Date('2026-12-08T18:31:00Z')).aviso, '60 minutos sin aviso; 61, con aviso')
  const e4 = E.estadoComprobador({ cuando: '2026-12-08T17:30:00Z', ok: false, texto: '✗ ERROR: base caída' }, new Date('2026-12-08T17:35:00Z'))
  ok(e4.aviso && e4.texto === '⚠ La última comprobación (hoy 18:30) dio un error: base caída', `con error: «${e4.texto}»`)
  ok(E.estadoComprobador(null, new Date('2026-12-08T17:35:00Z')).aviso && !E.estadoComprobador(null, new Date('2026-12-12T11:00:00Z')).aviso, 'nunca ha pasado: aviso solo en horario')
  ok(E.enHorario(new Date('2026-12-07T08:00:00Z')) && !E.enHorario(new Date('2026-12-07T07:59:00Z')) && !E.enHorario(new Date('2026-12-07T22:00:00Z')), 'horario: lunes de 9:00 a 23:00 en España')
  // El panel «Alertas» con la línea de arriba (renderToString). Sin leer aún (undefined), no sale.
  const React = require('react'), RDS = require('react-dom/server'), PA = require('../../components/PanelAlertas')
  const base = { alertas: [], saltos: [], disponible: true, cambiar: async () => {}, borrar: async () => {}, vistos: async () => {} }
  const pinta = (ultimaPasada) => RDS.renderToString(React.createElement(PA.PanelAlertas, { simbolo: 'AAPL', ahora: 1, estado: { ...base, ultimaPasada }, onNueva: () => {}, onEditar: () => {} })).split('<!-- -->').join('')
  const h0 = pinta(undefined), h1 = pinta({ cuando: new Date().toISOString(), ok: true, texto: 'Pasada: 1 alertas' }), h2 = pinta({ cuando: '2020-01-01T10:00:00Z', ok: false, texto: '✗ ERROR: base caída' })
  ok(!h0.includes('data-comprobador') && h1.includes('data-comprobador="ok"') && h1.includes('Última comprobación: hoy') && h2.includes('data-comprobador="aviso"') && h2.includes('dio un error: base caída'), 'el panel enseña la línea: nada sin leer, «Última comprobación: hoy…» y el aviso con error')
  console.log(fallos ? `alertas-comprobador: ${fallos} FALLOS de ${n}` : `alertas-comprobador: todo bien (${n})`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
