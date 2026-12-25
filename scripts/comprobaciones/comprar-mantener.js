// scripts/comprobaciones/comprar-mantener.js — la estrategia «Buy&Hold» (docs/builder.md §438). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// Lo que se vigila: sin filtros, UNA compra el primer día y hasta el final; con los filtros del Backtesting (de mercado y del activo), las
// MISMAS operaciones que «0 No Strategy»: dentro mientras el filtro deja, fuera cuando bloquea, siempre a la apertura siguiente.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, E = require('./entorno')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = JSON.stringify
;(async () => {
  await C0.prepara(); C0.registra(R)
  const O = require(R + '/lib/operacionesPorFiltro.js'), D = require(R + '/lib/editor/definicion.js'), T = require(R + '/lib/builder/tarjetas.js'), B = require(R + '/lib/buscador.js'), BT = require(R + '/lib/backtester.js')
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'Buy&Hold', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'siempre', p: {} } }, stops: [], salidas: [], parametros: { version: 1, lista: [], restricciones: [] } }
  // 1 · La regla
  const conStop = { ...DEF, stops: [{ id: 'i', tipo: 'porcentaje', pct: 5, motivo: 'stop' }] }, ema = { ...DEF, entrada: { ...DEF.entrada, senal: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } } } }
  ok(D.validaDefinicion(DEF).length === 0 && D.validaDefinicion(ema).some(x => /al menos un stop o una salida/.test(x)), 'se puede guardar sin venta ni stop; cualquier otra, no')
  ok(O.esCompraYMantiene(DEF) && !O.esCompraYMantiene(conStop) && !O.esCompraYMantiene(ema) && !O.esCompraYMantiene(null), 'se reconoce por su regla, no por su nombre')
  ok(T.reglaDe(DEF, {}) === 'Compro el primer día que puedo, a la apertura, y mantengo hasta el final.', `en claro: «${T.reglaDe(DEF, {})}»`)
  const F = ['01', '02', '03', '06'].map(d => ({ date: '2020-01-' + d, open: 10, close: 11 }))
  ok(O.operacionesPorFiltro(F, () => true, { puedeEntrar: d => d >= '2020-01-03' })[0].entryDate === '2020-01-03', 'con una lista que cambia, no compra hasta que el valor entra')
  // 2 · En el Backtesting de una lista
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const dias = []; for (let x = Date.parse('2019-06-03T00:00:00Z'); dias.length < 700; x += 86400000) { const w = new Date(x).getUTCDay(); if (w && w < 6) dias.push(new Date(x).toISOString().slice(0, 10)) }
  const serie = (m) => { let p = 100; const c = dias.map(() => (p *= 1 + m + (rnd() - 0.5) * 0.05)), o = c.map((x, k) => k ? c[k - 1] * (1 + (rnd() - 0.5) * 0.01) : x), ts = dias.map(q => Date.parse(q + 'T13:30:00Z') / 1000)
    return { meta: { firstTradeDate: ts[0], currentTradingPeriod: { regular: { start: ts.at(-1), end: ts.at(-1) + 23400 } } }, timestamp: ts, quote: { open: o, high: c.map((x, k) => Math.max(x, o[k]) * 1.004), low: c.map((x, k) => Math.min(x, o[k]) * 0.996), close: c, volume: c.map(() => 1e6) } } }
  E.estado.foto = { AAA: serie(0.0005), BBB: serie(-0.0003), QQQ: serie(0.0002), '^GSPC': serie(0.0002) }; E.estado.enCurso = false
  for (const q of Object.keys(E.estado.foto)) E.llenaCache(q, { desde: '2019-06-03' })
  const H = require(R + '/pages/api/multibacktest.js').default, ini = dias[200], fin = dias.at(-1)
  const f = (ambito, id) => ({ id, tipo: 'indiceEma', ambito, activo: true, params: { ...(ambito === 'mercado' ? { ticker: '^GSPC' } : {}), periodo: 20, intervalo: 'diario' } })
  const pide = async (filtros, m = {}) => { const r = await E.llama(H, { symbols: ['AAA', 'BBB'], modoAsig: 'slots', weights: {}, cfg: { capitalIni: 10000, years: null, fromDate: ini, toDate: fin }, definicionEditor: DEF, paramsEditor: {}, filtros, intervalo: 'diario', comisiones: { compra: 0, venta: 0, porcentaje: 0 }, ...m }); return JSON.parse(r.cuerpo) }
  const ops = (j, q) => (j.allTrades || []).filter(t => t.symbol === q).map(t => [t.entryDate, +(t.entryPx ?? t.entryPrice).toFixed(6), t.exitDate, +(t.exitPx ?? t.exitPrice).toFixed(6)]).sort()
  const sin = await pide([])
  ok(['AAA', 'BBB'].every(q => ops(sin, q).length === 1 && ops(sin, q)[0][0] === ini && ops(sin, q)[0][2] === fin), `sin filtros: una compra el primer día (${ini}) y hasta el último (${fin}) ${sin.error || ''}`)
  // §441: «B&H Diversif.» compra a la apertura del primer día, como la estrategia: sin comisiones acaban igual
  ok(Math.abs(sin.compoundCurve.at(-1).value - sin.bhCurve.at(-1).value) < 0.01, `«Buy&Hold» y «B&H Diversif.»: ${sin.compoundCurve.at(-1).value.toFixed(2)} y ${sin.bhCurve.at(-1).value.toFixed(2)} €`)
  // §440: el dinero invertido, a su valor de cada día: comprar y mantener es estar invertido al 100 %. A mano, 100 € en algo que va 10 → 20 → 40 y 100 €
  //   parados: 100/200, 200/300 y 400/500 → media 65,56 % (a lo que costó saldría 50, 33 y 20 → 34,4 %).
  const nD = dias.length - 200   // todos los días menos el último, que vende al cierre
  ok(Math.abs(sin.avgCapOccupancy - 100 * (nD - 1) / nD) < 1e-6, `sin filtros, invertido al ${sin.avgCapOccupancy?.toFixed(2)} %`)
  const dd = ['2020-01-01', '2020-01-02', '2020-01-03'], mc = require(R + '/lib/asignaCartera.js').metricasCartera([{ symbol: 'Z', entryDate: dd[0], exitDate: null, entryPrice: 10, _capitalAtEntry: 100, pnlSimple: 0 }], { Z: [10, 20, 40].map((close, k) => ({ date: dd[k], close })) }, dd, 200)
  ok(Math.abs(mc.capInvPct - (50 + 200 / 3 + 80) / 3) < 1e-9, `a mano: ${mc.capInvPct.toFixed(2)} %`)
  // Lo que tiene que salir, calculado aquí: el filtro del día t (cierre sobre su EMA de 20) decide la apertura de t + 1.
  const cierra = (q) => E.estado.foto[q].quote.close, abre = (q) => E.estado.foto[q].quote.open, sobre = (q) => { const c = cierra(q), e = BT.calcEMA(c, 20); return (k) => e[k] == null || c[k] > e[k] }
  const esperadas = (q, libre) => { const out = []; let e = null; for (let k = 200; k < dias.length; k++) { if (e) { if (!libre(k)) { const j = Math.min(k + 1, dias.length - 1), fuera = k + 1 < dias.length ? abre(q)[j] : cierra(q)[k]; out.push([...e, dias[j], +fuera.toFixed(6)]); e = null } } else if (libre(k) && k + 1 < dias.length) e = [dias[k + 1], +abre(q)[k + 1].toFixed(6)] } if (e) out.push([...e, dias.at(-1), +cierra(q).at(-1).toFixed(6)]); return out.sort() }
  const mer = await pide([f('mercado', 'm')]), act = await pide([f('activo', 'a')]), dos = await pide([f('mercado', 'm'), f('activo', 'a')]), sp = sobre('^GSPC')
  for (const [n, j, libre] of [['de mercado', mer, () => sp], ['del activo', act, (q) => sobre(q)], ['los dos a la vez', dos, (q) => { const a = sobre(q); return k => sp(k) && a(k) }]])
    ok(['AAA', 'BBB'].every(q => ops(j, q).length > 3 && txt(ops(j, q)) === txt(esperadas(q, libre(q)))), `con filtro ${n}: ${ops(j, 'AAA').length} y ${ops(j, 'BBB').length} operaciones, entra y sale cuando dice el filtro`)
  // 3 · En «Backtest de un valor»: las mismas
  const { backtestActivo } = require(R + '/lib/backtestActivo.js'), b1 = await backtestActivo({ simbolo: 'AAA', codeJs: { definicion: DEF }, stratParams: '{}', stratName: 'Buy&Hold', capital_ini: 10000, years: null, allocation_pct: 100, filtros: [f('mercado', 'm')], intervalo: 'diario', fromDate: ini, toDate: fin, comisiones: { compra: 0, venta: 0, porcentaje: 0 } }, { fetchAV: require(R + '/pages/api/datos.js').fetchAV })
  ok(txt(b1._nucleo.trades.map(t => [t.entryDate, +(t.entryPx ?? t.entryPrice).toFixed(6), t.exitDate, +(t.exitPx ?? t.exitPrice).toFixed(6)]).sort()) === txt(ops(mer, 'AAA')), `«Backtest de un valor», lo mismo (${b1._nucleo.trades.length} operaciones)`)
  // 4 · En tus listas: se mide con la lista entera
  const tuya = { id: 'x1', name: 'Buy&Hold', definition: DEF, params: {} }, fila = (l, r) => ({ estrategiaId: 'buyhold', regla: B.reglaDeEstrategia(B.MANTENER), listaId: l, tipo: 'casi', r: [r, r, r], sp: { r: [13, 13, 13] } })
  ok(B.paraListas(tuya) === B.MANTENER && B.paraListas({ id: 'e', definition: ema }).id === 'e' && B.resumenDe([fila('a', 20), fila('b', 10)], tuya).texto === 'Referencia: 1 de 2 listas gana al índice', B.resumenDe([fila('a', 20), fila('b', 10)], tuya).texto)
  console.log(fallos ? `comprar-mantener: ${fallos} FALLOS` : 'comprar-mantener: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
