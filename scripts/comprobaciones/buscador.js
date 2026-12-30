// scripts/comprobaciones/buscador.js — «Mejores combinaciones», en el Backtesting (docs/builder.md §424 y §426). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// A mano: 100 € el 31/12/2016, 200 € el 31/12/2020 y 100 € el 31/12/2024. Son 1.461 días = 4 años justos cada mitad:
//   primera mitad 2^(1/4) − 1 = 18,92 % · segunda 0,5^(1/4) − 1 = −15,91 % · entera 0 % · peor caída 0 / 50 / 50 %.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso'), E = require('./entorno')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = JSON.stringify, cerca = (a, b, e = 0.005) => Math.abs(a - b) < e
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const B = require(R + '/lib/buscador.js'), S = require(R + '/lib/buscadorServidor.js'), A = require(R + '/lib/asignaCartera.js'), P = require(R + '/lib/prioridadCartera.js')
  // 1 · Las cifras por periodo
  const cur = [['2016-12-31', 100], ['2020-12-31', 200], ['2021-01-04', 200], ['2024-12-31', 100]].map(([date, value]) => ({ date, value })), c = B.cifrasDe(cur)
  ok(cerca(c.r[0], 18.92) && cerca(c.r[1], -15.91) && cerca(c.r[2], 0) && txt(c.d.map(Math.round)) === '[0,50,50]', `a mano: ${c.r.map(x => x.toFixed(2)).join(' / ')} % · caídas ${c.d.join(' / ')} %`)
  const solo2 = B.cifrasDe(cur.slice(2)); ok(solo2.r[0] === null && solo2.r[1] !== null, 'si empieza en 2021, la primera mitad queda sin dato')
  // 2 · Los resultados
  // §451: las tres preguntas. S&P 500 = 10 / 10 / 10; todo el screener = 12 / 12 / 12; la lista, según el caso.
  const f = (tipo, r, pct, m = {}) => ({ tipo, listaId: tipo === 'limpia' ? 'ndx_todo' : 'vista:3', estrategiaId: 'e1', r, d: [20, 20, 20], sp: { r: [10, 10, 10] }, azar: pct ? { pct } : null, ...m })
  const refs = (lista, todo = [12, 12, 12]) => ({ 'buyhold|vista:3': { ...f('casi', lista), estrategiaId: 'buyhold' }, 'buyhold|ndx_todo': { ...f('limpia', lista), estrategiaId: 'buyhold' }, ...(todo ? { 'buyhold|vista:0': { ...f('casi', todo), estrategiaId: 'buyhold' } } : {}) })
  const buena = [15, 15, 15], floja = [11, 11, 11], media = [20, 11, 15], si = [95, 96, 99]
  const casos = [['usa', f('casi', [16, 17, 16], si), buena], ['duda', f('casi', [16, 17, 16], [94.9, 99, 99]), buena], ['duda', f('casi', [14, 20, 17], si), buena], ['duda', f('casi', [16, 17, 16], null), buena], ['otra', f('casi', [16, 17, 16], si), floja],
    ['mant', f('casi', [14, 14, 14], si), buena], ['desc', f('casi', [10.5, 10.5, 10.5], si), floja], ['desc', f('casi', [9, 9, 9], si), [8, 8, 8]], ['duda', f('casi', [9, 9, 9], null), media], ['info', f('hoy', [40, 40, 40], null), buena],
    ['usa', f('limpia', [12, 12, 12], si), floja], ['mant', f('limpia', [9, 9, 9], null), floja], ['ref', { ...f('casi', buena), estrategiaId: 'buyhold' }, buena]]
  ok(casos.every(([q, x, l]) => B.resultadoDe(x, refs(l)) === q), `las conclusiones: ${casos.map(([q, x, l]) => (B.resultadoDe(x, refs(l)) === q ? '' : `(era ${q}) `) + B.resultadoDe(x, refs(l))).join(' ')}`)
  ok(B.resultadoDe(casos[0][1], refs(buena, null)) === 'falta' && B.resultadoDe(casos[0][1], {}) === 'falta' && B.resultadoDe(f('limpia', [12, 12, 12], si), refs(floja, null)) === 'usa', 'sin su referencia no concluye; el Nasdaq-100 no necesita la de todo el screener')
  // El filtro: 16 % con caída 20 (0,8 por punto). 15,2 con 15 (1,01) sí; 14,9 con 10 cuesta más de 1 punto: no; 16 con 19 (0,84) mejora poco: no.
  const conF = (r, d) => B.juicioDe({ ...f('casi', [16, 16, 16], si), filtro: { r: [0, 0, r], d: [0, 0, d] } }, refs(buena)).filtro
  ok(conF(15.2, 15) === 2 && conF(14.9, 10) === 0 && conF(16, 19) === 0 && B.juicioDe(f('casi', [16, 16, 16], si), refs(buena)).filtro === null, 'el filtro de mercado: aporta si cae bastante menos y no cuesta más de 1 punto')
  const CF = B.conFiltroDeMercado({ definition: { a: 1 }, params: { intervalo: 'semanal' } }).definition.filtroMercado
  ok(CF.ticker === 'SPY' && CF.si.p.periodo === 40 && B.conFiltroDeMercado({ definition: {}, params: {} }).definition.filtroMercado.si.p.periodo === 200 && B.conFiltroDeMercado({ definition: { filtroMercado: {} } }) === null, 'siempre el mismo filtro: 200 sesiones o 40 semanas; si ya lleva uno, nada')
  // Las referencias que se piden solas
  const CR = require(R + '/lib/calculaCombinaciones.js'), lV = { id: 'vista:3', tipo: 'casi' }, lN = { id: 'ndx_todo', tipo: 'limpia' }, eX = { id: 'e1' }, ped = (pares, filas = {}) => CR.conReferencias({ pares, filas, ajustes: null }).map(p => p.estrategia.id + '|' + p.lista.id).join(' ')
  ok(ped([{ estrategia: eX, lista: lV }]) === 'buyhold|vista:3 buyhold|vista:0 e1|vista:0 e1|vista:3' && ped([{ estrategia: eX, lista: lN }]) === 'buyhold|ndx_todo buyhold|vista:0 e1|vista:0 e1|ndx_todo' && ped([{ estrategia: B.MANTENER, lista: lV }]) === 'buyhold|vista:0 buyhold|vista:3' && ped([{ estrategia: eX, lista: { id: 'lista:a', tipo: 'hoy' } }]) === 'buyhold|lista:a e1|lista:a', 'calcula solo las referencias que faltan')
  // §488: ¿ayuda la lista? La misma estrategia con la lista (r) y con todas las empresas (t). S&P 10; todas las empresas mantenidas, 12; la lista mantenida, 11 (no aporta).
  { const aj8 = { posiciones: 10, capital: 1, comisiones: {} }, m8 = { regla: 'R', motor: 3, ajustes: aj8 }, x8 = (r, m = {}) => ({ ...f('casi', r, si, m8), reglaLista: 'otra', ...m }), t8 = (r, m = {}) => ({ ...refs(floja), z: { ...x8(r, m8), listaId: 'vista:23', reglaLista: B.TODO.regla, ...m } }), j8 = (r, t, m) => { const j = B.juicioDe(x8(r), t8(t, m)); return `${j.ayuda} ${j.clave}` }
    const q8 = [j8([9, 9, 9], [15, 15, 15]), j8([9, 9, 9], [12, 11, 11.5]), j8([9, 9, 9], [8, 8, 8]), j8([9, 9, 9], [8, 20, 14]), j8([9, 9, 9], [15, 15, 15], { regla: 'S' }), j8([9, 9, 9], [15, 15, 15], { ajustes: { ...aj8, posiciones: 5 } }), j8([16, 17, 16], [9, 9, 9])]
    ok(txt(q8) === '["0 otra","0 desc","2 desc","1 otra","null desc","null desc","2 otra"]', `¿ayuda la lista?: ${q8.join(' · ')}`)
    const p8 = { ...x8([15, 15, 15]), listaId: 'vista:23', reglaLista: B.TODO.regla }; ok(B.juicioDe(p8, t8([15, 15, 15])).sinComparar && B.juicioDe({ ...x8([9, 9, 9]), tipo: 'hoy' }, t8([15, 15, 15])).ayuda === null, 'la lista sin filtros no se compara consigo misma, ni las hechas hoy') }
  const wl = B.listasParaBuscar({ vistas: [{ id: 3, nombre: 'V' }], wlLists: [{ id: 'a', name: 'L' }, { id: 'b', name: 'Vacía' }], watchlist: [{ symbol: 'Z', list_ids: ['a'] }, { symbol: 'M', list_ids: ['a'] }, { symbol: 'Z', list_ids: ['a'] }] })
  ok(txt(wl.map(l => [l.id, l.tipo])) === '[["ndx_todo","limpia"],["sp500_todo","limpia"],["vista:3","casi"],["lista:a","hoy"]]' && txt(wl[3].simbolos) === '["M","Z"]', 'las listas: Nasdaq-100, S&P 500, tus vistas y las tuyas con valores')
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } } }, stops: [{ id: 'inicial', tipo: 'porcentaje', pct: 5, motivo: 'stop' }],
    salidas: [{ id: 'media', tipo: 'condicion', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'debajo' } }, precio: 'apertura', motivo: 'media' }], parametros: { version: 1, lista: [] } }
  const aj = { posiciones: 2, capital: 10000, comisiones: { compra: 1, venta: 1, porcentaje: 0 } }, est = { id: 'e1', name: 'P', definition: DEF, params: {} }
  const h1 = B.huellaDe({ estrategia: est, simbolos: ['A'], ajustes: aj })
  ok(h1 === B.huellaDe({ estrategia: { ...est, definition: { ...DEF, nombre: 'Otro' } }, simbolos: ['A'], ajustes: aj }) && h1 !== B.huellaDe({ estrategia: est, simbolos: ['A', 'B'], ajustes: aj }) && h1 !== B.huellaDe({ estrategia: { ...est, definition: { ...DEF, stops: [] } }, simbolos: ['A'], ajustes: aj }), 'cambiar el nombre no obliga a repetir; cambiar la regla o los valores, sí')

  // 3 · El servidor: la fila es la cartera de «Comparar»
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const dias = []; for (let x = Date.parse('2019-06-03T00:00:00Z'); dias.length < 800; x += 86400000) { const w = new Date(x).getUTCDay(); if (w && w < 6) dias.push(new Date(x).toISOString().slice(0, 10)) }
  const serie = (m) => { let p = 100; const c = dias.map(() => (p *= 1 + m + (rnd() - 0.5) * 0.04)), o = c.map((x, k) => k ? c[k - 1] * (1 + (rnd() - 0.5) * 0.01) : x), ts = dias.map(q => Date.parse(q + 'T13:30:00Z') / 1000)
    return { meta: { firstTradeDate: ts[0], currentTradingPeriod: { regular: { start: ts.at(-1), end: ts.at(-1) + 23400 } } }, timestamp: ts, quote: { open: o, high: c.map((x, k) => Math.max(x, o[k]) * 1.004), low: c.map((x, k) => Math.min(x, o[k]) * 0.996), close: c, volume: c.map(() => 1e6) } } }
  E.estado.foto = Object.fromEntries(['AAA', 'BBB', 'CCC', 'DDD'].map(q => [q, serie(0.003)])); E.estado.foto.QQQ = serie(0.0002); E.estado.foto['^GSPC'] = serie(-0.001)
  E.estado.enCurso = false; for (const q of Object.keys(E.estado.foto)) E.llenaCache(q, { desde: '2019-06-03' })
  const H = require(R + '/pages/api/multibacktest.js').default, sims = ['AAA', 'BBB', 'CCC', 'DDD'], entra = dias[400]
  const mascara = { AAA: [[dias[0], '9999-12-31']], BBB: [[dias[0], entra]], CCC: [[entra, '9999-12-31']], DDD: [[dias[0], '9999-12-31']] }
  const cuerpo = B.cuerpoDe({ estrategia: est, simbolos: sims, peticion: { regla: 'indice', n: null, nombre: 'X', conReferencias: true, mascara, elegidos: {} }, ajustes: aj })
  cuerpo.cfg.fromDate = dias[150]; cuerpo.cfg.toDate = dias.at(-1); delete cuerpo.strategyId; cuerpo.definicionEditor = DEF; cuerpo.paramsEditor = {}
  const pide = async (m) => { const r = await E.llama(H, { ...cuerpo, ...m }); return { s: r.status, j: JSON.parse(r.cuerpo) } }
  const comp = (await pide({})).j, uno = await pide({ buscador: { copias: 40, ordenes: 10, semilla: 'a' } }), fila = uno.j
  if (uno.s !== 200) console.log(uno.s, txt(fila).slice(0, 300), txt(comp).slice(0, 200))
  ok(uno.s === 200 && cerca(fila.final, comp.compoundCurve.at(-1).value, 1e-6) && cerca(fila.d[2], comp.maxDDFloatCompound, 1e-3) && fila.ops === comp.allTrades.length, `la misma cartera que «Comparar»: ${fila.final?.toFixed(2)} € y ${fila.ops} operaciones`)
  ok(fila.sp && fila.qqq && fila.r[2] > fila.sp.r[2] && fila.azar?.n === 40 && fila.azar.pct.every(x => x >= 0 && x <= 100) && fila.orden[0] <= fila.orden[1], `gana al índice (${fila.r[2]} frente a ${fila.sp.r[2]}): copias ${txt(fila.azar?.pct)} · orden ${txt(fila.orden)}`)
  ok(txt((await pide({ buscador: { copias: 40, ordenes: 10, semilla: 'a' } })).j) === txt(fila), 'la misma semilla da lo mismo')
  E.estado.foto['^GSPC'] = serie(0.02); E.llenaCache('^GSPC', { desde: '2019-06-03' }); require(R + '/lib/cachePreciosServidor.js').vaciaMemoriaPrecios()
  const pierde = (await pide({ buscador: { copias: 40, ordenes: 10 } })).j
  ok(pierde.r[2] < pierde.sp.r[2] && pierde.azar === null && !(pierde.r[2] > pierde.sp.r[2]), 'si no gana al índice, no gasta tiempo en copias')
  // §426: con el final ya cubierto por lo guardado, no se pregunta a Yahoo y la fila es la misma.
  const C = require(R + '/lib/cachePreciosServidor.js'), ini = dias[620], fin = dias[780], conFin = async (m) => { C.vaciaMemoriaPrecios(); E.estado.yahoo.length = 0; const c = { ...cuerpo, ...m, cfg: { ...cuerpo.cfg, fromDate: ini, toDate: fin } }, r = await E.llama(H, c, { cache: true }); return { j: JSON.parse(r.cuerpo), y: [...E.estado.yahoo] } }
  const sinSaber = await conFin({ buscador: { copias: 0, ordenes: 0 } })   // las velas guardadas no llegan al principio pedido y no se sabe desde cuándo cotiza: se pregunta
  for (const q of [...sims, 'QQQ', '^GSPC']) E.ESTADO.set(q, { revisado_en: '2022-06-24T00:00:00Z', sesion: { firstTradeDate: Date.parse(dias[0]) / 1000 } })
  const rap = await conFin({ buscador: { copias: 0, ordenes: 0 } }), len = await conFin({})
  ok(sinSaber.y.length > 0 && rap.y.length === 0 && len.y.length > 0 && cerca(rap.j.final, len.j.compoundCurve.at(-1).value, 1e-6), `sin preguntar a Yahoo (${rap.y.length} llamadas; «Comparar», ${len.y.length}) y con el mismo final: ${rap.j.final?.toFixed(2)} €`)
  // §427: Yahoo deja un día sin precio, pero está guardado: se queda, en su sitio.
  const ultD = dias.at(-3), F0 = E.estado.foto.AAA, entera = F0.quote.close; C.vaciaMemoriaPrecios(); E.ESTADO.clear()
  E.estado.foto.AAA = { ...F0, quote: { ...F0.quote, close: entera.map((x, k) => dias[k] === ultD ? null : x) } }
  const DD = require(R + '/pages/api/datos.js'), pideAAA = () => C.conCachePrecios({ headers: { 'x-supa-jwt': 'h.e.y', [C.CABECERA_CACHE]: '1' } }, () => DD.fetchAVDetalle('AAA', 6))
  const lg = console.log; console.log = () => {}; const cd = await pideAAA(); console.log = lg; E.estado.foto.AAA = F0; C.vaciaMemoriaPrecios()
  ok(cd.origen === 'cache' && cd.data.some(v => v.date === ultD) && cd.data.every((v, k) => !k || v.date > cd.data[k - 1].date), `un día que Yahoo borra (${ultD}) sale de lo guardado`)
  // 4 · Las copias: solo compran en los días permitidos, a la apertura, y venden con las reglas de la estrategia
  const q = E.estado.foto.AAA.quote, bars = dias.map((date, k) => ({ date, open: q.open[k], high: q.high[k], low: q.low[k], close: q.close[k], volume: 1 })), I = require(R + '/lib/editor/interprete.js')
  const reales = I.interpreta(DEF, bars, {}, {}).trades.filter(t => t.entryDate >= dias[150]), ar = { symbol: 'AAA', data: bars.slice(150), dataCal: bars, startDate: dias[150], trades: reales }
  const vs = S.valoresParaCopias([ar], (_, d) => d < entra), ix = new Map(bars.map((b, i) => [b.date, i]))
  let ocup = 0; for (const t of reales) ocup += [...Array(ix.get(t.exitDate) - ix.get(t.entryDate))].filter((_, k) => ix.get(t.entryDate) + 1 + k < 400).length
  ok(vs[0].velas.length === 250 && cerca(vs[0].tasa, Math.min(1, reales.length / Math.max(250 - ocup, reales.length)), 1e-12), `la frecuencia: ${reales.length} compras entre ${250 - ocup} velas libres`)
  const ops = []; for (let k = 0; k < 60; k++) ops.push(...S.operacionesAlAzar({ ...vs[0], tasa: 0.1 }, DEF, {}, {}, rnd))
  const bien = ops.every(t => t.entryDate >= dias[150] && t.entryDate < entra && t.entryPrice === bars[ix.get(t.entryDate)].open)
  const vende = ops.filter(t => !t._virtualClose).every(t => { const e = ix.get(t.entryDate), r = I.interpreta(DEF, bars, {}, { entradasForzadas: new Set([e]) }).trades[0]; return r.exitDate === t.exitDate && r.exitPrice === t.exitPrice })
  ok(ops.length > 200 && bien && vende, `${ops.length} compras al azar: en sus días, a la apertura y con la venta de la regla`)
  // …y su reparto es el mismo: con las operaciones REALES da la cartera real.
  const real = (await pide({ conCandidatos: true })).j.candidatosAzar, dm = {}, di = {}
  for (const a of real.activos) { dm[a.symbol] = a.fechas.map((date, k) => ({ date, close: a.cierra[k] })); di[a.symbol] = Object.fromEntries(a.fechas.map((d, k) => [d, k])) }
  const punt = P.creaPuntuador({ ...real.opciones, dataMap: dm, dateIdxMap: di }), cands = real.activos.flatMap(a => a.candidatos.map(x => { const y = { ...x }; delete y._ps; y._ps = punt(y); return y }))
  ok(A.asignaCartera(cands, real.opciones).ejecutadas.length === fila.ops, 'el reparto de las copias, con las operaciones reales, hace las mismas compras')

  // §437: Buy&Hold de la lista. A mano, 1.000 €: el día 1, 500 € en A (a 10) y 500 € en B (a 20); el día 3 sale A (a 15 = 750 €) y entra C (a 50 = 15 acciones).
  //   El último día, C a 60 (900 €) y B a 30 (750 €): 1.650 €. Con 1 € por compra: 49,9 × 15 = 748,50 → 14,95 de C → 897 + 24,95 × 30 = 748,50 → 1.645,50 €.
  //   Si B deja de cotizar el día 2 (cierre, 22): 550 € más para C → 1.300 ÷ 50 × 60 = 1.560 €.
  const ML = require(R + '/lib/mantenerLista.js').mantieneLista, F = ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-06'], ve = (l, i0 = 0) => l.map(([open, close], k) => ({ date: F[k + i0], open, close }))
  const vA = ve([[10, 11], [12, 14], [15, 1], [1, 1]]), vB = ve([[20, 21], [21, 22], [23, 28], [29, 30]]), vC = ve([[40, 41], [42, 45], [50, 55], [56, 60]]), masc = { A: [[F[0], F[2]]], B: [[F[0], '9999-12-31']], C: [[F[2], '9999-12-31']] }
  const man = (x) => ML({ activos: [{ symbol: 'A', data: vA }, { symbol: 'B', data: vB }, { symbol: 'C', data: vC }], fechas: F, mascara: masc, capitalIni: 1000, ...x }), fm = (x) => man(x).curva.at(-1).value
  ok(cerca(fm({}), 1650, 1e-9) && cerca(man({}).curva[0].value, 1075, 1e-9) && man({}).ops === 3 && JSON.stringify(man({}).pesos.map(([s, p]) => [s, Math.round(p)])) === '[["C",55],["B",45]]' && cerca(fm({ comisiones: { compra: 1 } }), 1645.5, 1e-9), `Buy&Hold de la lista, a mano: ${fm({})} € y, con 1 € por compra, ${fm({ comisiones: { compra: 1 } })} €`)
  ok(cerca(fm({ activos: [{ symbol: 'A', data: vA }, { symbol: 'B', data: vB.slice(0, 2) }, { symbol: 'C', data: vC }] }), 1560, 1e-9), 'un valor que deja de cotizar se vende a su último cierre')
  // Sin máscara: A y B el día 1 y C, que empieza a cotizar el día 3, con su parte guardada: 100 × 1 + (1.000 ÷ 3) × (0,1 + 1,5 + 1,2) = 933,33 €
  ok(cerca(fm({ mascara: null, activos: [{ symbol: 'A', data: vA }, { symbol: 'B', data: vB }, { symbol: 'C', data: vC.slice(2) }] }), 1000 / 3 * 2.8, 1e-9), 'una lista de hoy: quien aún no cotiza tiene su parte guardada')
  const cm = B.cuerpoDe({ estrategia: B.MANTENER, simbolos: sims, peticion: { regla: 'indice', n: null, nombre: 'X', conReferencias: true, mascara, elegidos: {} }, ajustes: B.ajustesPara(B.MANTENER, aj) }); cm.cfg.fromDate = dias[150]; cm.cfg.toDate = dias.at(-1)
  const rm = await E.llama(H, { ...cm, buscador: { mantener: true } }), jm = JSON.parse(rm.cuerpo)
  const libre = ML({ activos: sims.map(s => ({ symbol: s, data: dias.map((date, k) => ({ date, open: E.estado.foto[s].quote.open[k], close: E.estado.foto[s].quote.close[k] })).slice(150) })), fechas: dias.slice(150), mascara, capitalIni: 10000, comisiones: aj.comisiones }).curva.at(-1).value
  ok(rm.status === 200 && cerca(jm.final, libre, 1e-6) && jm.azar === null && jm.mayor?.peso > 0 && Number.isFinite(jm.mayor.sin) && jm.sp && B.resultadoDe({ ...jm, estrategiaId: 'buyhold' }) === 'ref', `y por el servidor, sin estrategia: ${jm.final?.toFixed(2)} €${jm.error || ''}`)

  // 5 · La pantalla
  B.INDICES_LISTA.length = 1   // §463: la pantalla se comprueba con una sola lista de índice
  const React = require('react'), { createRoot } = require('react-dom/client'), Pan = require(R + '/components/backtesting/Buscador.js'), espera = async (g) => { for (let k = 0; k < 400; k++) { const x = g(); if (x) return x; await new Promise(r => setTimeout(r, 50)) } return null }
  const caja = document.createElement('div'); document.body.appendChild(caja)
  const guardado = {}, BD = {}, llamadas = [], alm = { getItem: k => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = v } }, pedidas = [], abiertas = []
  const base = { ...fila, sp: fila.sp }, api = async (u, o) => { if (u === '/api/replay-vista') return { ok: false, status: 500, json: async () => ({ error: 'sin fotos' }) }; const b = JSON.parse(o.body); pedidas.push(b); return { ok: true, status: 200, json: async () => b.strategyId === 'e2' ? { ...base, r: [1, 1, -50], azar: null } : base } }
  const desordena = (x) => Array.isArray(x) ? x.map(desordena) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(k => [k, desordena(x[k])])) : x   // como el jsonb de la base
  const bd = (u, o) => {   // la tabla de la base, en memoria: el upsert no toca en_hoy
    const m = o.method || 'GET', k = decodeURIComponent((u.match(/clave=eq.([^&]+)/) || [])[1] || ''); llamadas.push(m)
    if (bd.falla) return { ok: false, status: 500, json: async () => ({ message: 'caída' }) }
    if (m === 'POST') for (const x of JSON.parse(o.body)) BD[x.clave] = { en_hoy: false, ...BD[x.clave], ...x }
    if (m === 'PATCH') Object.assign(BD[k], JSON.parse(o.body))
    if (m === 'DELETE') delete BD[k]
    return { ok: true, status: 200, json: async () => Object.values(BD).map(x => desordena(JSON.parse(txt(x)))) }
  }
  const props = { estrategias: [est, { ...est, id: 'e2', name: 'Q' }, { id: 'c', name: 'De código', code_js: 'x' }], vistas: [], wlLists: [{ id: 'a', name: 'L' }], watchlist: [{ symbol: 'AAA', list_ids: ['a'] }], capital: 10000, comisiones: { compra: 0.36, venta: 0, porcentaje: 0 },
    apiFetch: api, base: () => ({ url: 'u', headers: {}, fetch: async (u, o = {}) => /backtesting_combinaciones/.test(u) ? bd(u, o) : ({ ok: true, json: async () => /miembros/.test(u) ? [{ simbolo: 'AAA', simbolo_yahoo: 'AAA', nombre: 'A', desde: '2010-01-01', hasta: null, excluido_motivo: null }] : [{ simbolo: 'AAA' }] }) }), vista: 'buscar', onVista: () => {}, onAbrir: (x) => abiertas.push(x), almacen: alm }
  createRoot(caja).render(React.createElement(Pan.default, props))
  await espera(() => caja.conAtributo('data-buscar')[0] && !/Leyendo/.test(caja.textContent))
  ok(/Calcular 3 combinaciones/.test(caja.textContent) && /¿Qué combinación gana al S&P 500\?/.test(caja.textContent), 'al empezar: dos estrategias de tarjetas (la de código, no) y el Buy&Hold, en el Nasdaq-100')
  D.pulsa(caja.conAtributo('data-buscar')[0]); await espera(() => caja.conAtributo('data-fila').length === 3 && caja.conAtributo('data-buscar')[0])
  const ref0 = pedidas.shift()
  ok(ref0.buscador.mantener === true && ref0.strategyId === null && ref0.isNoStrategy === true && caja.conAtributo('data-fila')[0].getAttribute('data-fila') === 'buyhold|ndx_todo' && caja.conAtributo('data-en-hoy').length === 2, 'el Buy&Hold de la lista, arriba, sin estrategia ni interruptor')
  ok(caja.conAtributo('data-frente-lista').map(x => x.textContent).join() === '—,0,0,−' + (base.r[2] + 50).toFixed(1).replace('.', ','), 'frente a la lista: ' + caja.conAtributo('data-frente-lista').map(x => x.textContent).join(' '))
  ok(pedidas.length === 2 && pedidas[0].buscador.copias === B.COPIAS && pedidas[0].filtros.length === 0 && pedidas[0].cfg.fromDate === B.DESDE && pedidas[0].universo.regla === 'indice' && pedidas[0].comisiones.compra === 0.36, 'pide cada combinación con el cuerpo de «Comparar», sin filtros')
  ok(caja.conAtributo('data-fila')[1].getAttribute('data-fila') === 'e1|ndx_todo' && caja.conAtributo('data-resultado', 'mant').length + caja.conAtributo('data-resultado', 'desc').length >= 1 && /comprar y mantener/.test(caja.textContent), 'la tabla: primero la que gana; cada una con su conclusión')
  ok(Object.keys(BD).length === 3 && !JSON.parse(guardado[B.CLAVE_BUSCADOR] || '{"filas":{}}').filas['e1|ndx_todo'], 'lo calculado se guarda en la base, no en el navegador')
  D.pulsa(caja.conAtributo('data-buscar')[0]); await new Promise(r => setTimeout(r, 300)); await espera(() => caja.conAtributo('data-buscar')[0])
  ok(pedidas.length === 2, 'otra vez «Calcular»: lo ya calculado no se repite (está guardado)')
  D.pulsa(caja.conAtributo('data-fila')[2]); await espera(() => /Q/.test(caja.conAtributo('data-detalle-buscador')[0].textContent.slice(0, 3)))
  ok(/El azar no se calcula, porque no gana al S&P 500/.test(caja.conAtributo('data-detalle-buscador')[0].textContent) && caja.conAtributo('data-pregunta').length === 4 && caja.conAtributo('data-conclusion').length === 1, 'pulsar una fila enseña su detalle: la conclusión y las cuatro preguntas')
  const anchos = caja.conAtributo('data-barra').map(x => parseFloat(x.childNodes[1].style.width)), cab = caja.conAtributo('data-cabecera-cifras')
  ok(cab.length >= 2 && cab.every(x => x.textContent === 'CAGRPeor caída') && Math.max(...anchos) === 100 && /La barra más larga es el CAGR más alto/.test(caja.conAtributo('data-nota-barras')[0].textContent), 'encima de las cifras, «CAGR» y «Peor caída»; la barra del CAGR más alto, entera')
  const nPed = pedidas.length, antesF = BD['e2|ndx_todo'].fila; D.pulsa(caja.conAtributo('data-calcular-filtro')[0]); await espera(() => BD['e2|ndx_todo'].fila.filtro)
  const pf = pedidas[nPed]; ok(pedidas.length === nPed + 1 && pf.strategyId === undefined && pf.definicionEditor.filtroMercado.ticker === 'SPY' && pf.buscador.copias === 0 && txt(BD['e2|ndx_todo'].fila.filtro.r) === txt(base.r) && BD['e2|ndx_todo'].fila.huella === antesF.huella, '«Calcular con el filtro»: la misma combinación con el filtro, guardada en su fila')
  await espera(() => caja.conAtributo('data-pregunta', 'filtro')[0].conAtributo('data-barra').length === 2); pedidas.length = nPed
  ok(caja.conAtributo('data-pregunta', 'filtro')[0].conAtributo('data-barra').length === 2, 'y sale en su pregunta')
  D.pulsa(caja.conAtributo('data-abrir-comparar')[0]); ok(abiertas[0]?.clave === 'e2|ndx_todo' && abiertas[0].ajustes.posiciones === 10, '«Abrir en Comparar» manda la fila')
  D.pulsa(caja.conAtributo('data-en-hoy')[0]); await espera(() => BD['e1|ndx_todo'].en_hoy && caja.conAtributo('data-en-hoy', 'si').length)
  ok(BD['e1|ndx_todo'].en_hoy === true && BD['e2|ndx_todo'].en_hoy === false && caja.conAtributo('data-en-hoy', 'si').length === 1, 'el interruptor de «Para hoy» se guarda')
  ok(/-?\d|—/.test(caja.conAtributo('data-frente-azar')[1].textContent) && caja.conAtributo('data-frente-azar')[2].textContent === '—' && caja.conAtributo('data-pastilla-velas').length === 2, 'cada fila: frente al azar (la que no gana, —), sus velas y su fecha')
  bd.falla = true; D.pulsa(caja.conAtributo('data-en-hoy')[0]); await espera(() => caja.conAtributo('data-aviso-base')[0]); bd.falla = false
  ok(caja.conAtributo('data-en-hoy', 'si').length === 1 && /caída/.test(caja.conAtributo('data-aviso-base')[0].textContent), 'si la base falla, lo dice y deja el interruptor como estaba')
  // Una vista: cambiar un filtro avisa y se vuelve a pedir; cambiar sus columnas, no.
  const V = require(R + '/lib/screener/vista.js'), v1 = V.vistaNueva({ on: ['roce'] }), v2 = V.vistaNueva({ on: ['roce'], valores: { roce: 40 } })
  ok(B.reglaDeVista(v1) !== B.reglaDeVista(v2) && B.reglaDeVista(v1) === B.reglaDeVista({ ...v1, columnas: ['per'], pegRazonable: 3 }), 'la regla de una vista: sus filtros, no sus columnas')
  // §439: filtros que no se conocen en todo el pasado
  const EF = require(R + '/lib/screener/enFecha.js'), FL = require(R + '/lib/screener/filtros.js').FILTROS_ACTIVOS.map(f => f.id), sinL = (o) => ({ ...V.vistaNueva(o), universo: { sp500: true, ndx: true, listas: false } }), avisados = FL.filter(id => B.avisoDePasado(sinL({ on: [id] })))
  ok(txt(avisados.sort()) === txt(FL.filter(id => id === 'pegEsp' || !EF.CAMPOS_FOTO.includes(id)).sort()) && /17\/06\/2024/.test(B.avisoDePasado(sinL({ on: ['pegEsp', 'roce'] }))) && B.avisoDePasado(sinL({ on: ['roce'] })) === null && B.avisoDePasado(v1) === null && B.reglaDeVista(v1) === B.reglaDeVista({ ...v1, universo: { ...v1.universo, listas: false } }) && B.listasParaBuscar({ vistas: [{ id: 1, nombre: 'V', vista: v1 }] }).find(l => l.id === 'vista:1').sinListas === true && B.VISTA_DE_TODO.vista.universo.listas === false && B.VISTA_DE_TODO.vista.universo.sp500 === true, 'avisa de los filtros que las fotos del pasado no tienen: ' + avisados.join(', '))
  BD['e1|vista:7'] = { clave: 'e1|vista:7', en_hoy: true, fila: { ...BD['e1|ndx_todo'].fila, clave: 'e1|vista:7', listaId: 'vista:7', lista: 'Vista «W»', tipo: 'casi', reglaLista: B.reglaDeVista(v1) } }
  const monta = async (p) => { const c = document.createElement('div'); document.body.appendChild(c); createRoot(c).render(React.createElement(Pan.default, { ...props, ...p })); await espera(() => c.conAtributo('data-fila', 'e1|vista:7')[0]); return c }
  const con = (v) => [{ id: 7, nombre: 'W', vista: v }], a1 = await monta({ vistas: con(v1) }), a2 = await monta({ vistas: con(v2) }), a3 = await monta({ vistas: [] }), a4 = await monta({ vistas: null })
  const avisa = (x) => x.conAtributo('data-fila', 'e1|vista:7')[0].conAtributo('data-antigua').map(y => y.getAttribute('title')).join()
  ok(avisa(a1) === '' && /Los filtros de esa vista, o las empresas que mira en cada fecha, han cambiado/.test(avisa(a2)) && /Esa vista del screener ya no existe/.test(avisa(a3)) && avisa(a4) === '', 'cambiar un filtro de la vista, o borrarla, lo avisa; mientras se leen, no')
  D.pulsa(a1.conAtributo('data-borrar-fila', 'e1|vista:7')[0]); await espera(() => !BD['e1|vista:7'])
  ok(!BD['e1|vista:7'] && Object.keys(BD).length === 3, 'la papelera borra solo esa fila')
  // Lo de antes, guardado en el navegador: se sube una vez.
  const viejo = { [B.CLAVE_BUSCADOR]: txt({ v: 1, filas: { 'e2|lista:a': { ...BD['e2|ndx_todo'].fila, clave: 'e2|lista:a', listaId: 'lista:a', lista: 'Tu lista «L»', tipo: 'hoy' } } }) }
  const c3 = document.createElement('div'); document.body.appendChild(c3); createRoot(c3).render(React.createElement(Pan.default, { ...props, almacen: { getItem: k => viejo[k] ?? null, setItem: (k, v) => { viejo[k] = v } } })); await espera(() => BD['e2|lista:a'] && !/e2\|lista/.test(viejo[B.CLAVE_BUSCADOR]))
  ok(BD['e2|lista:a'] && BD['e1|ndx_todo'].en_hoy === true && !/e2\|lista/.test(viejo[B.CLAVE_BUSCADOR]), 'lo que había en el navegador pasa a la base sin pisar lo que ya estaba')
  delete BD['e2|lista:a']
  const c2 = document.createElement('div'); document.body.appendChild(c2); createRoot(c2).render(React.createElement(Pan.default, { ...props, estrategias: [{ ...est, definition: { ...DEF, stops: [] } }] })); await espera(() => c2.conAtributo('data-fila').length === 2)
  ok(c2.conAtributo('data-fila').length === 2 && /La estrategia ha cambiado/.test(c2.textContent), 'si la estrategia cambia, la fila lo avisa; la de una borrada no sale')
  console.log(fallos ? `buscador: ${fallos} FALLOS` : 'buscador: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
