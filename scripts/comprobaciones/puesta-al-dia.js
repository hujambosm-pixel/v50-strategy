// scripts/comprobaciones/puesta-al-dia.js — cuándo se pone al día solo el screener (lib/screener/puestaAlDia.js; docs/screener.md §47).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/screener/puestaAlDia.js')
  ok(P.lunesDe('2026-12-23') === '2026-12-21' && P.lunesDe('2026-12-21') === '2026-12-21' && P.lunesDe('2026-12-27') === '2026-12-21', 'el lunes de un miércoles, de un lunes y de un domingo')
  // Sesiones de Nueva York del 21 al 23 de diciembre de 2026 (15:30–22:00 en España = 14:30–21:00 UTC)
  const ses = (d) => ({ start: Date.parse(`${d}T14:30:00Z`) / 1000, end: Date.parse(`${d}T21:00:00Z`) / 1000 })
  const res = { meta: { exchangeTimezoneName: 'America/New_York', tradingPeriods: ['2026-12-21', '2026-12-22', '2026-12-23'].map(d => [ses(d)]) } }
  const s = (h) => P.sesionObjetivo(res, new Date(h))
  ok(s('2026-12-23T19:00:00Z') === '2026-12-22', 'con la bolsa abierta: la sesión de ayer')
  ok(s('2026-12-23T22:30:00Z') === '2026-12-22', 'ya cerrada, pero el mismo día: aún la de ayer (la caché no guarda la de hoy)')
  ok(s('2026-12-24T08:00:00Z') === '2026-12-23', 'a la mañana siguiente: la del 23')
  ok(P.sesionObjetivo({ meta: {} }) === null, 'sin horario de Yahoo: null')
  const ahora = new Date('2026-12-24T08:00:00Z'), q = (estado, sesion = '2026-12-23') => { const x = P.queToca({ estado, sesion, ahora }); return `${x.cuentas},${x.precios}` }
  ok(q({}) === 'true,true', 'la primera vez: todo')
  ok(q({ cuentas: '2026-12-21', precios: '2026-12-22' }) === 'false,true', 'cuentas de este lunes y precios de anteayer: solo los precios')
  ok(q({ cuentas: '2026-12-20', precios: '2026-12-23' }) === 'true,false', 'cuentas de la semana pasada: solo las cuentas')
  ok(q({ cuentas: '2026-12-21', precios: '2026-12-23' }) === 'false,false', 'todo al día: nada')
  ok(q({ cuentas: '2026-12-21', precios: '2026-12-22' }, null) === 'false,false', 'sin saber la sesión: no pide precios')
  let e = { cuentas: '2026-12-14', precios: '2026-12-23' }
  for (let i = 0; i < 3; i++) e = P.sumaIntento(e, 'cuentas', ahora)
  const x = P.queToca({ estado: e, sesion: '2026-12-23', ahora })
  ok(e.intentos.cuentas.n === 3 && !x.cuentas && x.faltanCuentas, 'tres fallos el mismo día: no insiste más hoy, pero sabe que faltan')
  ok(P.queToca({ estado: e, sesion: '2026-12-23', ahora: new Date('2026-12-25T08:00:00Z') }).cuentas, 'al día siguiente lo vuelve a intentar')
  const av = (cuentas, precios) => P.avisoDatosViejos({ cuentas, precios, ahora })
  ok(av('2026-12-21T10:00:00Z', '2026-12-23') === null && av('2026-12-14', '2026-12-19') === null, 'pantalla: al día, o con un puente largo, sin aviso')
  ok(av('2026-11-26T16:19:26Z', '2026-12-10') === 'los precios tienen 14 días · las cuentas tienen 28 días', `pantalla: aviso con los días (${av('2026-11-26', '2026-12-10')})`)
  ok(av(null, null) === null, 'sin datos cargados: sin aviso')
  const pe = (peg) => P.avisoDatosViejos({ cuentas: '2026-12-23', precios: '2026-12-23', peg, ahora })
  ok(pe('2026-12-18') === null && pe('2026-11-23') === 'el PEG esperado es del 23/11/2026: Yahoo no da otro' && pe(null) === 'Yahoo no da el PEG esperado', 'PEG esperado: reciente, de hace un mes y sin ninguno')
  const ap = (d, avisado) => P.avisoPeg({ ultimo: '2026-11-20', avisado, ahora: new Date(d + 'T09:00:00Z') })
  ok(ap('2026-12-26') === null && ap('2026-12-27').clave === '2026-11-20|pronto' && /hasta el 30\/12/.test(ap('2026-12-27').texto) && ap('2026-12-28', '2026-11-20|pronto') === null
    && ap('2026-12-30', '2026-11-20|pronto') === null && ap('2026-12-31', '2026-11-20|pronto').clave === '2026-11-20|caducado' && ap('2027-01-05', '2026-11-20|caducado') === null, 'el aviso de Windows del PEG: desde el 27/12 y desde el 31/12, una vez cada uno')
  const vu = P.avisoPeg({ ultimo: '2026-12-29', avisado: '2026-11-20|pronto', ahora: new Date('2026-12-30T09:00:00Z') })
  ok(vu?.clave === '2026-12-29|vuelve' && P.avisoPeg({ ultimo: '2027-01-02', avisado: vu.clave, ahora: new Date('2027-01-03T09:00:00Z') }) === null, '…y si Yahoo vuelve a darlo, lo dice una vez')
  // El aviso, en la pantalla
  const React = require('react'), { renderToString } = require('react-dom/server'), Pan = require(R + '/components/ScreenerPanel.js').default
  const emp = (f, c) => [{ simbolo: 'AAA', nombre: 'Alfa', en_sp500: true, m: {}, piezas: {}, fechas: {}, actualizada: c, pegFecha: c, tecnico: { fecha: f, cierre: 10 } }]
  const hoy = new Date().toISOString().slice(0, 10), pinta = (f, c) => renderToString(React.createElement(Pan, { inicial: { empresas: emp(f, c) } })).split('<!-- -->').join('')
  ok(pinta('2020-01-02', '2020-01-02').includes('data-datos-viejos') && !pinta(hoy, hoy).includes('data-datos-viejos'), 'el screener avisa con datos viejos y no con datos de hoy')
  console.log(fallos ? `${fallos} FALLOS` : 'todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
