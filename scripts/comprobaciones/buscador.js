// scripts/comprobaciones/buscador.js — «Buscar», en el Backtesting (docs/builder.md §424). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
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
  const f = (tipo, r, pct) => ({ tipo, r, sp: { r: [10, 10, 10] }, azar: pct ? { pct } : null })
  const casos = [['dem', f('limpia', [11, 12, 11], [95, 96, 99])], ['pro', f('casi', [11, 12, 11], [99, 99, 99])], ['pro', f('limpia', [9, 20, 14], [99, 99, 99])], ['pro', f('limpia', [11, 12, 11], [94.9, 99, 99])],
    ['pro', f('limpia', [11, 12, 11], null)], ['no', f('limpia', [15, 5, 10], [99, 99, 99])], ['info', f('hoy', [40, 40, 40], null)]]
  ok(casos.every(([q, x]) => B.resultadoDe(x) === q), `los resultados: ${casos.map(([, x]) => B.resultadoDe(x)).join(' ')}`)
  const wl = B.listasParaBuscar({ vistas: [{ id: 3, nombre: 'V' }], wlLists: [{ id: 'a', name: 'L' }, { id: 'b', name: 'Vacía' }], watchlist: [{ symbol: 'Z', list_ids: ['a'] }, { symbol: 'M', list_ids: ['a'] }, { symbol: 'Z', list_ids: ['a'] }] })
  ok(txt(wl.map(l => [l.id, l.tipo])) === '[["ndx_todo","limpia"],["vista:3","casi"],["lista:a","hoy"]]' && txt(wl[2].simbolos) === '["M","Z"]', 'las listas: Nasdaq-100, tus vistas y las tuyas con valores')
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
  ok(pierde.r[2] < pierde.sp.r[2] && pierde.azar === null && B.resultadoDe({ ...pierde, tipo: 'limpia' }) === 'no', 'si no gana al índice, no gasta tiempo en copias')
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

  // 5 · La pantalla
  const React = require('react'), { createRoot } = require('react-dom/client'), Pan = require(R + '/components/backtesting/Buscador.js'), espera = async (g) => { for (let k = 0; k < 400; k++) { const x = g(); if (x) return x; await new Promise(r => setTimeout(r, 50)) } return null }
  const caja = document.createElement('div'); document.body.appendChild(caja)
  const guardado = {}, alm = { getItem: k => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = v } }, pedidas = [], abiertas = []
  const base = { ...fila, sp: fila.sp }, api = async (u, o) => { const b = JSON.parse(o.body); pedidas.push(b); return { ok: true, status: 200, json: async () => b.strategyId === 'e2' ? { ...base, r: [1, 1, -50], azar: null } : base } }
  const props = { estrategias: [est, { ...est, id: 'e2', name: 'Q' }, { id: 'c', name: 'De código', code_js: 'x' }], vistas: [], wlLists: [{ id: 'a', name: 'L' }], watchlist: [{ symbol: 'AAA', list_ids: ['a'] }], capital: 10000, comisiones: { compra: 0.36, venta: 0, porcentaje: 0 },
    apiFetch: api, base: () => ({ url: 'u', headers: {}, fetch: async (u) => ({ ok: true, json: async () => /miembros/.test(u) ? [{ simbolo: 'AAA', simbolo_yahoo: 'AAA', nombre: 'A', desde: '2010-01-01', hasta: null, excluido_motivo: null }] : [{ simbolo: 'AAA' }] }) }), vista: 'buscar', onVista: () => {}, onAbrir: (x) => abiertas.push(x), almacen: alm }
  createRoot(caja).render(React.createElement(Pan.default, props))
  await espera(() => caja.conAtributo('data-buscar')[0])
  ok(/Buscar en 2 combinaciones/.test(caja.textContent) && /¿Qué combinación gana al S&P 500\?/.test(caja.textContent), 'al empezar: dos estrategias de tarjetas (la de código, no) en el Nasdaq-100')
  D.pulsa(caja.conAtributo('data-buscar')[0]); await espera(() => caja.conAtributo('data-fila').length === 2 && caja.conAtributo('data-buscar')[0])
  ok(pedidas.length === 2 && pedidas[0].buscador.copias === B.COPIAS && pedidas[0].filtros.length === 0 && pedidas[0].cfg.fromDate === B.DESDE && pedidas[0].universo.regla === 'indice' && pedidas[0].comisiones.compra === 0.36, 'pide cada combinación con el cuerpo de «Comparar», sin filtros')
  ok(caja.conAtributo('data-fila')[0].getAttribute('data-fila') === 'e1|ndx_todo' && caja.conAtributo('data-resultado', 'no').length === 1 && /comprar y mantener/.test(caja.textContent), 'la tabla: primero la que gana; la otra, «No gana al índice»')
  D.pulsa(caja.conAtributo('data-buscar')[0]); await new Promise(r => setTimeout(r, 300)); await espera(() => caja.conAtributo('data-buscar')[0])
  ok(pedidas.length === 2 && JSON.parse(guardado[B.CLAVE_BUSCADOR]).filas['e1|ndx_todo'], 'otra vez «Buscar»: lo ya calculado no se repite (está guardado)')
  D.pulsa(caja.conAtributo('data-fila')[1]); await espera(() => /Q/.test(caja.conAtributo('data-detalle-buscador')[0].textContent.slice(0, 3)))
  ok(/No se calcula, porque no gana al índice/.test(caja.conAtributo('data-detalle-buscador')[0].textContent), 'pulsar una fila enseña su detalle')
  D.pulsa(caja.conAtributo('data-abrir-comparar')[0]); ok(abiertas[0]?.clave === 'e2|ndx_todo' && abiertas[0].ajustes.posiciones === 10, '«Abrir en Comparar» manda la fila')
  const c2 = document.createElement('div'); document.body.appendChild(c2); createRoot(c2).render(React.createElement(Pan.default, { ...props, estrategias: [{ ...est, definition: { ...DEF, stops: [] } }] })); await espera(() => c2.conAtributo('data-fila').length === 1)
  ok(c2.conAtributo('data-fila').length === 1 && /La estrategia ha cambiado/.test(c2.textContent), 'si la estrategia cambia, la fila lo avisa; la de una borrada no sale')
  console.log(fallos ? `buscador: ${fallos} FALLOS` : 'buscador: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
