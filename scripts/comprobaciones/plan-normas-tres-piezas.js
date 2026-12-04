// scripts/comprobaciones/plan-normas-tres-piezas.js — lo nuevo del motor de las reglas de una parte Buy&Hold (docs/builder.md §320;
// lib/planes/normas.js; boceto bocetos/reglas-tres-piezas.html). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
// Sin comisiones ni impuestos; cada vela abre y cierra al mismo precio (máximo = mínimo = cierre). Del 01/03/2021 al 07/05/2021, 10.000 €.
// Velas inventadas (las de antes del 01/03 sirven de historia: todas a su primer precio):
//   S:  100 hasta el 03/03; 89 el 04/03; 85 el 05/03; 79 del 08/03 al 31/03; 100 del 01/04 al 14/04; 88 desde el 15/04.
//   S4: 100 hasta el 03/03; 89 del 04/03 al 09/03; 95 del 10/03 al 19/03; 101 desde el 22/03 (máximo nuevo).
//   S6: 100 hasta el 03/03; 79 desde el 04/03.        T: 50 siempre.        T3: 50 hasta el 11/03; 60 desde el 12/03.
//   TQ: 50 hasta el 09/03; 60 del 10/03 al 19/03; 40 desde el 22/03.
//   BT: 50 hasta el 11/03; 70 del 12/03 al 19/03; 80 del 22/03 al 26/03; 90 desde el 29/03.
//   T5: 50 hasta el 09/03; 100 del 10/03 al 19/03; 120 desde el 22/03.          L: 100 siempre.
// (La media de 3 es simple: «cierra sobre su SMA 3» = el cierre es MAYOR que la media de los 3 últimos cierres, hoy incluido.)
//
// 1 · «HA CAÍDO» FRENTE A «ESTÁ AHORA», EN UNA LISTA CON «Y». Parte 90 % S4 + 10 % T3 (90 S4 y 20 T3). Regla: S4 cae un 10 % desde su
//     máximo histórico Y T3 cierra sobre su SMA 3 → mover 20 puntos de la parte de S4 a T3 (se queda).
//     «Ha caído»: la caída del 04/03 se recuerda aunque S4 rebote a 95; T3 cruza el 12/03 (viernes) → apertura del 15/03: S4 90 × 95 =
//     8.550 + T3 20 × 60 = 1.200 → 9.750 €; mueve 1.950 € → S4 6.600 € (69,474) y T3 3.150 € (52,5). Final: 6.600 / 95 × 101 + 3.150 =
//     10.166,84 €.  «Está ahora»: el 12/03 S4 solo está un 5 % abajo → no actúa → 90 × 101 + 20 × 60 = 10.290 €.
// 2 · «SE CUMPLIÓ EN LAS ÚLTIMAS N VELAS». Lo mismo, pero en vez de la caída: «S4 PASA a cerrar bajo su SMA 3» (el 04/03) en las últimas
//     N velas. Del 04/03 al 12/03 van 7 velas (04, 05, 08, 09, 10, 11, 12): con N = 7 actúa (10.166,84 €); con N = 3, no (10.290 €).
// 3 · «SEGÚN LO QUE HAYA CAÍDO» (escalones). Parte 90 % S + 10 % T. S ha caído: escalón 1 (10 %) → 80/20; escalón 2 (20 %) → 70/30.
//     04/03 cae un 11 % → apertura del 05/03 (S 85): 90 × 85 + 1.000 = 8.650 € → 80/20 → S 6.920 € y T 1.730 €. 08/03 cae un 21 % →
//     apertura del 09/03 (S 79): 6.920 / 85 × 79 + 1.730 = 8.161,53 € → 70/30. El 01/04 S vuelve a 100 (igual a su máximo, no lo supera):
//     no se olvida nada. Final: 0,7 × 8.161,53 / 79 × 88 + 0,3 × 8.161,53.
//     DIRECTO AL MÁS HONDO: con S6 (de 100 a 79 de golpe el 04/03) se arman los dos el mismo día → solo actúa el 2 (70/30) el 05/03.
// 4 · «O TQQQ O BTAL, EL QUE DÉ PRIMERO LA ENTRADA» (caso de Sergi del 04/12). Parte 100 % en liquidez. Regla 1: TQ pasa a cerrar sobre
//     su SMA 3 → 100 % TQ hasta que cierre bajo ella (vuelve a liquidez). Regla 2: igual con BT. Las dos «solo si no hay otra en curso».
//     TQ cruza el 10/03 → 11/03 compra a 60 (166,667). BT cruza el 12/03, pero TQ está en curso: no hace nada. TQ cierra bajo su media el
//     22/03 → 23/03 vende a 40 → 6.666,67 €. Con BT «el día en que pasa a cumplirse», la siguiente entrada es el 29/03 (90 > 83,33) →
//     30/03 compra a 90, que ya no se mueve: final 6.666,67 €.
//     Con BT «cualquier día que se cumple»: el 23/03 (80 > 76,67) se arma → 24/03 compra a 80 → final 6.666,67 / 80 × 90 = 7.500 €.
// 5 · «50 % EN CADA UNO SI ESTÁ SOBRE SU MEDIA» (caso de Sergi del 04/12). Parte 100 % en liquidez. TQ sobre su SMA 3 → mover el 50 %
//     de la parte de la liquidez a TQ; TQ bajo su SMA 3 → vender TQ a liquidez. Igual con BT. 11/03: 5.000 € a TQ a 60 (83,333). 15/03:
//     la parte vale 83,333 × 60 + 5.000 = 10.000 → 5.000 € a BT a 70 (71,429). 23/03: TQ se vende a 40 → 3.333,33 €; BT vuelve a pasar
//     a cumplirse el 22/03, pero ya no hay liquidez que mover: no actúa; el 29/03 vuelve a pasar → 30/03 mueve 3.333,33 € a BT a 90
//     (ya no se mueve). Final: 3.333,33 + 71,429 × 90 = 9.761,90 €.
// 6 · EL PESO DE UN SÍMBOLO EN LA PARTE. 50 % L + 50 % T5 (50 L, 100 T5). El 10/03 T5 vale 10.000 € de 15.000 (66,7 % > 60 %) → el 11/03
//     vuelve a 50/50 → 75 L y 75 T5. Final: 75 × 100 + 75 × 120 = 16.500 € (sin la regla, 5.000 + 100 × 120 = 17.000 €).
// 7 · LA CAÍDA DEL PLAN. 100 % S (100 S). El 05/03 el plan cae un 15 % (85) → 08/03, a 79: 7.900 € → 50 % S y 50 % liquidez (50 S y
//     3.950 €). Final: 50 × 88 + 3.950 = 8.350 €.
// 8 · «CONDICIÓN CON PASOS». 90 % S + 10 % T. Con pasos: «S cae un 10 % desde su máximo histórico» (toca el 04/03) → 80/20 el 05/03 →
//     final 6.920 / 85 × 88 + 1.730 = 8.894,24 €.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const txt = (x) => JSON.stringify(x)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), N = require(R + '/lib/planes/normas.js')
  const habiles = (desde, hasta) => { const out = []; for (let d = new Date(desde + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= hasta; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) out.push(d.toISOString().slice(0, 10)) } return out }
  const TODAS = habiles('2021-02-01', '2021-05-07'), F = TODAS.filter(f => f >= '2021-03-01')
  const vela = (date, px) => ({ date, open: px, high: px, low: px, close: px, volume: 1000 })
  const serie = (fn) => TODAS.map(f => vela(f, fn(f)))
  const velas = {
    S: serie(f => f < '2021-03-04' ? 100 : f === '2021-03-04' ? 89 : f === '2021-03-05' ? 85 : f < '2021-04-01' ? 79 : f < '2021-04-15' ? 100 : 88),
    S4: serie(f => f < '2021-03-04' ? 100 : f < '2021-03-10' ? 89 : f < '2021-03-22' ? 95 : 101),
    S6: serie(f => f < '2021-03-04' ? 100 : 79),
    T: serie(() => 50), T3: serie(f => f < '2021-03-12' ? 50 : 60),
    TQ: serie(f => f < '2021-03-10' ? 50 : f < '2021-03-22' ? 60 : 40),
    BT: serie(f => f < '2021-03-12' ? 50 : f < '2021-03-22' ? 70 : f < '2021-03-29' ? 80 : 90),
    T5: serie(f => f < '2021-03-10' ? 50 : f < '2021-03-22' ? 100 : 120),
    L: serie(() => 100),
  }
  const plano = F.map(date => ({ date, open: 100, close: 100 }))
  const D = { fechas: F, qqq: plano, spy: plano, etf: F.map(() => null), qqqVelas: plano, velas }
  const plan = (bloque) => ({ tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
    piezas: [bloque], reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null,
    periodo: { desde: F[0], hasta: F[F.length - 1] } })
  const pesos = (ps) => ps.map(([simbolo, peso]) => ({ simbolo, peso }))
  const parte = (ps, normas) => ({ id: 'p', tipo: 'pesos', peso: 1, pesos: pesos(ps), aportaciones: 'ahora', normas })
  const corre = (b) => { const p = plan(b), e = P.validaPlan(p); if (e.length) throw new Error(e.join(' | ')); return P.ejecutaPlan(p, D) }
  const errores = (b) => P.validaPlan(plan(b))
  const sma3 = (quien, lado, extra = {}) => ({ filas: [{ quien, si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado } }, velas: 'diarias' }], ...extra })
  const caida = (quien, pct, modo) => ({ caida: { quien, desde: 'maxHist', pct, ...(modo ? { modo } : {}) } })
  const queda = { tipo: 'queda' }
  const hist = (r) => r.pesos.p.normas.historial

  // ── 1 · «Ha caído» frente a «está ahora» ──
  {
    const regla = (modo) => ({ arma: { conds: [caida('S4', 10, modo), { ...sma3('T3', 'encima'), union: 'Y' }], veces: 'porCaida' }, hace: { tipo: 'mover', pct: 20, de: 'S4', a: 'T3', sobre: 'parte' }, acaba: queda })
    const fin = 6600 / 95 * 101 + 3150
    const r = corre(parte([['S4', 0.9], ['T3', 0.1]], [regla('ha')]))
    ok(cerca(r.valorNeto, fin), `«ha caído un 10 % en esta caída» Y T3 sobre su SMA 3: actúa el 15/03 → ${fin.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    ok(txt(hist(r).map(h => `${h.cumple}→${h.actua} ${h.que}`)) === txt(['2021-03-12→2021-03-15 mover']), `se cumple el 12/03 y actúa el 15/03 (${txt(hist(r).map(h => `${h.cumple}→${h.actua}`))})`)
    const r2 = corre(parte([['S4', 0.9], ['T3', 0.1]], [regla('esta')]))
    ok(cerca(r2.valorNeto, 10290) && hist(r2).length === 0, `«está ahora un 10 % abajo»: el 12/03 solo está un 5 % → no actúa → 10.290 € (${r2.valorNeto.toFixed(4)})`)
    const r3 = corre(parte([['S4', 0.9], ['T3', 0.1]], [{ ...regla(undefined) }]))
    ok(cerca(r3.valorNeto, r2.valorNeto), `sin «modo», como «está ahora» (lo de siempre): ${r3.valorNeto.toFixed(2)} €`)
  }

  // ── 2 · «Se cumplió en las últimas N velas» ──
  {
    const regla = (n) => ({ arma: { conds: [{ ...sma3('S4', 'debajo'), cuando: 'pasa', ultimas: n }, { ...sma3('T3', 'encima'), union: 'Y' }], veces: 'cada' }, hace: { tipo: 'mover', pct: 20, de: 'S4', a: 'T3', sobre: 'parte' }, acaba: queda })
    const r7 = corre(parte([['S4', 0.9], ['T3', 0.1]], [regla(7)])), r3 = corre(parte([['S4', 0.9], ['T3', 0.1]], [regla(3)]))
    ok(cerca(r7.valorNeto, 6600 / 95 * 101 + 3150), `«S4 pasó a cerrar bajo su SMA 3 en las últimas 7 velas» (el 04/03) Y T3 cruza el 12/03 → actúa (${r7.valorNeto.toFixed(2)} €)`)
    ok(cerca(r3.valorNeto, 10290), `en las últimas 3 velas, no → 10.290 € (${r3.valorNeto.toFixed(2)})`)
  }

  // ── 3 · «Según lo que haya caído» (escalones) ──
  {
    const regla = (quien) => ({ arma: { conds: [caida(quien, 10, 'ha')], veces: 'porCaida' }, acaba: queda,
      hace: { tipo: 'escalones', pasos: [{ pct: 10, hace: { tipo: 'pesos', pesos: pesos([[quien, 0.8], ['T', 0.2]]) } }, { pct: 20, hace: { tipo: 'pesos', pesos: pesos([[quien, 0.7], ['T', 0.3]]) } }] } })
    const r = corre(parte([['S', 0.9], ['T', 0.1]], [regla('S')])), v9 = 6920 / 85 * 79 + 1730, fin = 0.7 * v9 / 79 * 88 + 0.3 * v9
    ok(cerca(r.valorNeto, fin), `escalón 1 el 05/03 (80/20) y escalón 2 el 09/03 (70/30) → ${fin.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    ok(txt(hist(r).map(h => `${h.actua} ${h.norma}`)) === txt(['2021-03-05 1', '2021-03-09 2']), `en el historial, los dos escalones (${txt(hist(r).map(h => `${h.actua} ${h.norma}`))})`)
    ok(txt(r.pesos.p.normas.origen) === txt([{ norma: 1, escalon: 1 }, { norma: 1, escalon: 2 }]), `«origen»: las dos son la regla 1, escalones 1 y 2 (${txt(r.pesos.p.normas.origen)})`)
    const r6 = corre(parte([['S6', 0.9], ['T', 0.1]], [regla('S6')])), h6 = hist(r6)
    ok(h6.length === 1 && h6[0].actua === '2021-03-05' && h6[0].norma === 2 && cerca(h6[0].pesos.S6, 0.7, 1e-6), `directo al más hondo: S6 cae un 21 % de golpe → solo el escalón 2 (70/30) el 05/03 (${txt(h6.map(h => `${h.actua} ${h.norma}`))})`)
    const n = N.expandeNormas([regla('S')]).normas
    ok(n.length === 2 && n[0].arma.conds[0].caida.pct === 10 && n[1].arma.conds[0].caida.pct === 20 && n[0].grupo === n[1].grupo && n[1].acaba.tipo === 'queda', 'por dentro: un grupo de 2 reglas con el % de su escalón')
    ok(errores(parte([['S', 0.9], ['T', 0.1]], [{ ...regla('S'), arma: { ...sma3('T', 'encima'), veces: 'cada' } }])).some(e => /condición de caída/.test(e)), '«según lo que haya caído» sin una condición de caída: lo dice')
    ok(errores(parte([['S', 0.9], ['T', 0.1]], [{ ...regla('S'), hace: { tipo: 'escalones', pasos: [{ pct: 20, hace: { tipo: 'partida' } }, { pct: 10, hace: { tipo: 'partida' } }] } }])).some(e => /más hondo/.test(e)), 'escalones que no van de menos a más hondo: lo dice')
  }

  // ── 4 · O TQ o BT, el que dé primero la entrada ──
  {
    const regla = (s, cuando) => ({ soloLibre: true, arma: { ...sma3(s, 'encima'), veces: 'cada', ...(cuando ? { cuando } : {}) }, hace: { tipo: 'pesos', pesos: pesos([[s, 1]]) },
      acaba: { tipo: 'cond', cond: sma3(s, 'debajo'), a: 'partida' } })
    const r = corre(parte([['LIQUIDEZ', 1]], [regla('TQ'), regla('BT')]))
    ok(cerca(r.valorNeto, 10000 / 60 * 40), `BT cruza con TQ en curso: no hace nada → ${(10000 / 60 * 40).toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    ok(txt(hist(r).map(h => `${h.actua} ${h.norma} ${h.que}`)) === txt(['2021-03-11 1 pesos', '2021-03-23 1 acaba', '2021-03-30 2 pesos']), `TQ entra el 11/03 y sale el 23/03; BT, en su siguiente cruce, el 30/03 (${txt(hist(r).map(h => `${h.actua} ${h.norma} ${h.que}`))})`)
    const r2 = corre(parte([['LIQUIDEZ', 1]], [regla('TQ'), regla('BT', 'esta')]))
    ok(cerca(r2.valorNeto, 10000 / 60 * 40 / 80 * 90), `con BT «cualquier día que se cumple»: entra el 24/03 a 80 → 7.500 € (${r2.valorNeto.toFixed(4)})`)
    ok(hist(r2).some(h => h.actua === '2021-03-24' && h.norma === 2), `BT actúa el 24/03 (${txt(hist(r2).map(h => `${h.actua} ${h.norma} ${h.que}`))})`)
  }

  // ── 5 · 50 % en cada uno si está sobre su media ──
  {
    const entra = (s) => ({ arma: { ...sma3(s, 'encima'), veces: 'cada' }, hace: { tipo: 'mover', pct: 50, de: 'LIQUIDEZ', a: s, sobre: 'parte' }, acaba: queda })
    const sale = (s) => ({ arma: { ...sma3(s, 'debajo'), veces: 'cada' }, hace: { tipo: 'vender', de: s, a: 'LIQUIDEZ' }, acaba: queda })
    const r = corre(parte([['LIQUIDEZ', 1]], [entra('TQ'), sale('TQ'), entra('BT'), sale('BT')]))
    const fin = 5000 / 60 * 40 + 5000 / 70 * 90
    ok(cerca(r.valorNeto, fin), `TQ y BT, 50 % cada uno mientras están sobre su media → ${fin.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    ok(txt(hist(r).map(h => `${h.actua} ${h.norma}`)) === txt(['2021-03-11 1', '2021-03-15 3', '2021-03-23 2', '2021-03-30 3']), `entra TQ el 11/03, BT el 15/03, sale TQ el 23/03 y lo vendido va a BT el 30/03 (${txt(hist(r).map(h => `${h.actua} ${h.norma}`))})`)
  }

  // ── 6 · El peso de un símbolo en la parte ──
  {
    const r = corre(parte([['L', 0.5], ['T5', 0.5]], [{ arma: { peso: { simbolo: 'T5', op: 'mas', pct: 60 }, veces: 'cada' }, hace: { tipo: 'partida' }, acaba: { tipo: 'momento' } }]))
    ok(cerca(r.valorNeto, 16500), `T5 pasa del 60 % de la parte el 10/03 → vuelve a 50/50 el 11/03 → 16.500 € (${r.valorNeto.toFixed(4)})`)
    ok(txt(hist(r).map(h => h.actua)) === txt(['2021-03-11']), `actúa una vez, el 11/03 (${txt(hist(r).map(h => h.actua))})`)
    ok(errores(parte([['L', 0.5], ['T5', 0.5]], [{ arma: { peso: { simbolo: 'T5', op: 'mucho', pct: 60 }, veces: 'cada' }, hace: { tipo: 'partida' }, acaba: { tipo: 'momento' } }])).some(e => /más o menos/.test(e)), 'un peso sin «más / menos»: lo dice')
  }

  // ── 7 · La caída del plan ──
  {
    const r = corre(parte([['S', 1]], [{ arma: { caidaPlan: 15, veces: 'una' }, hace: { tipo: 'pesos', pesos: pesos([['S', 0.5], ['LIQUIDEZ', 0.5]]) }, acaba: queda }]))
    ok(cerca(r.valorNeto, 8350), `el plan cae un 15 % el 05/03 → 50 % a liquidez el 08/03 a 79 → 8.350 € (${r.valorNeto.toFixed(4)})`)
  }

  // ── 8 · Condición con pasos ──
  {
    const def = { version: 1, mientras: null, paso1: { filas: [{ mov: 'cae', pct: 10, desde: 'maxHist', quien: 'S', cuando: 'toca' }] }, paso2: null, anula: null, veces: 'cada', empieza: 'nunca' }
    const r = corre(parte([['S', 0.9], ['T', 0.1]], [{ arma: { conPasos: def, veces: 'cada' }, hace: { tipo: 'pesos', pesos: pesos([['S', 0.8], ['T', 0.2]]) }, acaba: queda }]))
    ok(cerca(r.valorNeto, 6920 / 85 * 88 + 1730), `con pasos «S cae un 10 % desde su máximo histórico» → 80/20 el 05/03 → ${(6920 / 85 * 88 + 1730).toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    const conCompra = { ...def, paso1: { filas: [{ mov: 'cae', pct: 10, desde: 'compra', quien: 'S', cuando: 'toca' }] } }
    ok(errores(parte([['S', 0.9], ['T', 0.1]], [{ arma: { conPasos: conCompra, veces: 'cada' }, hace: { tipo: 'partida' }, acaba: queda }])).some(e => /Replay/.test(e)), '«tu última compra» en un plan: lo dice')
  }

  // ── 9 · Avisos de las listas ──
  ok(errores(parte([['S', 1]], [{ arma: { conds: [{ conds: [caida('S', 10)] }], veces: 'cada' }, hace: { tipo: 'partida' }, acaba: queda }])).some(e => /dentro de otra/.test(e)), 'una lista dentro de otra: lo dice')
  ok(errores(parte([['S', 1]], [{ arma: { conds: [caida('S', 10), caida('S', 20)], veces: 'cada' }, hace: { tipo: 'partida' }, acaba: queda }])).some(e => /«Y» u «O»/.test(e)), 'la 2.ª condición sin «Y» u «O»: lo dice')
  ok(errores(parte([['S', 1]], [{ arma: { ...caida('S', 10), ultimas: 0 }, veces: 'cada', hace: { tipo: 'partida' }, acaba: queda }])).length > 0, '«en las últimas 0 velas»: lo dice')

  console.log(fallos ? `\nplan-normas-tres-piezas: ${fallos} FALLOS` : '\nplan-normas-tres-piezas: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
