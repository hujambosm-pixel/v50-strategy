// scripts/comprobaciones/replay-horas.js — el Replay con velas de 15 min, 1 h, 4 h y mensuales (lib/replay/horas.js, docs/builder.md §416).
// Las corre comunes.sh. Termina en 0 si todo da lo esperado. Cifras a mano (el 30/11/2026 fue lunes).
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const igual = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t + (JSON.stringify(a) === JSON.stringify(b) ? '' : `  → ${JSON.stringify(a)}`))

;(async () => {
  const D0 = require('./domFalso'); D0.pon()
  await C0.prepara(); C0.registra(R)
  const H = require(R + '/lib/replay/horas.js'), M = require(R + '/lib/replay/motor.js'), G = require(R + '/lib/replay/grafico.js'), S = require(R + '/lib/replay/senales.js'), Gu = require(R + '/lib/replay/guardados.js')
  const { senalesConPasos } = require(R + '/lib/condiciones/conPasos.js')
  const t = (s) => Date.parse(s + ':00Z') / 1000
  const api = (s, o, h, l, c, extra = {}) => ({ t: t(s), open: o, high: h, low: l, close: c, volume: 10, ...extra })

  // ── Historia: hora de España, solo cerradas ──
  const h0 = H.historiaVer([api('2026-11-30T14:30', 100, 101, 99, 100), api('2026-11-30T15:30', 100, 103, 100, 102), api('2026-12-01T14:30', 102, 104, 101, 103, { enCurso: true })], '1h')
  igual(h0.map(v => v.date), ['2026-11-30T15:30', '2026-11-30T16:30'], 'de 1 h: 14:30 UTC es las 15:30 de España y la vela en curso no entra')
  ok(H.historiaVer([api('2026-07-01T13:30', 1, 1, 1, 1)], '1h')[0].date === '2026-07-01T15:30', 'en verano, 13:30 UTC también es las 15:30')
  const dd = (date, c) => ({ date, open: c, high: c + 1, low: c - 1, close: c, volume: 1 })
  igual(H.historiaVer([dd('2026-10-01', 10), dd('2026-10-30', 12), dd('2026-11-02', 13), dd('2026-11-30', 15), dd('2026-12-01', 16)], 'mensual', '2026-12').map(v => [v.date, v.close]), [['2026-10-01', 12], ['2026-11-02', 15]], 'mensuales: octubre cierra en 12 y noviembre en 15; diciembre, a medias, no entra')

  // ── Tres días de 3 velas (15:30, 16:30, 17:30) ──
  const V = [['2026-11-30T15:30', 100, 101, 99, 100], ['2026-11-30T16:30', 100, 102, 99, 101], ['2026-11-30T17:30', 101, 105, 100, 104],
    ['2026-12-01T15:30', 104, 106, 103, 105], ['2026-12-01T16:30', 105, 107, 98, 99], ['2026-12-01T17:30', 99, 100, 95, 96],
    ['2026-12-02T15:30', 97, 108, 96, 107], ['2026-12-02T16:30', 107, 110, 106, 109], ['2026-12-02T17:30', 109, 112, 108, 111]]
    .map(([date, open, high, low, close]) => ({ date, open, high, low, close, volume: 1 }))
  igual(H.diasConocidos(V).slice(0, 6), ['2026-11-29', '2026-11-29', '2026-11-30', '2026-11-30', '2026-11-30', '2026-12-01'], 'lo diario se sabe en la última vela del día; antes, vale el día anterior')
  igual(H.diasConocidos([{ date: '2026-10-01' }, { date: '2026-11-02' }]), ['2026-10-31', '2026-11-31'], 'mensual: se sabe el mes entero')

  // ── El motor, a mano: 10.000 €, comisión 1 €; viendo la de 15:30 del lunes, compra a mercado el 50 % con stop 98 ──
  const est = { version: 1, valores: ['X'], intervalo: '1h', desde: V[0].date, hoy: V[8].date, capitalInicial: 10000, comision: 1, ejecucion: 'apertura', retrocesos: 0,
    acciones: [{ fecha: V[0].date, simbolo: 'X', tipo: 'orden', id: 1, lado: 1, entrada: null, clase: null, stop: 98.5, tam: { modo: 'invertir', pct: 50 } }] }
  igual(M.validaEstado(est), [], 'el estado con horas es válido')
  const r = M.calcula(est, { X: V })
  const o = r.operaciones[0]
  ok(o && o.fechaEntrada === '2026-11-30T16:30' && o.precioEntrada === 100 && o.acciones === 50, 'compra a la apertura de la vela siguiente (16:30): 50 acciones a 100')
  ok(o && o.fechaSalida === '2026-12-01T16:30' && o.precioSalida === 98.5 && Math.abs(o.resultado - (-75 - 2)) < 1e-9, 'vende en el stop 98,5 el martes a las 16:30: 50 × (98,5 − 100) − 2 € = −77 €')
  const at = M.irA({ ...est }, V[3].date)
  ok(at.hoy === V[3].date && at.retrocesos === 1 && at.acciones.length === 1, 'retroceder a una hora vale igual')
  ok(G.vecina(V, V[0].date, V[2].date, 1) === V[3].date && G.posicion(V, V[2].date, V[4].date).vela === 3, '▶| pasa del lunes a las 17:30 al martes a las 15:30; vela 3')
  ok(!!G.rangoVer(V, V[4].date, 3) && !!G.inicioHace(V, 1) && G.anosCargados(V) >= 0, 'las cuentas de la ventana del gráfico aguantan fechas con hora')
  ok(M.cifras(est, { X: V }).operaciones === 1, 'las cifras salen')

  // ── Señales: con las velas del Replay, con diarias de verdad y semanales ──
  const D = [dd('2026-11-26', 100), dd('2026-11-27', 100), dd('2026-11-30', 104), dd('2026-12-01', 96), dd('2026-12-02', 111)]
  const sma = (n, velas) => ({ quien: 'X', velas, si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: n } } })
  const serieDe = H.serieDeVer({ velas: V, graf: () => V, dias: () => D }), fechas = V.map(v => v.date), velasDe = () => V
  igual(S.senalesCondicion([sma(2, 'diarias')], velasDe, fechas, serieDe), ['2026-11-30T16:30', '2026-12-02T15:30'], 'cierre sobre la SMA 2 de 1 h: 101 > 100,5 (lun 16:30) y 107 > 101,5 (mié 15:30)')
  igual(S.senalesCondicion([sma(2, 'dias')], velasDe, fechas, serieDe), ['2026-11-30T17:30', '2026-12-02T17:30'], 'cierre sobre la SMA 2 DIARIA: el lunes (104 > 102) se sabe en su última vela, y el miércoles (111 > 103,5) en la suya')
  igual(S.senalesCondicion([sma(2, 'diarias'), { ...sma(2, 'dias'), union: 'Y' }], velasDe, fechas, serieDe), ['2026-11-30T17:30', '2026-12-02T17:30'], 'las dos a la vez')
  igual(senalesConPasos({ version: 1, mientras: null, paso1: { filas: [sma(2, 'dias')] }, paso2: null, anula: null, veces: 'cada', empieza: 'nunca' }, velasDe, fechas, { simbolo: 'X', serieDe }).senales.length >= 0, true, 'la condición con pasos admite filas en velas diarias')
  const g = H.graficoDias([sma(2, 'dias')], V.slice(0, 5), 'X', D, V)
  ok(g && JSON.stringify(g.series[0].valores) === JSON.stringify([100, 100, 102, 102, 102]), 'la media diaria en el gráfico: 100 el lunes hasta las 17:30, que ya es 102; el martes a medias sigue en 102')

  // ── Empezar y cambiar de velas sin ver el futuro ──
  ok(H.velaDelDia(V, '2026-12-01') === '2026-12-01T15:30' && H.velaDelDia(V, '2026-11-01') === V[3].date && H.velaDelDia(V, '2030-01-01') === V[7].date, 'se empieza en la primera vela del día elegido; si es anterior a los datos, con un tercio de las velas (como mucho 100) ya a la vista')
  ok(H.fechaAlCambiar('2026-12-01T16:30', '1h', 'diario', V) === '2026-11-30', 'de 1 h (martes 16:30) a diarias: la última cerrada es la del lunes')
  ok(H.fechaAlCambiar('2026-12-01T17:30', '1h', 'diario', V) === '2026-12-01', '… y en la última del martes, la del martes')
  ok(H.fechaAlCambiar('2026-12-01T16:30', '1h', '15m', V) === '2026-12-01T17:15', 'de 1 h a 15 min: la de las 16:30 cierra a las 17:30 → la de las 17:15')
  ok(H.fechaAlCambiar('2026-12-01T16:30', '1h', '4h', V) === '2026-12-01T13:30', 'de 1 h a 4 h: la de 4 h de las 15:30 cierra a las 19:30 y no se ve')
  ok(H.fechaAlCambiar('2026-12-01', 'diario', '1h', D) === '2026-12-01T23:59', 'de diarias a 1 h: el día entero')
  ok(H.fechaAlCambiar('2026-11-23', 'semanal', '1h', []) === '2026-11-27T23:59', 'de semanales a 1 h: hasta el viernes de esa semana')
  ok(H.fechaAlCambiar('2026-12-01T17:30', '1h', 'semanal', V) === '2026-11-27', 'de 1 h a semanales: la semana del lunes 23/11 (la del 30/11 no ha acabado)')
  ok(H.fechaAlCambiar('2026-11-27', 'diario', 'mensual', D) === '2026-11-00' && H.fechaAlCambiar('2026-11-30', 'diario', 'mensual', D) === '2026-11-30', 'de diarias a mensuales: noviembre solo se ve cuando acaba')
  ok(H.fechaAlCambiar('2026-11-25', 'diario', 'semanal', D) === '2026-11-25', 'entre diarias y semanales, lo de siempre')

  // ── Para el gráfico y para guardar ──
  ok(H.velasGrafico(V)[0].date === t('2026-11-30T15:30') && H.velasGrafico(D) === D, 'al gráfico, las horas en segundos; las diarias, tal cual')
  igual(H.tradesGrafico([{ entryDate: V[1].date, exitDate: V[4].date }]), [{ entryDate: t(V[1].date), exitDate: t(V[4].date) }], 'las operaciones también')
  ok(H.cajasGrafico([{ desde: V[1].date, hasta: null }])[0].hasta === null, 'una caja sin final sigue sin final')
  ok(Gu.nombreDe(est) === 'X · desde 30/11/2026 · velas de 1 hora' && Gu.nombreDe({ ...est, intervalo: 'diario', desde: '2026-11-30' }) === 'X · desde 30/11/2026', 'el nombre dice las velas (con diarias, el de siempre)')
  ok(G.fmtFecha('2026-11-30T15:30') === '30/11/2026 15:30' && G.fmtFecha('2026-11-30') === '30/11/2026', 'las fechas en pantalla')

  // ── La ventana de empezar ──
  const React = require('react'), RDC = require('react-dom/client'), RP = require(R + '/components/Replay.js')
  let empezo = null
  const m = D0.monta(React.createElement(RP.VentanaReplay, { simbolo: 'X', velas: V, intervalo: '1h', onEmpezar: f => { empezo = f }, onCancelar() {} }), RDC); await D0.espera(30)
  const txt = m.raiz.textContent
  ok(/De 1 hora/.test(txt) && /Hace 6 meses/.test(txt) && !/Hace 10 años/.test(txt), 'la ventana: «De 1 hora» y «Hace 6 meses» en vez de «Hace 10 años»')
  ok(/01\/12\/2026 15:30/.test(txt), 'y dice la hora en que empiezas')
  void empezo

  // ── §417: varios valores ──
  const RV = require(R + '/components/ReplayVarios.js'), Va = require(R + '/lib/replay/varios.js')
  const Y = V.map(v => ({ ...v, open: v.open * 2, high: v.high * 2, low: v.low * 2, close: v.close * 2 })).slice(1)   // Y no tiene la primera
  ok(RV.primerDia({ X: V, Y }, ['X', 'Y'], '2026-12-01') === '2026-12-01T15:30' && RV.ultimoDia({ X: V, Y }, ['X', 'Y'], '2026-11-30T23:59') === '2026-11-30T17:30', 'varios: empezar el martes es su primera vela; al cambiar de velas con el lunes visto, la última del lunes')
  const vd = (q) => ({ X: V, Y })[q] || [], sd = (x) => H.serieDeVer({ velas: vd(x), graf: q => vd(q === 'valor' ? x : q), dias: () => D })
  const sv = Va.senalesVarios({ compra: { tipo: 'condicion', filas: [{ ...sma(2, 'dias'), quien: 'valor' }] } }, ['X', 'Y'], vd, { dePar: require(R + '/lib/replay/compraVende.js').senalesPar, deCondicion: S.senalesCondicion, serieDe: sd })
  igual([sv.X.entradas, sv.Y.entradas], [['2026-11-30T17:30', '2026-12-02T17:30'], ['2026-11-30T17:30', '2026-12-02T17:30']], 'varios: «cierre sobre la SMA 2 diaria» en cada valor, en la última vela de su día')
  const vistos = {}; let nuevo = null
  const mv = D0.monta(React.createElement(RV.default, { inicial: { nuevo: { valores: ['X', 'Y'], fecha: '2026-11-30', capitalInicial: 10000, comision: 1, ejecucion: 'apertura', intervalo: '1h' } },
    cargaVelas: async (q) => vd(q), onSalir() {}, onReiniciar: n => { nuevo = n }, Grafico: p => { vistos[p.simbolo] = p; return React.createElement('div', null, p.simbolo) } }), RDC); await D0.espera(100)
  ok(vistos.X && vistos.X.data.length === 1 && vistos.X.data[0].date === t('2026-11-30T15:30') && /velas de 1 hora/.test(mv.raiz.textContent) && /30\/11\/2026 15:30/.test(mv.raiz.textContent), 'varios: la pantalla empieza el lunes a las 15:30, con la hora en el gráfico y en la barra')
  D0.pulsa(mv.raiz.busca(n => n.hasAttribute('data-varias'))); await D0.espera(40)
  ok(vistos.X.data.length === 6 && vistos.Y.data.length === 5, '▶▶ 5 velas: X enseña 6 e Y 5 (empezó una después)')
  D0.pulsa(mv.raiz.busca(n => n.getAttribute('data-velas') === 'diario')); await D0.espera(20)
  D0.pulsa(mv.raiz.busca(n => n.getAttribute('data-cambio-velas') === 'hoy')); await D0.espera(20)
  ok(nuevo && nuevo.intervalo === 'diario' && nuevo.fecha === '2026-12-01' && nuevo.hasta === true, 'cambiar a diarias desde el martes a las 17:30 (ya cerrado): Replay nuevo hasta el martes')
  const F = require(R + '/lib/builder/fichas.js')
  igual([F.plazo(200), F.plazo(200, 'semanal'), F.plazo(200, '1h'), F.plazo(20, '1h'), F.plazo(200, '15m'), F.plazo(20, 'mensual')], ['larga, de casi un año', 'muy larga, de más de un año', 'de un mes', 'corta', 'corta', 'muy larga, de más de un año'], 'la frase de una media según las velas: 200 velas de 1 hora son 29 días de bolsa')
  console.log(fallos ? `replay-horas: ${fallos} FALLOS` : 'replay-horas: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
