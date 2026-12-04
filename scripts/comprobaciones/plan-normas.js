// scripts/comprobaciones/plan-normas.js — las REGLAS ÚNICAS de una parte Buy&Hold (docs/builder.md §317; lib/planes/normas.js; boceto
// bocetos/reglas-unicas.html). Las corre comunes.sh. Termina en 0 si todo da lo esperado. Sin comisiones ni impuestos; cada vela abre y
// cierra al mismo precio (máximo de la vela = cierre). Las mismas velas inventadas de plan-escalones.js:
//   S: 100 hasta el 03/03; 89 el 04/03; 85 el 05/03; 79 del 08/03 al 31/03; 100 del 01/04 al 14/04; 88 desde el 15/04.
//   T: 50 siempre.   T2: 50 hasta el 09/03; 60 desde el 10/03 (pasa a cerrar sobre su SMA 3 el 10/03).
//   S3: 100; 89 del 04/03 al 05/03; 95 del 08/03 al 12/03; 89 desde el 15/03.
// Parte: 90 % S + 10 % T (90 S y 20 T con 10.000 €), del 01/03/2021 al 07/05/2021.
//
// 1 · LO DE ANTES, CONVERTIDO (normasDesdeViejo), DA LO MISMO: escalones (directo, uno, «solo cuando» pasa / se cumple, cada vez, una
//     vez, «da el dinero a una estrategia», con y sin volver; al volver cada mes con la caída que sigue, se rearman y actúan ya, como
//     antes), «volver a los pesos» cada mes y «si alguno se separa N puntos».
// 2 · DOS REGLAS EL MISMO DÍA: las dos se arman al cierre del 04/03 (S 89, caída 11 %) y actúan a la apertura del 05/03 (S 85; la parte
//     vale 90 × 85 + 20 × 50 = 8.650 €). Manda la de más arriba: si es «pasar a 50/50» → 4.325 € en cada uno = 50,882 S y 86,5 T →
//     final 50,882 × 88 + 86,5 × 50 = 8.802,65 €. Con el orden al revés (20/80 arriba) → 20,353 S y 138,4 T → 8.711,06 €.
// 3 · ESPERA, MOVER Y VOLVER A LOS DE ANTES: se arma el 04/03 (caída ≥ 10 %, una vez por caída); espera a que T2 PASE a cerrar sobre su
//     SMA 3 (el 10/03) → a la apertura del 11/03 (S 79): S 7.110 + T 1.000 = 8.110 €; mueve 20 puntos de la parte de S a T → S 5.488 €
//     (69,468 S) y T 2.622 € (52,44 T). Acaba cuando S está en su máximo histórico (cierre del 01/04) → apertura del 02/04: 6.946,84 +
//     2.622 = 9.568,84 € vuelve a los de antes (90/10) → 86,120 S y 19,138 T. El 15/04 se arma otra vez (máximo nuevo el 01/04) pero T2
//     ya no cruza: final 86,120 × 88 + 19,138 × 50 = 8.535,40 €.
//     Con «pero no antes de 30 velas» no acaba (el 01/04 van 15 velas; después S ya no vuelve a su máximo): final 69,468 × 88 + 2.622.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const txt = (x) => JSON.stringify(x)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), N = require(R + '/lib/planes/normas.js'), W = require(R + '/lib/planes/pesos.js')
  const habiles = (desde, hasta) => { const out = []; for (let d = new Date(desde + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= hasta; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) out.push(d.toISOString().slice(0, 10)) } return out }
  const TODAS = habiles('2021-02-01', '2021-05-07'), F = TODAS.filter(f => f >= '2021-03-01')
  const vela = (date, px) => ({ date, open: px, high: px, low: px, close: px, volume: 1000 })
  const serie = (fn) => TODAS.map(f => vela(f, fn(f)))
  const velas = {
    S: serie(f => f < '2021-03-04' ? 100 : f === '2021-03-04' ? 89 : f === '2021-03-05' ? 85 : f < '2021-04-01' ? 79 : f < '2021-04-15' ? 100 : 88),
    T: serie(() => 50), T2: serie(f => f < '2021-03-10' ? 50 : 60),
    S3: serie(f => f < '2021-03-04' ? 100 : f < '2021-03-08' ? 89 : f < '2021-03-15' ? 95 : 89),
    Q: serie(f => f < '2021-03-15' ? 50 : 60), Q2: serie(f => f < '2021-03-15' ? 50 : f < '2021-03-29' ? 60 : 40),
  }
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
  const T2sma = (cuando) => ({ filas: [{ quien: 'T2', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }, velas: 'diarias' }], cuando })

  // ── 1 · Lo de antes, convertido ──
  {
    const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
      entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
      salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
      parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
    const est = { id: 'x', name: 'Cruce de medias 50/200', definition: EMA, params: { ema: 2 } }
    const dar = (activo, volver = { cada: 'nunca' }) => bloque({ ...esc(), pasos: [{ pct: 10, dar: { pct: 0.1, de: 'S', activo, estrategia: est } }] }, volver)
    const casos = [
      ['escalones con vuelta al máximo', bloque(esc())],
      ['escalones sin volver', bloque(esc(), { cada: 'nunca' })],
      ['«solo cuando» pasa, directo', bloque(esc({ confirma: T2sma('pasa') }))],
      ['«solo cuando» pasa, uno cada vez', bloque(esc({ confirma: T2sma('pasa'), hondo: 'uno' }))],
      ['«solo cuando» se cumple, uno cada vez', bloque(esc({ confirma: T2sma('esta'), hondo: 'uno' }))],
      ['«solo después de un escalón»', bloque(esc(), { ...enMax('S'), soloTrasEscalon: true })],
      ['cada vez, sin volver', bloque(esc({ veces: 'cada' }, 'S3'), { cada: 'nunca' }, 'S3')],
      ['una vez, sin volver', bloque(esc({}, 'S3'), { cada: 'nunca' }, 'S3')],
      ['volver cada mes con la caída que sigue (los escalones se rearman y actúan ya)', bloque(esc({}, 'S3'), { cada: 'mes' }, 'S3')],
      ['da el dinero a una estrategia (abierta al final)', dar('Q')],
      ['da el dinero a una estrategia (salta su stop)', dar('Q2')],
      ['da el dinero y vuelve al máximo', dar('Q', enMax('S'))],
      ['volver a los pesos cada mes', { ...bloque(undefined, { cada: 'mes' }, 'S', 'T2'), escalones: undefined }],
      ['volver si alguno se separa 1 punto', { ...bloque(undefined, { cada: 'banda', puntos: 1 }, 'S', 'T2'), escalones: undefined }],
      ['volver cuando S está en su máximo (sin escalones)', { ...bloque(undefined, enMax('S')), escalones: undefined }],
    ]
    for (const [nombre, b] of casos) {
      const viejo = corre(b), nuevo = corre(N.piezaConNormas(b))
      ok(cerca(viejo.valorNeto, nuevo.valorNeto) && viejo.costes.ordenes === nuevo.costes.ordenes, `${nombre}: ${viejo.valorNeto.toFixed(4)} € = ${nuevo.valorNeto.toFixed(4)} € (${viejo.costes.ordenes} / ${nuevo.costes.ordenes} órdenes)`)
    }
    // §321: pasadas a 3 piezas (lo que hace la pantalla al abrir), dan lo mismo salvo las que esperaban a algo («solo cuando»), que
    // ahora son una condición más de la lista (Sergi aceptó que esas cifras puedan moverse).
    const X = require(R + '/lib/builder/normasPesos.js')
    for (const [nombre, b] of casos) {
      const viejo = corre(b), nb = N.piezaConNormas(b), tres = corre({ ...nb, normas: X.enTresPiezas(nb.normas) }), espera = /solo cuando|solo después/.test(nombre)
      if (espera) console.log(`     (3 piezas, ${nombre}: ${viejo.valorNeto.toFixed(2)} € → ${tres.valorNeto.toFixed(2)} €)`)
      else ok(cerca(viejo.valorNeto, tres.valorNeto) && viejo.costes.ordenes === tres.costes.ordenes, `en 3 piezas, ${nombre}: ${tres.valorNeto.toFixed(4)} € (${tres.costes.ordenes} órdenes)`)
    }
    const n = N.normasDesdeViejo(bloque(esc()))
    ok(n.length === 3 && n[0].hace.tipo === 'partida' && n[1].grupo === 'escalones' && n[2].grupo === 'escalones' && n[1].arma.caida.pct === 10 && n[2].arma.caida.pct === 20, `escalones con vuelta → 1 regla «volver a partida» + 2 escalones enlazados (${txt(n.map(r => r.hace.tipo))})`)
    const conv = corre(N.piezaConNormas(dar('Q2'))).pesos.p.normas
    ok(conv.operaciones?.length === 1 && conv.operaciones[0].exitDate === '2021-03-29', `la estrategia de una regla única: su operación sale en la respuesta (${txt(conv.operaciones?.map(o => o.exitDate))})`)
  }

  // ── 2 · Dos reglas el mismo día: manda la de más arriba ──
  const caida10 = { caida: { quien: 'S', desde: 'maxHist', pct: 10 } }
  const parte = (normas, quien = 'S', T = 'T') => ({ id: 'p', tipo: 'pesos', peso: 1, pesos: pesos([[quien, 0.9], [T, 0.1]]), aportaciones: 'ahora', normas })
  const aPesos = (a, b) => ({ arma: { ...caida10, veces: 'una' }, espera: null, hace: { tipo: 'pesos', pesos: pesos([['S', a], ['T', b]]) }, acaba: { tipo: 'queda' } })
  {
    const r = corre(parte([aPesos(0.5, 0.5), aPesos(0.2, 0.8)])), h = r.pesos.p.normas.historial
    const fin = 4325 / 85 * 88 + 4325 / 50 * 50
    ok(cerca(r.valorNeto, fin), `50/50 arriba y 20/80 abajo: manda la de arriba → ${fin.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    ok(txt(h.map(x => `${x.actua} ${x.norma} ${x.que}`)) === txt(['2021-03-05 1 pesos', '2021-03-05 2 pesos']), `las dos actúan el 05/03 (${txt(h.map(x => `${x.actua} ${x.norma}`))})`)
    const r2 = corre(parte([aPesos(0.2, 0.8), aPesos(0.5, 0.5)])), fin2 = 0.2 * 8650 / 85 * 88 + 0.8 * 8650
    ok(cerca(r2.valorNeto, fin2), `con el orden al revés manda 20/80 → ${fin2.toFixed(2)} € (${r2.valorNeto.toFixed(4)})`)
  }

  // ── 3 · Espera, mover y volver a los de antes ──
  {
    const regla = (acaba) => ({ arma: { ...caida10, veces: 'porCaida' }, espera: T2sma('pasa'), hace: { tipo: 'mover', pct: 20, de: 'S', a: 'T', sobre: 'parte' }, acaba })
    const vuelve = { tipo: 'cond', cond: { filas: enMax('S').filas, cuando: 'esta' }, a: 'antes' }
    const r = corre(parte([regla(vuelve)])), h = r.pesos.p.normas.historial
    const sV = 7110 - 0.2 * 8110, tV = 1000 + 0.2 * 8110, tot = sV / 79 * 100 + tV, fin = 0.9 * tot / 100 * 88 + 0.1 * tot
    ok(txt(h.map(x => `${x.actua} ${x.que}`)) === txt(['2021-03-11 mover', '2021-04-02 acaba']), `se arma el 04/03, actúa el 11/03 (cruce de T2) y acaba el 02/04 (${txt(h.map(x => `${x.cumple || ''}→${x.actua} ${x.que}`))})`)
    ok(h[0].cumple === '2021-03-04' && cerca(h[0].pesos.S, sV / 8110, 1e-9) && cerca(h[0].movido, 1622), `11/03: mueve 1.622 € (20 puntos de 8.110 €) de S a T (${h[0].movido?.toFixed(2)})`)
    ok(cerca(r.valorNeto, fin), `vuelve a 90/10 (los de antes) con ${tot.toFixed(2)} €; final ${fin.toFixed(2)} € (${r.valorNeto.toFixed(4)})`)
    const est = r.pesos.p.normas.estados, i = (f) => F.indexOf(f)
    ok(est[i('2021-03-10')] === 0 && est[i('2021-03-11')] === 1 && est[i('2021-04-01')] === 1 && est[i('2021-04-02')] === 0, 'por día, qué reglas están en curso (11/03 → 01/04)')
    const r2 = corre(parte([regla({ ...vuelve, minVelas: 30 })])), fin2 = sV / 79 * 88 + tV
    ok(cerca(r2.valorNeto, fin2) && r2.pesos.p.normas.historial.length === 1, `«pero no antes de 30 velas»: no acaba; final ${fin2.toFixed(2)} € (${r2.valorNeto.toFixed(4)})`)
    // Sin pieza 2: actúa la apertura siguiente al día en que se arma (05/03, S 85: mueve 20 puntos de 8.650).
    const r3 = corre(parte([{ ...regla({ tipo: 'queda' }), espera: null }])), fin3 = (7650 - 1730) / 85 * 88 + 1000 + 1730
    ok(cerca(r3.valorNeto, fin3), `sin «espera a»: actúa el 05/03; final ${fin3.toFixed(2)} € (${r3.valorNeto.toFixed(4)})`)
    // Una regla que no cambiaría nada no actúa (pasar a 90/10 cuando ya se está en 90/10 justo al empezar).
    const r4 = corre(parte([{ arma: { filas: [{ quien: 'T', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }, velas: 'diarias' }], veces: 'cada' }, espera: null, hace: { tipo: 'pesos', pesos: pesos([['S', 0.9], ['T', 0.1]]) }, acaba: { tipo: 'queda' } }]))
    ok(!r4.pesos.p.normas.historial.length, 'una regla que no cambiaría nada no actúa ni se apunta')
  }

  // ── 4 · Validar ──
  {
    const e1 = N.validaNormas(parte([{ arma: { veces: 'cada' }, espera: null, hace: { tipo: 'mover', pct: 0, de: 'S', a: 'S', sobre: 'x' }, acaba: { tipo: 'estrVende' } }])).join(' | ')
    ok(/falta elegir la condición/.test(e1) && /distinto de dónde sale/.test(e1) && /mayor que 0/.test(e1) && /solo va con «dar/.test(e1), `una regla a medias lo dice (${e1})`)
    const e2 = P.validaPlan(plan({ ...parte([aPesos(0.5, 0.5)]), reglas: [] })).join(' | ')
    ok(/no puede llevar también las reglas o los escalones de antes/.test(e2), 'con las reglas nuevas no valen también las de antes')
    const e3 = N.validaNormas(parte([{ ...aPesos(0.5, 0.5), grupo: 'g' }, aPesos(0.2, 0.8), { ...aPesos(0.3, 0.7), grupo: 'g' }])).join(' | ')
    ok(/tienen que ir seguidos/.test(e3), 'los escalones de un grupo, seguidos')
    ok(!P.validaPlan(plan(parte([aPesos(0.5, 0.5)]))).length, 'una parte con reglas únicas y sin «volver» es válida')
    ok(txt(W.simbolosFilas(parte([{ ...aPesos(0.5, 0.5), espera: T2sma('pasa') }])).sort()) === txt(['S', 'T2']) && txt(W.simbolosAcciones(parte([{ ...aPesos(0.5, 0.5), hace: { tipo: 'mover', pct: 5, de: 'S', a: 'GLD', sobre: 'parte' } }]))) === txt(['S', 'GLD']), 'se cargan las velas de lo que miran y de lo que compran')
  }
  console.log(fallos ? `plan-normas: ${fallos} FALLOS` : 'plan-normas: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
