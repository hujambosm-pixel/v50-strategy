// scripts/comprobaciones/plan-escalones.js — los ESCALONES DE CAÍDA de una parte Buy&Hold del plan (docs/builder.md §306; boceto
// bocetos/plan-escalones.html). Las corre comunes.sh. Termina en 0 si todo da lo esperado. Sin comisiones ni impuestos; cada vela abre y
// cierra al mismo precio (máximo de la vela = cierre).
//
// VELAS INVENTADAS (lunes a viernes desde el 01/02/2021; el plan va del 01/03/2021 al 07/05/2021):
//   S: 100 hasta el 03/03; 89 el 04/03; 85 el 05/03; 79 del 08/03 al 31/03; 100 del 01/04 al 14/04; 88 desde el 15/04.
//   T: 50 siempre.   T2: 50 hasta el 09/03; 60 desde el 10/03 (pasa a cerrar sobre su SMA 3 el 10/03).
// ESCENARIO A · partida 90 % S + 10 % T (90 S y 20 T); escalones de S desde su máximo histórico: −10 % → 80/20, −20 % → 70/30; sin
//   «solo cuando»; vuelve a la partida cuando S está en su máximo histórico (§280; el día en que PASA a cumplirse).
//   · Cierre 04/03: S 89 → caída 11 % → escalón 1. Apertura 05/03 (S 85): 7.650 + 1.000 = 8.650 → 80/20 = 6.920 / 1.730: vende 730 € de S.
//   · 05/03: caída 15 %: nada (el 1 ya gastado, el 2 no llega). Cierre 08/03: 79 → 21 % → escalón 2. Apertura 09/03 (S 79): S vale
//     6.920 ÷ 85 × 79 = 6.431,53 → total 8.161,53 → 70/30 = 5.713,07 / 2.448,46.
//   · Cierre 01/04: S 100 = máximo → vuelve. Apertura 02/04: S 5.713,07 ÷ 79 × 100 = 7.231,73 → total 9.680,19 → 90/10.
//   · Cierre 15/04: S 88 → 12 % → escalón 1 otra vez (rearmado al volver). Apertura 16/04: 8.712,17 ÷ 100 × 88 + 968,02 → 80/20.
//     Final = ese total (precios quietos hasta el final).
// ESCENARIO B · lo mismo con «solo cuando T2 pasa a cerrar por encima de su SMA 3»: arma el 1 (04/03) y el 2 (08/03); el 10/03 T2 cruza →
//   «directo»: escalón 2 el 11/03; «un escalón cada vez»: el 1 el 11/03 y el 2 nunca (no vuelve a cruzar); con «se cumple» (está por
//   encima) en vez de «pasa a»: el 1 el 11/03 y el 2 el 12/03.
// ESCENARIO C · «cada vez» sin volver: S3 = 100; 89 el 04/03; 95 del 08/03 al 12/03; 89 desde el 15/03 → escalón 1 el 05/03, se rearma
//   el 08/03 (caída 5 % < 10 %) y vuelve a actuar el 16/03. Con «una vez», solo el 05/03.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const txt = (x) => JSON.stringify(x)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), W = require(R + '/lib/planes/pesos.js')
  const habiles = (desde, hasta) => { const out = []; for (let d = new Date(desde + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= hasta; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) out.push(d.toISOString().slice(0, 10)) } return out }
  const TODAS = habiles('2021-02-01', '2021-05-07'), F = TODAS.filter(f => f >= '2021-03-01')
  const vela = (date, px) => ({ date, open: px, high: px, low: px, close: px, volume: 1000 })
  const pS = (f) => f < '2021-03-04' ? 100 : f === '2021-03-04' ? 89 : f === '2021-03-05' ? 85 : f < '2021-04-01' ? 79 : f < '2021-04-15' ? 100 : 88
  const pS3 = (f) => f < '2021-03-04' ? 100 : f < '2021-03-08' ? 89 : f < '2021-03-15' ? 95 : 89
  const serie = (fn) => TODAS.map(f => vela(f, fn(f)))
  const velas = { S: serie(pS), T: serie(() => 50), T2: serie(f => f < '2021-03-10' ? 50 : 60), S3: serie(pS3) }
  const plano = F.map(date => ({ date, open: 100, close: 100 }))
  const D = { fechas: F, qqq: plano, spy: plano, etf: F.map(() => null), qqqVelas: plano, velas }
  const plan = (bloque) => ({ tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
    piezas: [bloque], reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null,
    periodo: { desde: F[0], hasta: F[F.length - 1] } })
  const pesos = (ps) => ps.map(([simbolo, peso]) => ({ simbolo, peso }))
  const enMax = (quien) => ({ cada: 'condicion', filas: [{ quien, si: { c: 'enMaximoHistorico', p: { margen: 0 } }, velas: 'diarias' }] })
  const esc = (o = {}, quien = 'S', T = 'T') => ({ mide: { quien, desde: 'maxHist' }, pasos: [{ pct: 10, pesos: pesos([[quien, 0.8], [T, 0.2]]) }, { pct: 20, pesos: pesos([[quien, 0.7], [T, 0.3]]) }], confirma: null, hondo: 'directo', veces: 'una', ...o })
  const bloque = (escalones, volver = enMax('S'), quien = 'S', T = 'T') => ({ id: 'p', tipo: 'pesos', peso: 1, pesos: pesos([[quien, 0.9], [T, 0.1]]), volver, aportaciones: 'ahora', escalones })
  const corre = (b) => { const p = plan(b), e = P.validaPlan(p); if (e.length) throw new Error(e.join(' | ')); return P.ejecutaPlan(p, D) }
  const actos = (r) => r.pesos.p.escalones.historial.filter(h => h.que !== 'arma').map(h => `${h.actua} ${h.que === 'escalon' ? 'E' + h.escalon : h.que}`)

  // ── A ──
  {
    const r = corre(bloque(esc()))
    ok(txt(actos(r)) === txt(['2021-03-05 E1', '2021-03-09 E2', '2021-04-02 partida', '2021-04-16 E1']), `escalón 1 el 05/03, escalón 2 el 09/03, vuelve el 02/04 y el 1 otra vez el 16/04 (${txt(actos(r))})`)
    const h = r.pesos.p.escalones.historial
    const s1 = 6920 / 85 * 79, t1 = 1730, tot1 = s1 + t1, s2 = 0.7 * tot1 / 79 * 100, t2 = 0.3 * tot1, tot2 = s2 + t2, final = 0.9 * tot2 / 100 * 88 + 0.1 * tot2
    ok(cerca(h[0].movido, 730) && cerca(h[0].caida, 11) && cerca(h[0].pesos.S, 0.8), `05/03: mueve 730 € (caída 11 %, a 80/20) (${h[0].movido.toFixed(2)})`)
    ok(cerca(tot1, 8161.529411765) && cerca(h[1].movido, 0.7 * 0 + s1 - 0.7 * tot1) && cerca(h[1].pesos.T, 0.3), `09/03: total 8.161,53 → 70/30, mueve ${h[1].movido.toFixed(2)} €`)
    ok(cerca(tot2, 9680.193) && cerca(h[2].pesos.S, 0.9), `02/04: total ${tot2.toFixed(2)} → vuelve a 90/10`)
    ok(cerca(r.valorNeto, final), `final ${final.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    const est = r.pesos.p.escalones.estados, i = (f) => F.indexOf(f)
    ok(est.length === F.length && est[i('2021-03-04')] === 0 && est[i('2021-03-05')] === 1 && est[i('2021-03-09')] === 2 && est[i('2021-04-02')] === 0 && est[i('2021-04-16')] === 1, 'por día, en qué escalón está (para la franja del «Detalle»)')
    const nunca = corre(bloque(esc(), { cada: 'nunca' }))
    ok(txt(actos(nunca)) === txt(['2021-03-05 E1', '2021-03-09 E2']), `sin volver: se queda en el escalón 2 (${txt(actos(nunca))})`)
    const sin = corre({ ...bloque(null), escalones: undefined, volver: { cada: 'nunca' } })
    ok(cerca(sin.valorNeto, 90 * 88 + 1000) && !sin.pesos, `sin escalones: 90 S + 20 T = ${(90 * 88 + 1000).toFixed(0)} € y nada nuevo en la respuesta`)
  }
  // ── B · «solo cuando» ──
  {
    const conf = (cuando) => ({ filas: [{ quien: 'T2', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }, velas: 'diarias' }], cuando })
    const r = corre(bloque(esc({ confirma: conf('pasa') })))
    const arma = r.pesos.p.escalones.historial.filter(h => h.que === 'arma').map(h => `${h.cumple} E${h.escalon}`)
    ok(txt(arma) === txt(['2021-03-04 E1', '2021-03-08 E2', '2021-04-15 E1']), `arma el 1 el 04/03 y el 2 el 08/03 (y tras volver, el 1 el 15/04: espera un cruce de T2 que ya no llega) (${txt(arma)})`)
    ok(actos(r)[0] === '2021-03-11 E2', `«directo»: escalón 2 el 11/03, cuando T2 cruza (${txt(actos(r))})`)
    const uno = corre(bloque(esc({ confirma: conf('pasa'), hondo: 'uno' })))
    ok(txt(actos(uno).slice(0, 2)) === txt(['2021-03-11 E1', '2021-04-02 partida']), `«un escalón cada vez»: el 1 el 11/03; el 2 espera otro cruce que no llega (${txt(actos(uno))})`)
    const esta = corre(bloque(esc({ confirma: conf('esta'), hondo: 'uno' })))
    ok(txt(actos(esta).slice(0, 2)) === txt(['2021-03-11 E1', '2021-03-12 E2']), `con «se cumple» (está por encima): el 1 el 11/03 y el 2 el 12/03 (${txt(actos(esta))})`)
  }
  // ── C · «cada vez» ──
  {
    const cada = corre(bloque(esc({ veces: 'cada' }, 'S3'), { cada: 'nunca' }, 'S3'))
    ok(txt(actos(cada)) === txt(['2021-03-05 E1', '2021-03-16 E1']), `«cada vez»: se rearma al recuperar y vuelve a actuar el 16/03 (${txt(actos(cada))})`)
    const una = corre(bloque(esc({}, 'S3'), { cada: 'nunca' }, 'S3'))
    ok(txt(actos(una)) === txt(['2021-03-05 E1']), `«una vez»: solo el 05/03 (${txt(actos(una))})`)
  }
  // ── Validación y símbolos ──
  {
    const malo = bloque({ ...esc(), pasos: [{ pct: 20, pesos: pesos([['S', 0.7], ['T', 0.3]]) }, { pct: 10, pesos: pesos([['S', 0.8], ['T', 0.3]]) }] }, { cada: 'banda', puntos: 5 })
    const e = W.validaPiezaPesos(malo).join(' | ')
    ok(/más hondo que el anterior/.test(e) && /sumar 100/.test(e) && /no van con «volver si alguno se separa/.test(e), `avisa: escalón menos hondo, pesos que no suman y «banda» (${e})`)
    const b = bloque(esc({ confirma: { filas: [{ quien: 'T2', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }, velas: 'diarias' }], cuando: 'pasa' } }), enMax('S'), 'S', 'QLD')
    ok(txt(W.simbolosAcciones(b)) === txt(['S', 'T', 'S', 'T']) && txt(W.simbolosFilas(b)) === txt(['S', 'S', 'T2']), 'los símbolos de los escalones se cargan (los que compra, el que mide y los de «solo cuando»)')
  }
  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
