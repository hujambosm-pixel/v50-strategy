// scripts/comprobaciones/plan-impuesto-julio.js — el impuesto de julio COMO EN LA REALIDAD (docs/builder.md §330): la cuenta paga con la
// liquidez; si no basta, vendiendo lo que NO es una operación abierta (lo que espera de cada estrategia y los activos Buy&Hold, a prorrata
// de su valor); y solo al final, de las operaciones abiertas. A mano con velas inventadas.
//   Estrategia: cruce del cierre sobre su EMA 2 en TEST (la de planes-estrategia.js). Ocioso OCI, plano a 50. 10.000 €, sin costes, ES.
//   · 2019: compra el día 2 a 105 y vende el día 9 a 114 → 10.000 × 114 / 105 = 10.857,14 €; ganancia 857,14 € → impuesto 19 % = 162,86 €.
//   · 2020: vuelve a comprar en junio y sigue DENTRO el 1 de julio. El 20 de junio llegan 1.000 € (aportación extraordinaria): espera en
//     OCI (20 títulos a 50).
//   · 1 de julio: la liquidez es 0 → los 162,86 € salen de OCI (lo que espera). La operación abierta NO se toca (antes se vendía a prorrata
//     de todo, también de TEST).
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b))

;(async () => {
  await C0.prepara(); C0.registra(R)
  const Pl = require(R + '/lib/planes/plan.js')
  const dia = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'Cruce EMA', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
    entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
    salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
    parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
  const PER = [[100, 100, 100, 100], [100, 105, 100, 104], [105, 108, 104, 107], [107, 111, 106, 110], [110, 113, 109, 112], [112, 116, 111, 115],
    [115, 119, 114, 118], [118, 121, 117, 120], [120, 120, 112, 113], [114, 115, 113, 114], [114, 115, 113, 114], [114, 115, 113, 114]]
  // Días seguidos desde el 01/01/2019 hasta el 10/07/2020. La operación 1 empieza el 01/11/2019; la 2, el 01/06/2020: cada día sube 1.
  const fechas = []; for (let k = 0; dia('2019-01-01', k) <= '2020-07-10'; k++) fechas.push(dia('2019-01-01', k))
  const k1 = fechas.indexOf('2019-11-01'), k2 = fechas.indexOf('2020-06-01')
  const barra = (k) => {
    if (k >= k1 && k < k1 + PER.length) return PER[k - k1]
    if (k < k1) return [100, 100, 100, 100]
    if (k < k2) return [114, 114, 114, 114]
    const c = 114 + (k - k2 + 1), o = c - 1   // sube 1 cada día: el cierre siempre sobre su EMA 2
    return [o, c, o, c]
  }
  const vela = (date, [o, h, l, c]) => ({ date, open: o, high: h, low: l, close: c, volume: 1000 })
  const datos = { fechas, qqq: fechas.map(date => ({ date, open: 100, close: 100 })), spy: fechas.map((date, k) => ({ date, open: 100 + k * 0.01, close: 100 + k * 0.01 })), etf: fechas.map(() => null),
    velas: { TEST: fechas.map((f, k) => vela(f, barra(k))), OCI: fechas.map(f => vela(f, [50, 50, 50, 50])) } }
  const pe = { id: 'e', tipo: 'estrategia', estrategia: { id: 'x', name: 'Cruce EMA', definition: EMA, params: { ema: 2 } }, activo: 'TEST', peso: 1, ocioso: 'OCI', aportacionDentro: 'espera', apalancamiento: 1 }
  const plan = { tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [{ fecha: '2020-06-20', importe: 1000 }] },
    impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, costes: null, periodo: { desde: '2019-10-01', hasta: '2020-07-10' }, piezas: [pe],
    reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } } }

  // 1 · Un valor (camino de siempre del motor).
  {
    ok(Pl.validaPlan(plan).length === 0, `plan de un valor con ocioso OCI: válido (${Pl.validaPlan(plan).join(' ')})`)
    const r = Pl.ejecutaPlan(plan, datos, { libro: true }), ops = r.estrategias.e.operaciones
    ok(ops.length === 2 && ops[0].entryDate === dia('2019-11-01', 2) && ops[0].exitDate === dia('2019-11-01', 9) && !ops[1].exitDate, `dos operaciones: la de 2019 y la de 2020, abierta el 1 de julio (${ops.map(t => t.entryDate + '→' + (t.exitDate || 'abierta')).join(', ')})`)
    const g19 = 10000 * 114 / 105 - 10000, T = 0.19 * g19
    const julio = r.libro.movimientos.filter(x => x.fecha === '2020-07-01')
    const imp = julio.find(x => x.tipo === 'impuesto'), vOci = julio.filter(x => x.tipo === 'venta' && x.simbolo === 'OCI').reduce((t, x) => t + x.importe, 0)
    ok(imp && cerca(imp.importe, T), `impuesto de 2019: 857,14 × 19 % = ${T.toFixed(2)} € (obtenido ${imp ? imp.importe.toFixed(2) : '—'})`)
    ok(cerca(vOci, T), `sale de lo que espera (OCI): venta de ${vOci.toFixed(2)} € de OCI`)
    ok(!julio.some(x => x.simbolo === 'TEST'), 'la operación abierta (TEST) NO se toca el 1 de julio')
    // Al final: TEST comprado con 10.857,14 € a la apertura del día de entrada; OCI = 1.000 − 162,86; venta final y su impuesto.
    const px0 = ops[1].pxEntrada ?? ops[1].entryPrice, ud = 10000 * 114 / 105 / px0, pFin = datos.velas.TEST[fechas.length - 1].close
    const g20 = ud * (pFin - px0), esp = ud * pFin + (1000 - T) - 0.19 * g20
    ok(cerca(r.valorNeto, esp), `a mano: ${ud.toFixed(4)} TEST × ${pFin} + OCI ${(1000 - T).toFixed(2)} − impuesto final ${(0.19 * g20).toFixed(2)} = ${esp.toFixed(2)} € (obtenido ${r.valorNeto.toFixed(2)})`)
  }

  // 2 · Una cartera (piezas sueltas): 50 % SPY (Buy&Hold) + 50 % la estrategia. El 1 de julio: liquidez 0 → SPY y OCI a prorrata de lo
  //     que valen; TEST no se toca.
  {
    const cart = { ...plan, formato: 2, cartera: { piezas: [{ id: 'SPY', tipo: 'activo', simbolo: 'SPY', peso: 0.5 }, { ...pe, peso: 0.5 }], aportaciones: 'ahora', normas: [] } }
    delete cart.piezas; delete cart.reparto
    ok(Pl.validaPlan(cart).length === 0, `cartera 50 SPY + 50 estrategia: válida (${Pl.validaPlan(cart).join(' ')})`)
    const r = Pl.ejecutaPlan(cart, datos, { libro: true })
    const julio = r.libro.movimientos.filter(x => x.fecha === '2020-07-01')
    const imp = julio.find(x => x.tipo === 'impuesto'), vS = julio.filter(x => x.tipo === 'venta' && x.simbolo === 'SPY').reduce((t, x) => t + x.importe, 0), vO = julio.filter(x => x.tipo === 'venta' && x.simbolo === 'OCI').reduce((t, x) => t + x.importe, 0)
    ok(imp && imp.importe > 0 && cerca(vS + vO, imp.importe), `el impuesto (${imp ? imp.importe.toFixed(2) : '—'} €) sale de SPY (${vS.toFixed(2)} €) y de OCI (${vO.toFixed(2)} €)`)
    ok(!julio.some(x => x.simbolo === 'TEST'), 'la operación abierta (TEST) NO se toca')
    // A prorrata: lo vendido de cada uno ÷ lo que valía = lo mismo para los dos.
    const k = fechas.indexOf('2020-07-01'), pS = datos.spy[k].open
    const hS = r.libro.movimientos.filter(x => x.simbolo === 'SPY' && x.fecha < '2020-07-01').reduce((t, x) => t + (x.tipo === 'compra' ? 1 : -1) * x.unidades, 0)
    const hO = r.libro.movimientos.filter(x => x.simbolo === 'OCI' && x.fecha < '2020-07-01').reduce((t, x) => t + (x.tipo === 'compra' ? 1 : -1) * x.unidades, 0)
    ok(hS > 0 && hO > 0 && Math.abs(vS / (hS * pS) - vO / (hO * 50)) < 1e-9, `a prorrata: SPY ${(vS / (hS * pS) * 100).toFixed(4)} % de lo que vale y OCI ${(vO / (hO * 50) * 100).toFixed(4)} %`)
  }
  console.log(fallos ? `${fallos} FALLOS` : 'todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
