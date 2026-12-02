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
    // §309: «directo» va al más hondo al que LLEGÓ mientras esperaba, aunque al confirmarse ya haya rebotado (S4: −21 % el 08/03 y −15 % desde el 09/03).
    velas.S4 = serie(f => f < '2021-03-04' ? 100 : f < '2021-03-08' ? 89 : f === '2021-03-08' ? 79 : 85)
    const reb = corre(bloque(esc({ confirma: conf('pasa') }, 'S4'), { cada: 'nunca' }, 'S4'))
    ok(actos(reb)[0] === '2021-03-11 E2', `«directo» tras rebotar: escalón 2 el 11/03 aunque ese día la caída sea del 15 % (${txt(actos(reb))})`)
    const uno = corre(bloque(esc({ confirma: conf('pasa'), hondo: 'uno' })))
    ok(txt(actos(uno).slice(0, 2)) === txt(['2021-03-11 E1', '2021-04-02 partida']), `«un escalón cada vez»: el 1 el 11/03; el 2 espera otro cruce que no llega (${txt(actos(uno))})`)
    const esta = corre(bloque(esc({ confirma: conf('esta'), hondo: 'uno' })))
    ok(txt(actos(esta).slice(0, 2)) === txt(['2021-03-11 E1', '2021-03-12 E2']), `con «se cumple» (está por encima): el 1 el 11/03 y el 2 el 12/03 (${txt(actos(esta))})`)
  }
  // §313: «solo después de un escalón». S6: 100, 99 el 08/03 y 105 desde el 09/03 (máximo nuevo sin caída) → sin la casilla vuelve a
  // 90/10 el 10/03 (S ha subido, T no); con la casilla no vuelve (no viene de ningún escalón).
  {
    velas.S6 = serie(f => f < '2021-03-08' ? 100 : f === '2021-03-08' ? 99 : 105)
    const sinC = corre(bloque(esc({}, 'S6'), enMax('S6'), 'S6')), conC = corre(bloque(esc({}, 'S6'), { ...enMax('S6'), soloTrasEscalon: true }, 'S6'))
    ok(sinC.volveres.p.length === 1 && sinC.volveres.p[0].fecha === '2021-03-10', `sin la casilla: vuelve a 90/10 el 10/03 aunque no haya escalón (${txt(sinC.volveres.p.map(v => v.fecha))})`)
    ok(conC.volveres.p.length === 0 && cerca(conC.valorNeto, 90 * 105 + 1000), `con «solo después de un escalón»: no vuelve (${txt(conC.volveres.p.map(v => v.fecha))}, final ${conC.valorNeto.toFixed(2)})`)
    const conA = corre(bloque(esc(), { ...enMax('S'), soloTrasEscalon: true }))
    ok(txt(actos(conA)) === txt(['2021-03-05 E1', '2021-03-09 E2', '2021-04-02 partida', '2021-04-16 E1']), `con la casilla y viniendo de un escalón, vuelve igual (${txt(actos(conA))})`)
  }
  // ── C · «cada vez» ──
  {
    const cada = corre(bloque(esc({ veces: 'cada' }, 'S3'), { cada: 'nunca' }, 'S3'))
    ok(txt(actos(cada)) === txt(['2021-03-05 E1', '2021-03-16 E1']), `«cada vez»: se rearma al recuperar y vuelve a actuar el 16/03 (${txt(actos(cada))})`)
    const una = corre(bloque(esc({}, 'S3'), { cada: 'nunca' }, 'S3'))
    ok(txt(actos(una)) === txt(['2021-03-05 E1']), `«una vez»: solo el 05/03 (${txt(actos(una))})`)
  }
  // ── D · «Da el dinero a una estrategia» (§309) ──
  // Escalón 1 (−10 % de S) da el 10 % de la parte a «EMA2» en Q (compra a la apertura siguiente al cierre que cruza sobre su EMA 2;
  // vende al cruzar por debajo o con el stop del 8 %), y mientras está fuera el dinero espera en S.
  //   Q: 50 hasta el 12/03; 60 desde el 15/03 → cruza al cierre del 15/03 → compra a la apertura del 16/03 a 60.
  //   Q2: igual, y 40 desde el 29/03 → el stop (60 × 0,92 = 55,2) salta a la apertura del 29/03 a 40 (hueco) → vuelve a S a 79.
  //   · 05/03 (S 85): la parte vale 90 × 85 + 1.000 = 8.650 → aparta 865 € = 10,1765 S. · 16/03 (S 79): vende esas S = 803,94 € → 13,399 Q.
  //   · Final (S 88): con Q (abierta): 79,8235 × 88 + 1.000 + 13,399 × 60 = 8.828,41 €.
  //     Con Q2: 13,399 × 40 = 535,96 € → 6,7843 S el 29/03 → (79,8235 + 6,7843) × 88 + 1.000 = 8.621,49 €.
  {
    const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
      entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
      salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
      parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
    velas.Q = serie(f => f < '2021-03-15' ? 50 : 60); velas.Q2 = serie(f => f < '2021-03-15' ? 50 : f < '2021-03-29' ? 60 : 40)
    const est = { id: 'x', name: 'Cruce de medias 50/200', definition: EMA, params: { ema: 2 } }
    const dar = (activo, volver = { cada: 'nunca' }) => bloque({ ...esc(), pasos: [{ pct: 10, dar: { pct: 0.1, de: 'S', activo, estrategia: est } }] }, volver)
    const r = corre(dar('Q')), E = r.pesos.p.escalones
    const uS = 865 / 85, cobra = uS * 79, uQ = cobra / 60
    ok(E.historial[0].que === 'dar' && E.historial[0].actua === '2021-03-05' && cerca(E.historial[0].apartado, 865), `05/03: aparta 865 € de S para la estrategia (${txt(E.historial[0])})`)
    ok(E.operaciones?.length === 1 && E.operaciones[0].entryDate === '2021-03-16' && E.operaciones[0].abierta && cerca(E.operaciones[0].capital, cobra), `compra Q el 16/03 con ${cobra.toFixed(2)} € y sigue abierta al final (${txt(E.operaciones)})`)
    const fin1 = (90 - uS) * 88 + 1000 + uQ * 60
    ok(cerca(r.valorNeto, fin1), `final ${fin1.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    const r2 = corre(dar('Q2')), E2 = r2.pesos.p.escalones, cobra2 = uQ * 40
    ok(E2.operaciones?.length === 1 && E2.operaciones[0].exitDate === '2021-03-29' && cerca(E2.operaciones[0].resultado, cobra2 - cobra), `Q2: vende con el stop el 29/03 a 40 (resultado ${(cobra2 - cobra).toFixed(2)} €) (${txt(E2.operaciones)})`)
    const fin2 = (90 - uS + cobra2 / 79) * 88 + 1000
    ok(cerca(r2.valorNeto, fin2), `Q2: lo cobrado vuelve a S; final ${fin2.toFixed(2)} € (${r2.valorNeto.toFixed(4)})`)
    // Con vuelta (S en su máximo el 01/04 → 02/04): la de Q sigue abierta (no se le corta) y lo demás vuelve a 90/10 sin tocarla.
    const r3 = corre(dar('Q', enMax('S'))), h3 = r3.pesos.p.escalones.historial.map(h => `${h.actua} ${h.que}`)
    const libreS = (90 - uS) * 100, tot = libreS + 1000
    ok(txt(h3) === txt(['2021-03-05 dar', '2021-03-05 escalon', '2021-04-02 partida', '2021-04-16 dar', '2021-04-16 escalon']), `con vuelta: da el 05/03, vuelve el 02/04 y vuelve a dar el 16/04 (${txt(h3)})`)
    ok(cerca(r3.pesos.p.escalones.historial[2].pesos.S, 0.9), 'al volver, lo que no es de la estrategia queda en 90/10')
    const sinVal = W.validaPiezaPesos(bloque({ ...esc(), pasos: [{ pct: 10, dar: { pct: 0.1, de: 'S', activo: '', estrategia: null } }] })).join(' | ')
    ok(/falta el valor en el que opera la estrategia/.test(sinVal) && /falta elegir la estrategia/.test(sinVal), `sin valor ni estrategia, lo dice (${sinVal})`)
    ok(txt(W.simbolosEstrategiasEscalones(dar('Q'))) === txt(['Q']), 'se cargan las velas del valor de la estrategia')
    void tot
    // §310: el «Detalle» (cuándo actuó cada escalón y las operaciones de la estrategia)
    const Dp = require(R + '/lib/builder/detallePlan.js'), pz = plan(dar('Q2')).piezas
    const de = Dp.escalonesDeBloques(r2, pz, F)[0]
    ok(de && de.filas[0].tipo === 'dar' && /^Da 865 € a «Cruce de medias 50\/200» en Q2 \(esperan en S\)$/.test(de.filas[0].que) && de.operaciones.length === 1 && de.pasos[0].frase.startsWith('Escalón 1 (−10 %): da el 10 % de la parte (sale de S)'), `«Detalle»: «${de?.filas[0].que}» y 1 operación de la estrategia`)
    ok(de.tramos[0].estado === 0 && de.tramos[1].estado === 1 && de.tramos[1].desde === '2021-03-05', 'la franja: pesos de partida hasta el 04/03 y escalón 1 desde el 05/03')
    // Con impuestos y comisiones: calcula y lo de la estrategia sigue contado (sin errores ni unidades negativas).
    const pi = { ...plan(dar('Q2', enMax('S'))), impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, costes: { comisionPct: 0.1, comisionMinEur: 1, horquillaPct: {} } }
    const ri = P.ejecutaPlan(pi, D)
    ok(Number.isFinite(ri.valorNeto) && ri.valorNeto > 0 && ri.valorNeto < r2.valorNeto + 1000, `con impuestos y comisiones también calcula (${ri.valorNeto.toFixed(2)} €)`)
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
