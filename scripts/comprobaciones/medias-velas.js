// scripts/comprobaciones/medias-velas.js — medias con su propia temporalidad (lib/mediasVelas.js, docs/builder.md §458).
// Las corre comunes.sh. Termina en 0 si todo da lo esperado. Cifras a mano.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b) => Number.isFinite(a) && Math.abs(a - b) < 1e-9

;(async () => {
  await C0.prepara(); C0.registra(R)
  const M = require(R + '/lib/mediasVelas.js'), B = require(R + '/lib/backtester.js'), I = require(R + '/lib/indicadores.js')
  const dias = [['2026-11-30', 10], ['2026-12-01', 20], ['2026-12-02', 30], ['2026-12-03', 40]].map(([date, close]) => ({ date, close }))
  // Velas de 1 h (segundos con la hora de España): dos del 02/12 y dos del 03/12.
  const t = (d, h) => Date.parse(`${d}T${h}:00Z`) / 1000
  const horas = [[t('2026-12-02', '15:30'), 26], [t('2026-12-02', '16:30'), 30], [t('2026-12-03', '15:30'), 36], [t('2026-12-03', '16:30'), 40]].map(([date, close]) => ({ date, close }))
  ok(M.temporalidadDe(horas) === '1h' && M.temporalidadDe(dias) === 'diario', 'se reconocen las velas de 1 hora y las diarias')
  ok(M.modoDeMedia('', '1h') === 'igual' && M.modoDeMedia('diario', '1h') === 'otra' && M.modoDeMedia('diario', 'diario') === 'igual' && M.modoDeMedia('diario', 'semanal') === 'no', 'gráfico = igual; D sobre 1 h = otra; D sobre D = igual; D sobre W = no se dibuja')
  const s = M.mediaEnOtrasVelas(horas, dias, 'diario', 'sma', 3)
  // 02/12: cerrados 10 y 20 + la vela de la hora: (10+20+26)/3 y (10+20+30)/3 = 20. 03/12: 20 y 30 + la hora: 86/3 y 90/3 = 30.
  ok(cerca(s[0], 56 / 3) && cerca(s[1], 20) && cerca(s[2], 86 / 3) && cerca(s[3], 30), 'SMA 3 diaria en velas de 1 h: 18,67 · 20 · 28,67 · 30 (sin usar el cierre futuro)')
  const e = M.mediaEnOtrasVelas(horas, dias, 'diario', 'ema', 2), ed = B.calcEMA(dias.map(d => d.close), 2)
  ok(cerca(e[1], ed[2]) && cerca(e[3], ed[3]), 'al cerrar el día, la EMA 2 diaria en 1 h = la del gráfico diario')
  ok(cerca(e[0], 26 * 2 / 3 + 15 / 3), 'a media sesión: EMA de ayer (15) y el precio de ese momento (26) → 22,33')
  const e3 = M.mediaEnOtrasVelas(horas, dias, 'diario', 'ema', 3), d3 = B.calcEMA(dias.map(d => d.close), 3)
  ok(cerca(e3[1], d3[2]) && cerca(e3[3], d3[3]), 'la primera EMA 3 (arranca como media simple) también coincide con la diaria')
  // 4 h / 1 h sobre 15 min: la vela grande cuenta como cerrada cuando ha pasado su duración.
  const q = [t('2026-12-03', '16:15'), t('2026-12-03', '16:30')].map((date, i) => ({ date, close: [39, 41][i] }))
  const h = M.mediaEnOtrasVelas(q, horas, '1h', 'sma', 2)
  ok(cerca(h[0], (30 + 39) / 2) && cerca(h[1], (36 + 41) / 2), 'SMA 2 de 1 h en 15 min: a las 16:15 la de las 15:30 no ha cerrado; a las 16:30 ya sí')
  ok(M.mediaEnOtrasVelas(horas, [], 'diario', 'ema', 2).every(v => v == null), 'sin sus velas, no se dibuja nada')
  const ind = { tipo: 'medias', medias: [{ activa: true, tipoMA: 'ema', periodo: 20, velas: 'diario' }, { activa: true, tipoMA: 'sma', periodo: 200 }, { activa: false, tipoMA: 'ema', periodo: 9, velas: 'semanal' }] }
  ok(M.temporalidadesQueFaltan([ind], horas).join() === 'diario' && !M.temporalidadesQueFaltan([ind], dias).length, 'solo se piden las velas de las medias encendidas que lo necesitan')
  ok(I.rotuloIndicador(ind) === 'Medias · EMA 20 D · SMA 200', 'el nombre dice la temporalidad: «EMA 20 D»')
  ok(I.saneaIndicadores([{ ...ind, medias: [{ activa: true, periodo: 20, velas: 'diario', trazo: 'puntos' }] }])[0].medias[0].trazo === 'puntos', 'temporalidad y trazo se guardan')

  console.log(fallos ? `${fallos} FALLOS` : 'todo bien')
  process.exit(fallos ? 1 : 0)
})()
