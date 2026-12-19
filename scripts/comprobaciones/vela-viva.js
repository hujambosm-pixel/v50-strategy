// scripts/comprobaciones/vela-viva.js — encajar la VELA EN CURSO en las velas del gráfico (lib/velaViva.js, docs/builder.md §415).
// Las corre comunes.sh. Termina en 0 si todo da lo esperado. Cifras a mano (el 01/12/2026 fue martes).
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b) => Number.isFinite(a) && Math.abs(a - b) < 1e-9

;(async () => {
  await C0.prepara(); C0.registra(R)
  const V = require(R + '/lib/velaViva.js')
  const v = (date, o, h, l, c, vol = 100, extra = {}) => ({ date, open: o, high: h, low: l, close: c, volume: vol, ...extra })

  // ── Diarias: lun 30/11 y mar 01/12 (la de hoy, a medias); EMA 10 de ayer 100 en el lunes ──
  const D = [v('2026-11-30', 98, 101, 97, 100, 500, { emaR: 100, emaL: 99 }), v('2026-12-01', 100, 103, 99, 102, 200, { emaR: 100.36, emaL: 99.5 })]
  const r1 = V.fundeVelaViva(D, { velas: [v('2026-11-27', 1, 1, 1, 1), v('2026-11-30', 98, 101, 97, 100, 500), v('2026-12-01', 100, 112, 99, 111, 700)] }, 'diario', { emaRPeriod: 10, emaLPeriod: 11 })
  ok(r1 && r1.length === 2 && r1[1].high === 112 && r1[1].close === 111 && r1[1].volume === 700 && r1[0] === D[0], 'diario: la vela de hoy se pone al día (máx. 112, cierre 111, volumen 700); la de ayer no se toca')
  ok(r1 && cerca(r1[1].emaR, 102) && cerca(r1[1].emaL, 99 + 2 / 12 * 12), 'diario: la EMA 10 de hoy = 100 + 2/11 × (111 − 100) = 102; la EMA 11 = 99 + 2/12 × 12 = 101')
  ok(D[1].close === 102, 'las velas de antes no se cambian (se devuelve otra lista)')
  ok(V.fundeVelaViva(D, { velas: [v('2026-12-01', 100, 103, 99, 102, 200)] }, 'diario', {}) === null, 'diario: si no ha cambiado nada, null (el gráfico no se rehace)')
  const r2 = V.fundeVelaViva(D, { velas: [v('2026-12-02', 103, 104, 102, 103.5, 50)] }, 'diario', { emaRPeriod: 10 })
  ok(r2 && r2.length === 3 && r2[2].date === '2026-12-02' && cerca(r2[2].emaR, 100.36 + 2 / 11 * (103.5 - 100.36)), 'diario: un día nuevo se añade, con su EMA 10 a partir de la de ayer')

  // ── Semanales: la semana del lun 23/11 y la del lun 30/11 (a medias) ──
  const S = [v('2026-11-23', 90, 99, 89, 98, 1000), v('2026-11-30', 98, 101, 97, 100, 500)]
  const dias = [v('2026-11-27', 97, 98, 96, 98, 10), v('2026-11-30', 98, 101, 97, 100, 500), v('2026-12-01', 100, 106, 95, 104, 300), v('2026-12-02', 104, 105, 103, 104.5, 200)]
  const r3 = V.fundeVelaViva(S, { velas: dias }, 'semanal', {})
  ok(r3 && r3.length === 2 && r3[1].date === '2026-11-30' && r3[1].open === 98 && r3[1].high === 106 && r3[1].low === 95 && r3[1].close === 104.5 && r3[1].volume === 1000, 'semanal: la semana del 30/11 con lun + mar + mié: abre 98, máx. 106, mín. 95, cierre 104,5, volumen 500 + 300 + 200 = 1.000')
  ok(r3 && r3[0] === S[0], 'semanal: la semana anterior no se toca (aunque llegue su viernes)')

  // ── Mensuales: noviembre (empieza el lun 02/11) y diciembre (empieza el mar 01/12) ──
  const M = [v('2026-11-02', 80, 99, 79, 98, 5000)]
  const r4 = V.fundeVelaViva(M, { velas: dias }, 'mensual', {})
  ok(r4 && r4.length === 2 && r4[0].close === 100 && r4[1].date === '2026-12-01' && r4[1].open === 100 && r4[1].high === 106 && r4[1].close === 104.5 && r4[1].volume === 500, 'mensual: noviembre se rehace con los días que llegan (en la app llegan 3 meses: el mes entero; aquí, cierre del 30/11: 100) y diciembre empieza el 01/12 (abre 100, máx. 106, cierre 104,5, volumen 500)')

  // ── 1 hora: velas en segundos (hora de España); de Yahoo, segundos UTC (01/12/2026: España = UTC + 1) ──
  const t = (h, m) => Date.UTC(2026, 11, 1, h, m) / 1000
  const H = [v(t(15, 30), 100, 101, 99, 100), v(t(16, 30), 100, 102, 99.5, 101)]
  const r5 = V.fundeVelaViva(H, { velas: [{ t: t(15, 30) - 3600, open: 100, high: 101, low: 99, close: 100, volume: 100 }, { t: t(16, 30) - 3600, open: 100, high: 103, low: 99.5, close: 102.5, volume: 150, enCurso: true }] }, '1h', {})
  ok(r5 && r5.length === 2 && r5[1].date === t(16, 30) && r5[1].high === 103 && r5[1].close === 102.5 && r5[1].volume === 150, '1 h: la vela de las 16:30 (15:30 UTC) se pone al día: máx. 103, cierre 102,5')
  const r6 = V.fundeVelaViva(H, { velas: [{ t: t(17, 30) - 3600, open: 101, high: 101.5, low: 100.5, close: 101.2, volume: 30, enCurso: true }] }, '1h', {})
  ok(r6 && r6.length === 3 && r6[2].date === t(17, 30), '1 h: a las 17:30 empieza una vela nueva y se añade')

  // ── 4 horas: las de 1 hora de hoy se juntan (15:30–19:30 y 19:30–22:00 en España = 9:30–13:30 y 13:30–16:00 en Nueva York) ──
  const H4 = [v(t(15, 30), 100, 104, 98, 103, 400)]
  const unaHora = [15, 16, 17].map((h, k) => ({ t: t(h, 30) - 3600, open: 100 + k, high: 101 + k * 2, low: 99 - k, close: 101 + k, volume: 100 }))
  const r7 = V.fundeVelaViva(H4, { zona: 'America/New_York', velas: unaHora }, '4h', {})
  ok(r7 && r7.length === 1 && r7[0].open === 100 && r7[0].high === 105 && r7[0].low === 97 && r7[0].close === 103 && r7[0].volume === 300, '4 h: 15:30, 16:30 y 17:30 en una vela: abre 100, máx. 105, mín. 97, cierre 103, volumen 300')

  ok(V.fundeVelaViva([], { velas: dias }, 'diario', {}) === null && V.fundeVelaViva(D, { velas: [] }, 'diario', {}) === null, 'sin velas en el gráfico o sin respuesta: nada')
  ok(V.horaCorta(Date.UTC(2026, 11, 1, 17, 42)) === '18:42', 'la hora de la línea, en hora de España: 17:42 UTC → 18:42')

  console.log(fallos ? `vela-viva: ${fallos} fallos` : 'vela-viva: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('ERROR', e); process.exit(2) })
