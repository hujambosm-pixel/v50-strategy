// scripts/comprobaciones/plan-senal-regla.js — §341: la condición de regla «Sale la señal de una estrategia» no mira el futuro.
// Si la estrategia compra A LA APERTURA, la regla actúa ese mismo día (a la apertura); si compra con una orden DENTRO DEL DÍA (una rotura
// del máximo, como la «23»), la regla actúa a la apertura del día SIGUIENTE (hasta que la rotura no pasa, no se sabe).
//
// VELAS INVENTADAS (lunes a viernes desde el 01/02/2021; el plan va del 01/03/2021 al 31/03/2021):
//   Q: 50 (máximo 50) hasta el 12/03; el 15/03 cierra a 60 (máximo 60) → cierra sobre su EMA 2; el 16/03 abre a 59, máximo 62, cierre 61;
//      desde el 17/03, 61.
//   Estrategia «apertura»: compra a la apertura siguiente a ese cierre → 16/03 a 59.
//   Estrategia «rotura»: orden stop en el máximo de la vela de la señal (60) → el 16/03 a 60 (dentro del día).
//   Regla de la parte (100 % S): «sale la señal de compra de la estrategia en Q» → 100 % T, «se queda así».
//   · Con «apertura»: actúa el 16/03.   · Con «rotura»: actúa el 17/03 (antes de §341, el 16/03: miraba el futuro).
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = (x) => JSON.stringify(x)

;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), E = require(R + '/lib/planes/estrategia.js')
  const habiles = (desde, hasta) => { const out = []; for (let d = new Date(desde + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= hasta; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) out.push(d.toISOString().slice(0, 10)) } return out }
  const TODAS = habiles('2021-02-01', '2021-03-31'), F = TODAS.filter(f => f >= '2021-03-01')
  const plana = (date, px) => ({ date, open: px, high: px, low: px, close: px, volume: 1000 })
  const velaQ = (f) => f < '2021-03-15' ? plana(f, 50) : f === '2021-03-15' ? { date: f, open: 50, high: 60, low: 50, close: 60, volume: 1000 }
    : f === '2021-03-16' ? { date: f, open: 59, high: 62, low: 59, close: 61, volume: 1000 } : plana(f, 61)
  const velas = { Q: TODAS.map(velaQ), S: TODAS.map(f => plana(f, 100)), T: TODAS.map(f => plana(f, 50)) }
  const plano = F.map(date => ({ date, open: 100, close: 100 }))
  const D = { fechas: F, qqq: plano, spy: plano, etf: F.map(() => null), qqqVelas: plano, velas }
  const senal = { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: 2 } } }
  const def = (orden) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'X', stops: [], entrada: { orden, senal }, salidas: [], parametros: { lista: [], version: 1, restricciones: [] } })
  const est = (orden) => ({ id: 'x', name: 'Cruce de medias 50/200', definition: def(orden), params: {} })
  const plan = (e) => ({ tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
    piezas: [{ id: 'p', tipo: 'pesos', peso: 1, pesos: [{ simbolo: 'S', peso: 1 }], aportaciones: 'ahora',
      normas: [{ arma: { conds: [{ senal: { estrategia: e, activo: 'Q' } }], veces: 'cada' }, hace: { tipo: 'pesos', pesos: [{ simbolo: 'T', peso: 1 }] }, acaba: { tipo: 'queda' } }] }],
    reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null,
    periodo: { desde: F[0], hasta: F[F.length - 1] } })
  const corre = (orden) => { const p = plan(est(orden)), e = P.validaPlan(p); if (e.length) throw new Error(e.join(' | ')); return P.ejecutaPlan(p, D) }
  const actua = (r) => (r.pesos.p.normas?.historial || []).filter(h => h.que === 'pesos').map(h => h.actua)
  // Las operaciones de las dos estrategias, como las ve el plan.
  const ops = (orden) => E.operacionesDe({ activo: 'Q', estrategia: est(orden), velas: 'diarias' }, D, F[0], F[F.length - 1]).ops
  const oA = ops({ tipo: 'apertura' }), oB = ops({ tipo: 'stop', nivel: { campo: 'high', velas: 1 } })
  ok(oA[0]?.entryDate === '2021-03-16' && oA[0]?.entryPrice === 59 && E.entradaAlAbrir({ activo: 'Q' }, D, oA[0]), `«apertura»: compra el 16/03 a 59, a la apertura (${txt(oA[0] && [oA[0].entryDate, oA[0].entryPrice])})`)
  ok(oB[0]?.entryDate === '2021-03-16' && oB[0]?.entryPrice === 60 && !E.entradaAlAbrir({ activo: 'Q' }, D, oB[0]), `«rotura»: compra el 16/03 a 60, dentro del día (${txt(oB[0] && [oB[0].entryDate, oB[0].entryPrice])})`)
  const rA = corre({ tipo: 'apertura' }), rB = corre({ tipo: 'stop', nivel: { campo: 'high', velas: 1 } })
  ok(txt(actua(rA)) === txt(['2021-03-16']), `con «apertura», la regla actúa el 16/03 (${txt(actua(rA))})`)
  ok(txt(actua(rB)) === txt(['2021-03-17']), `con «rotura», la regla actúa el 17/03, cuando ya se sabe (${txt(actua(rB))})`)
  // §341: la línea «Cómo entra y sale» de una parte con estrategia, la de las reglas y la frase de la condición.
  const ES = require(R + '/lib/builder/entraSale.js'), NP = require(R + '/lib/builder/normasPesos.js')
  const d23 = { ...def({ tipo: 'stop', nivel: { campo: 'high', velas: 1 }, ajuste: 'soloBaja' }), stops: [{ id: 't', tipo: 'trailing', si: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'SMA', periodo: 225 } }, nivel: { campo: 'low', velas: 1 }, motivo: 'trailing_exit' }] }
  const l23 = ES.entraSale({ definition: d23, params: {} })
  ok(l23.corta === 'Entra al superar el máximo de la vela de la señal · sale con sus stops (en cuanto el precio los toca)', `como la «23»: «${l23.corta}»`)
  ok(/^Opera con las órdenes de su estrategia/.test(l23.larga) && /Compro con una orden en el máximo de la vela de la señal/.test(l23.larga) && /stop que sube/.test(l23.larga), `el tooltip lo cuenta entero («${l23.larga.slice(0, 90)}…»)`)
  const lA = ES.entraSale({ definition: { ...def({ tipo: 'apertura' }), salidas: [{ tipo: 'condicion', si: senal, motivo: 'x' }] }, params: {} })
  ok(lA.corta === 'Entra a la apertura de la vela siguiente a la señal · sale con sus ventas (a la apertura de la vela siguiente)', `a la apertura: «${lA.corta}»`)
  ok(ES.FRASE_REGLAS === 'Las reglas se miran al cierre y lo que hacen se hace a la apertura de la vela siguiente.', 'la línea de las reglas')
  ok(/actúa el día siguiente, cuando ya se sabe/.test(NP.textoCond({ senal: { estrategia: est({ tipo: 'stop', nivel: { campo: 'high', velas: 1 } }), activo: 'Q' } })) && !/día siguiente/.test(NP.textoCond({ senal: { estrategia: est({ tipo: 'apertura' }), activo: 'Q' } })), 'la condición «sale la señal…» avisa solo con compras dentro del día')
  console.log(fallos ? `plan-senal-regla: ${fallos} fallo(s)` : 'plan-senal-regla: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
