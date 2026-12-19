// scripts/comprobaciones/velas-horas.js — qué velas de 15 min y 1 hora de Yahoo se guardan (lib/velasHoras.js, docs/builder.md §411).
// Las corre comunes.sh. Respuestas de Yahoo INVENTADAS; todas las cuentas, a mano. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const seg = (iso) => Date.parse(iso) / 1000
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const V = require(R + '/lib/velasHoras.js')

  // ── 1 · Una acción de Nueva York, velas de 1 hora del viernes 18/12/2026 (sesión 14:30–21:00 UTC = 9:30–16:00 en Nueva York) ──
  // Yahoo da 14:30, 15:30 … 20:30 y, al final, una «vela» de cierre a las 21:00 con volumen 0. Una sin precio (16:30) y la 17:30 repetida.
  const meta = { exchangeTimezoneName: 'America/New_York', currentTradingPeriod: { regular: { start: seg('2026-12-18T14:30:00Z'), end: seg('2026-12-18T21:00:00Z') } } }
  const ts = ['14:30', '15:30', '16:30', '17:30', '17:30', '18:30', '19:30', '20:30', '21:00'].map(h => seg(`2026-12-18T${h}:00Z`))
  const res = { meta, timestamp: ts, indicators: { quote: [{
    open:  [10, 11, null, 13, 13.5, 14, 15, 16, 17], high: [11, 12, 13, 14, 14.5, 15, 16, 17, 17], low: [9, 10, 11, 12, 12.5, 13, 14, 15, 17],
    close: [10.5, 11.5, 12.5, 13.2, 14, 14.5, 15.5, 16.5, 17], volume: [100, 200, 300, 400, 450, 500, 600, 700, 0] }] } }
  // A las 21:20 UTC: la de 20:30 aún no ha cerrado (20:30 + 1 h = 21:30); la de 21:00 está fuera del horario; la de 16:30 sin precio.
  let f = V.filasDeYahoo(res, '1h', seg('2026-12-18T21:20:00Z'))
  ok(igual(f.map(x => x.ts.slice(11, 16)), ['14:30', '15:30', '17:30', '18:30', '19:30']), '1 h a las 21:20 UTC: 5 velas (sin la de 16:30 sin precio, sin la de 20:30 sin cerrar, sin la de cierre de las 21:00)')
  ok(f[2].open === 13.5 && f[2].close === 14 && f[2].volumen === 450, 'la de 17:30 repetida: manda la última (abre 13,5, cierra 14, volumen 450)')
  ok(f[0].ts === '2026-12-18T14:30:00.000Z' && f[0].high === 11 && f[0].low === 9, 'la hora va en UTC y los precios tal cual')
  f = V.filasDeYahoo(res, '1h', seg('2026-12-18T21:40:00Z'))
  ok(f.length === 6 && f.at(-1).ts.slice(11, 16) === '20:30', 'a las 21:40 UTC ya está cerrada la de 20:30: 6 velas; la de 21:00 sigue fuera')
  // 15 min: una vela antes de abrir (13:15 UTC = 8:15 en Nueva York) queda fuera; la de 14:30 dentro; la de 20:45 dentro si ya cerró.
  const r15 = { meta, timestamp: ['13:15', '14:30', '20:45'].map(h => seg(`2026-12-18T${h}:00Z`)), indicators: { quote: [{ open: [1, 2, 3], high: [1, 2, 3], low: [1, 2, 3], close: [1, 2, 3], volume: [5, 6, 7] }] } }
  ok(igual(V.filasDeYahoo(r15, '15m', seg('2026-12-18T21:00:00Z')).map(x => x.ts.slice(11, 16)), ['14:30', '20:45']), '15 min: fuera la de antes de abrir; la de 20:45 cerrada a las 21:00 (20:45 + 15 min)')
  ok(V.filasDeYahoo(r15, '15m', seg('2026-12-18T20:59:00Z')).length === 1, 'a las 20:59 la de 20:45 aún no ha cerrado')
  // Horario de verano: el 15/07/2026 la bolsa abre a las 13:30 UTC (9:30 en Nueva York); el horario se mira en la hora de la bolsa.
  const rVerano = { meta, timestamp: [seg('2026-07-15T13:30:00Z'), seg('2026-07-15T19:45:00Z'), seg('2026-07-15T20:00:00Z')], indicators: { quote: [{ open: [1, 2, 3], high: [1, 2, 3], low: [1, 2, 3], close: [1, 2, 3], volume: [1, 1, 1] }] } }
  ok(igual(V.filasDeYahoo(rVerano, '15m', seg('2026-12-18T21:00:00Z')).map(x => x.ts.slice(11, 16)), ['13:30', '19:45']), 'en verano: dentro 13:30 y 19:45 UTC (9:30 y 15:45 en Nueva York); fuera 20:00 (16:00)')
  ok(V.filasDeYahoo({ meta, timestamp: [], indicators: { quote: [{}] } }, '1h', seg('2026-12-18T22:00:00Z')).length === 0, 'sin velas, lista vacía')
  let error = ''; try { V.filasDeYahoo(res, '4h', 0) } catch (e) { error = e.message }
  ok(/intervalo no válido/.test(error), 'las de 4 horas no se guardan: «4h» es un intervalo no válido')

  // ── 2 · Otros horarios ──
  const londres = { exchangeTimezoneName: 'Europe/London', currentTradingPeriod: { regular: { start: seg('2026-12-18T08:00:00Z'), end: seg('2026-12-18T16:30:00Z') } } }
  const h = V.horarioDe(londres)
  ok(h.desde === 480 && h.hasta === 990, 'Londres: de 8:00 (480 min) a 16:30 (990 min), hora de Londres')
  ok(V.dentroDeHorario(seg('2026-12-17T08:00:00Z'), h) && !V.dentroDeHorario(seg('2026-12-17T07:45:00Z'), h) && !V.dentroDeHorario(seg('2026-12-17T16:30:00Z'), h), 'Londres: 8:00 dentro; 7:45 y 16:30 fuera')
  const cripto = { exchangeTimezoneName: 'UTC', currentTradingPeriod: { regular: { start: seg('2026-12-18T00:00:00Z'), end: seg('2026-12-18T23:59:00Z') } } }
  ok(V.horarioDe(cripto) === null && V.dentroDeHorario(seg('2026-12-18T03:00:00Z'), null), 'cripto (abierta todo el día): sin filtro de horario')
  // Futuros: de 18:00 a 17:00 del día siguiente en Nueva York (23 horas, cruza la medianoche).
  const fut = { exchangeTimezoneName: 'America/New_York', currentTradingPeriod: { regular: { start: seg('2026-12-17T23:00:00Z'), end: seg('2026-12-18T22:00:00Z') } } }
  const hf = V.horarioDe(fut)
  ok(hf.desde === 1080 && hf.hasta === 1020, 'futuros: de 18:00 (1.080 min) a 17:00 (1.020 min): el tramo da la vuelta')
  ok(V.dentroDeHorario(seg('2026-12-18T00:00:00Z'), hf) && V.dentroDeHorario(seg('2026-12-18T07:00:00Z'), hf) && !V.dentroDeHorario(seg('2026-12-18T22:30:00Z'), hf),
    'futuros: 19:00 y 2:00 en Nueva York dentro; 17:30 (la hora de pausa) fuera')
  ok(V.horarioDe({}) === null && V.horarioDe({ exchangeTimezoneName: 'X', currentTradingPeriod: { regular: { start: 5, end: 5 } } }) === null, 'sin horario en la respuesta: sin filtro')

  // ── 3 · Splits ──
  const rs = { events: { splits: { a: { date: seg('2026-12-15T14:30:00Z'), numerator: 4, denominator: 1 }, b: { date: seg('2026-12-05T14:30:00Z'), numerator: 1, denominator: 10 }, c: { date: 1, numerator: 1, denominator: 1 } } } }
  const sp = V.splitsDe(rs)
  ok(sp.length === 2 && sp[0].factor === 0.1 && sp[1].factor === 4, 'splits: 1 por 10 (factor 0,1) y 4:1 (factor 4), por fecha; el 1:1 no cuenta')
  const est = { primera: '2026-01-02T14:30:00Z', ultima: '2026-12-09T20:45:00Z', revisado_en: '2026-12-10T03:00:00Z' }
  ok(igual(V.splitsPorAplicar(sp, est).map(x => x.factor), [4]), 'revisado el 10/12: se aplica el split del 15/12 (×4); el del 05/12 ya venía en lo guardado')
  ok(V.splitsPorAplicar(sp, null).length === 0, 'sin nada guardado (primera descarga, ya ajustada por Yahoo): ninguno')
  ok(V.splitsPorAplicar(sp, { ...est, primera: '2026-12-16T14:30:00Z' }).length === 0, 'si todo lo guardado es posterior al split, ninguno')

  // ── 4 · Qué pedir ──
  const ahora = seg('2026-12-19T10:00:00Z')
  ok(V.periodoPeticion('15m', null, ahora) === 'range=60d' && V.periodoPeticion('1h', null, ahora) === 'range=730d', 'sin nada guardado: todo lo que deja Yahoo (60 y 730 días de bolsa)')
  ok(V.periodoPeticion('15m', { ultima: '2026-12-18T20:45:00Z' }, ahora) === `period1=${seg('2026-12-17T20:45:00Z')}&period2=${ahora}`, 'con la última del 18/12 20:45: desde un día antes (17/12 20:45) hasta ahora')
  ok(V.periodoPeticion('15m', { ultima: '2026-09-01T20:45:00Z' }, ahora) === 'range=60d', '15 min con la última de hace más de 59 días: todo lo que deja (queda un hueco)')
  ok(V.periodoPeticion('1h', { ultima: '2026-09-01T20:30:00Z' }, ahora).startsWith('period1='), '1 hora con la última de hace 3 meses: desde ahí (deja 729 días)')

  // ── 5 · La última sesión ya cerrada (con la última vela de 1 h también cerrada: final + 1 hora) ──
  const tp = { meta: { exchangeTimezoneName: 'America/New_York', tradingPeriods: [[{ start: seg('2026-12-17T14:30:00Z'), end: seg('2026-12-17T21:00:00Z') }], [{ start: seg('2026-12-18T14:30:00Z'), end: seg('2026-12-18T21:00:00Z') }]] } }
  ok(V.ultimaSesionCerrada(tp, seg('2026-12-18T21:30:00Z')).fecha === '2026-12-17', 'a las 21:30 UTC del 18/12 la del 18 aún no cuenta (cuenta desde su final + 1 hora: 21:00 + 1 h = 22:00): la del 17')
  ok(V.ultimaSesionCerrada(tp, seg('2026-12-18T22:00:00Z')).fecha === '2026-12-18', 'a las 22:00 UTC (23:00 en España) ya es la del 18/12')
  ok(V.ultimaSesionCerrada(tp, seg('2026-12-17T21:59:00Z')) === null, 'si ninguna ha cerrado del todo, nada')

  // ── 6 · Para el gráfico (§412): vela en curso, mezclar, 4 horas, mensuales, hora de España ──
  // A las 15:10 UTC del 18/12: la de 14:30 cerrada; la de 15:00… no existe en 1 h; con 1 h, la de 14:30 está EN CURSO (14:30 + 1 h > 15:10).
  let g = V.velasGraficoDeYahoo(res, '1h', seg('2026-12-18T15:10:00Z'))
  ok(g.length === 1 && g[0].t === seg('2026-12-18T14:30:00Z') && g[0].enCurso === true && g[0].close === 10.5, '1 h a las 15:10 UTC: solo la de 14:30, en curso')
  g = V.velasGraficoDeYahoo(res, '1h', seg('2026-12-18T21:20:00Z'))
  ok(g.length === 6 && g.at(-1).t === seg('2026-12-18T20:30:00Z') && g.at(-1).enCurso === true && !g.at(-2).enCurso, 'a las 21:20 UTC: las 5 cerradas y la de 20:30 en curso; la de cierre de las 21:00 nunca')
  ok(V.velasGraficoDeYahoo(res, '1h', seg('2026-12-19T10:00:00Z')).every(v => !v.enCurso), 'con la sesión acabada, ninguna en curso')
  const j = { ts: [100, 200], open: [1, 2], high: [1, 2], low: [1, 2], close: [1, 2], volumen: [5, null] }
  const cache = V.velasDeCache(j)
  ok(cache.length === 2 && cache[1].volume === 0 && cache[0].t === 100, 'lo guardado como velas del gráfico (volumen vacío = 0)')
  const mez = V.juntaVelas(cache, [{ t: 200, open: 9, high: 9, low: 9, close: 9, volume: 1 }, { t: 300, open: 3, high: 3, low: 3, close: 3, volume: 1 }])
  ok(mez.length === 3 && mez[1].close === 9 && mez[2].t === 300, 'mezclar: manda lo último de Yahoo y se ordena')
  // 4 horas en Nueva York: las 7 velas de 1 h del 18/12 (14:30 … 20:30 UTC = 9:30 … 15:30) → 9:30–13:30 (4 velas) y 13:30–16:00 (3).
  const h1 = ['14:30', '15:30', '16:30', '17:30', '18:30', '19:30', '20:30'].map((h, i) => ({ t: seg(`2026-12-18T${h}:00Z`), open: 10 + i, high: 20 + i, low: 5 + i, close: 11 + i, volume: 100 }))
  h1[6].enCurso = true
  const h4 = V.juntar4h(h1, 'America/New_York')
  ok(h4.length === 2 && h4[0].t === seg('2026-12-18T14:30:00Z') && h4[1].t === seg('2026-12-18T18:30:00Z'), '4 h: dos velas, a las 14:30 y 18:30 UTC (15:30 y 19:30 en España)')
  ok(h4[0].open === 10 && h4[0].high === 23 && h4[0].low === 5 && h4[0].close === 14 && h4[0].volume === 400, 'la 1.ª: abre 10 (la de 9:30), máximo 23, mínimo 5, cierra 14 (la de 12:30), volumen 4 × 100')
  ok(h4[1].open === 14 && h4[1].high === 26 && h4[1].close === 17 && h4[1].volume === 300 && h4[1].enCurso === true, 'la 2.ª: abre 14, máximo 26, cierra 17, volumen 300; en curso porque lo está su última hora')
  const otroDia = V.juntar4h([...h1.slice(0, 2), { t: seg('2026-12-21T14:30:00Z'), open: 1, high: 1, low: 1, close: 1, volume: 1 }], 'America/New_York')
  ok(otroDia.length === 2 && otroDia[1].t === seg('2026-12-21T14:30:00Z'), 'un día nuevo empieza vela nueva')
  const cr = V.juntar4h([0, 3600, 14400, 18000].map(s => ({ t: seg('2026-12-18T00:00:00Z') + s, open: 1, high: 2, low: 1, close: 1, volume: 1 })), null)
  ok(cr.length === 2 && cr[1].t === seg('2026-12-18T04:00:00Z'), 'sin zona (cripto): tramos de 4 horas en UTC (0:00 y 4:00)')
  // Mensuales: 30/11, 01/12, 02/12, 31/12 (en curso).
  const dd = [['2026-11-30', 5, 6, 4, 5], ['2026-12-01', 6, 9, 5, 7], ['2026-12-02', 7, 8, 3, 6], ['2026-12-31', 6, 7, 6, 7]].map(([date, o, h, l, c]) => ({ date, open: o, high: h, low: l, close: c, volume: 10 }))
  dd[3].enCurso = true
  const mm = V.mensualesDesdeDiarias(dd)
  ok(mm.length === 2 && mm[0].date === '2026-11-30' && mm[1].date === '2026-12-01', 'mensuales: noviembre (fechado el 30, su primer día con sesión en la serie) y diciembre (día 1)')
  ok(mm[1].open === 6 && mm[1].high === 9 && mm[1].low === 3 && mm[1].close === 7 && mm[1].volume === 30 && mm[1].sesiones === 3 && mm[1].enCurso === true, 'diciembre: abre 6, máximo 9, mínimo 3, cierra 7, volumen 30, 3 sesiones, en curso')
  ok(V.mensualesDesdeDiarias(dd.slice(0, 3), { mesEnCurso: (d) => d === '2026-12-01' }).at(-1).enCurso === true, 'el mes de hoy sin acabar, en curso aunque ninguna diaria lo diga')
  ok(V.desfaseZona(seg('2026-12-18T12:00:00Z')) === 3600 && V.desfaseZona(seg('2026-07-15T12:00:00Z')) === 7200, 'hora de España: +1 h en invierno, +2 h en verano')
  ok(V.desfaseZona(seg('2026-12-18T12:00:00Z'), 'America/New_York') === -18000, 'Nueva York en invierno: −5 h')

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo bien.')
  process.exit(fallos ? 1 : 0)
})()
