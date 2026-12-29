// scripts/comprobaciones/filtros-backtest.js — los filtros del Backtesting y del botón ⚙ del gráfico (lib/filtros.js; docs/builder.md §473).
// Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// A mano. REF tiene 30 sesiones y cierra a 101, 102… 130 (siempre sobre su EMA). NUEVO empieza a cotizar en la sesión 21 de REF y cierra a
// 10, 11… 19. Su EMA 5 nace en su 5.ª vela: (10 + 11 + 12 + 13 + 14) / 5 = 12, y el cierre es 14 → las 4 primeras no se pueden comprobar.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = JSON.stringify
;(async () => {
  await C0.prepara(); C0.registra(R)
  const F = require(R + '/lib/filtros.js')
  const dias = []; for (let d = new Date('2020-03-02T00:00:00Z'); dias.length < 30; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) dias.push(d.toISOString().slice(0, 10)) }
  const vela = (date, c) => ({ date, open: c, high: c, low: c, close: c, volume: 1000 })
  const REF = dias.map((d, i) => vela(d, 101 + i)), NUEVO = dias.slice(20).map((d, i) => vela(d, 10 + i)), PLANO = dias.slice(20).map(d => vela(d, 10))
  const f = (tipo, ambito, params, extra = {}) => ({ id: `${tipo}@${ambito}`, tipo, ambito, activo: true, params: { ...(ambito === 'mercado' ? { ticker: 'REF' } : {}), intervalo: 'diario', ...params }, ...extra })
  const mapa = (lista, barras = NUEVO, ref = REF) => Object.values(F.construirFiltroActivoMap(F.mergeFiltros(lista), { assetBars: barras, assetDates: barras.map(b => b.date), assetSymbol: 'NUEVO', resolveMercado: () => ref })).map(x => x ? 1 : 0).join('')

  // ── 1 · Sin dato no se compra ──
  ok(mapa([f('indiceEma', 'activo', { periodo: 5 })]) === '0000111111', `valor > EMA 5: las 4 primeras velas, sin media, no dejan comprar (${mapa([f('indiceEma', 'activo', { periodo: 5 })])})`)
  ok(mapa([f('indiceEma', 'mercado', { periodo: 20 })]) === '1111111111', 'benchmark > EMA 20: usa toda la historia del benchmark, así que vale desde la primera vela del valor nuevo')
  ok(mapa([f('indiceEma', 'activo', { periodo: 5 })], PLANO) === '0000000000', 'cierre igual que la media: no está por encima')
  ok(mapa([f('cruceEma', 'activo', { periodoR: 2, periodoL: 5 })]) === '0000111111', 'EMA 2 > EMA 5: igual, desde que existe la lenta')
  ok(mapa([f('indiceEma', 'mercado', { periodo: 20 })], NUEVO, null) === '0000000000', 'sin velas del benchmark no se puede comprobar: no se compra')

  // ── 2 · No queda rastro de los dos cálculos ──
  const viejo = F.mergeFiltros([f('indiceEma', 'activo', { periodo: 5 }, { calculo: 2 })])
  ok(!('calculo' in viejo[0]) && mapa(viejo) === '0000111111' && F.CALCULOS_FILTRO === undefined, 'un filtro guardado con C1 o C2 se lee igual y pierde el campo')
  ok(!/C1|C2|calculo/.test(require('fs').readFileSync(R + '/components/FiltrosPanel.js', 'utf8')), 'el panel ya no tiene los botones C1 / C2')

  // ── 3 · El gráfico de un valor y el Backtesting miran el filtro con la misma historia (el índice, entero; las semanas, de sobra) ──
  const E = require('./entorno'), H = require(R + '/pages/api/multibacktest.js').default, { backtestActivo } = require(R + '/lib/backtestActivo.js')
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const largos = []; for (let x = Date.parse('2008-01-07T00:00:00Z'); largos.length < 3600; x += 864e5) { const w = new Date(x).getUTCDay(); if (w && w < 6) largos.push(new Date(x).toISOString().slice(0, 10)) }
  const foto = (ds, m) => { let p = 100; const c = ds.map(() => (p *= 1 + m + (rnd() - 0.5) * 0.04)), o = c.map((x, k) => k ? c[k - 1] : x), ts = ds.map(q => Date.parse(q + 'T13:30:00Z') / 1000)
    return { meta: { firstTradeDate: ts[0], currentTradingPeriod: { regular: { start: ts.at(-1), end: ts.at(-1) + 23400 } } }, timestamp: ts, quote: { open: o, high: c.map((x, k) => Math.max(x, o[k]) * 1.004), low: c.map((x, k) => Math.min(x, o[k]) * 0.996), close: c, volume: c.map(() => 1e6) } } }
  const joven = largos.slice(2900)
  E.estado.foto = { VIEJO: foto(largos, 0.0006), JOVEN: foto(joven, 0.0008), QQQ: foto(largos, 0.0004), '^GSPC': foto(largos, 0.0015) }; E.estado.enCurso = false
  for (const q of Object.keys(E.estado.foto)) E.llenaCache(q, { desde: '2008-01-07' })
  const sobre = (periodo, lado = 'encima') => ({ c: 'precioVsMedia', p: { tipo: 'EMA', periodo, lado } })
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: 'apertura' }, senal: sobre(10) }, stops: [], salidas: [{ tipo: 'condicion', si: sobre(10, 'debajo'), motivo: 'media', precio: 'apertura' }], parametros: { version: 1, lista: [], restricciones: [] } }
  const ini = largos[2800], fin = largos.at(-1), FETCH = require(R + '/pages/api/datos.js').fetchAV
  const pide = async (q, filtros, def = DEF, cal = null, desde = ini) => { const r = await E.llama(H, { symbols: [q], modoAsig: 'slots', weights: {}, cfg: { capitalIni: 10000, years: null, fromDate: desde, toDate: fin }, definicionEditor: def, paramsEditor: {}, filtros, intervalo: 'diario', ...(cal ? { calentamiento: cal } : {}) }); return JSON.parse(r.cuerpo) }
  const unoTodo = async (q, filtros) => (await backtestActivo({ simbolo: q, codeJs: { definicion: DEF }, stratParams: '{}', stratName: 'P', capital_ini: 10000, years: null, allocation_pct: 100, filtros, intervalo: 'diario', fromDate: ini, toDate: fin, comisiones: null }, { fetchAV: FETCH, grafico: false }))
  const uno = async (q, filtros) => (await unoTodo(q, filtros))._nucleo.trades
  const ops = (l) => txt(l.map(t => [t.entryDate, t.exitDate]).sort())
  const CASOS = { 'índice > EMA 200': [f('indiceEma', 'mercado', { ticker: '^GSPC', periodo: 200 })], 'valor > EMA 200': [f('indiceEma', 'activo', { periodo: 200 })], 'valor > EMA 200 semanal': [f('indiceEma', 'activo', { periodo: 200, intervalo: 'semanal' })], 'índice > EMA 100 semanal': [f('indiceEma', 'mercado', { ticker: '^GSPC', periodo: 100, intervalo: 'semanal' })] }
  for (const [n, fs] of Object.entries(CASOS)) for (const q of ['VIEJO', 'JOVEN']) {
    const a = (await pide(q, fs)).allTrades || [], b = await uno(q, fs), nunca = q === 'JOVEN' && /valor.*semanal/.test(n)
    ok(ops(a) === ops(b) && (nunca ? !a.length : a.length > 3), `${n}, ${q}: ${a.length} operaciones, las mismas en los dos sitios${nunca ? ' (con 140 semanas de vida no llega a tener media)' : ''}`)
  }

  // ── 4 · El filtro es parte de la señal (§474), como en los planes ──
  // A mano (el ejemplo de filtros-extra.js): VAL plano a 100 hasta d9 y desde d10 cierra a 104, 106… El filtro deja desde d13. «De estado» compra a la
  // apertura de d14 = cierre de d13 = 110 (antes se borraba la compra de d11 y no volvía a entrar). «De un momento»: el cruce de d10 se pierde.
  const I = require(R + '/lib/editor/interprete.js'), sma = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }
  const cs = dias.map((_, i) => i < 10 ? 100 : 104 + 2 * (i - 10)), VAL = cs.map((c, i) => { const o = i ? cs[i - 1] : c; return { date: dias[i], open: o, high: Math.max(o, c), low: Math.min(o, c), close: c, volume: 1000 } })
  const def = (senal, orden = { tipo: 'apertura' }) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden, senal }, stops: [{ id: 'inicial', tipo: 'porcentaje', pct: 50, motivo: 'stop' }], salidas: [] })
  const filtro = F.filtroDeSenal(Object.fromEntries(dias.map((d, i) => [d, i >= 13])), { [dias[10]]: ['Benchmark > EMA10'] })
  const corre = (d) => { const r = I.interpreta(d, VAL, {}, { filtro }); return { ops: [...r.trades, ...(r.openPosition ? [r.openPosition] : [])].map(t => [t.entryDate, t.entryPrice]), ordenes: r.grafico?.ordenes || [] } }
  ok(txt(corre(def(sma)).ops) === txt([[dias[14], 110]]), `señal de estado: compra en d14 a 110, el día siguiente a que el filtro deje (${txt(corre(def(sma)).ops)})`)
  ok(corre(def({ c: 'cruza', de: sma })).ops.length === 0, 'señal de un momento: bloqueada, se pierde')
  const st = corre(def(sma, { tipo: 'stop', nivel: { campo: 'high', velas: 1 } })), bl = st.ordenes.filter(o => o.fin === 'bloqueada')
  ok(st.ops[0][0] === dias[14] && bl.length === 1 && bl[0].entryDate === dias[11] && bl[0].niveles[0].precio === 104 && bl[0].motivo === 'Filtro en rojo: Benchmark > EMA10', `con orden en el máximo: una sola marca ⊘, en d11 a 104, con su motivo (${txt(bl)})`)
  // La prueba de oro: el filtro del panel = la misma fila puesta en la estrategia (lo que hacen los planes), con la misma historia: por su
  // cuenta, el panel carga 4 × 200 velas para una EMA 200 y la fila del plan 250, y al principio del periodo la media sale algo distinta.
  const emaC = (periodo) => sobre(periodo), fila = { 'índice > EMA 200': { quien: '^GSPC', si: emaC(200) }, 'valor > EMA 200': { quien: 'valor', si: emaC(200) }, 'valor > EMA 200 semanal': { quien: 'valor', si: emaC(200), velas: 'semanal' }, 'índice > EMA 100 semanal': { quien: '^GSPC', si: emaC(100), velas: 'semanal' } }
  const ESTR = { 'de estado': DEF, 'de un momento': { ...DEF, entrada: { ...DEF.entrada, senal: { c: 'cruza', de: sobre(10) } } }, 'orden en el máximo': { ...DEF, entrada: { orden: { tipo: 'stop', nivel: { campo: 'high', velas: 1 }, ajuste: 'soloBaja' }, senal: sobre(10), cancelar: sobre(10, 'debajo') } } }
  for (const [ne, d] of Object.entries(ESTR)) for (const n of ['índice > EMA 200', 'valor > EMA 200', 'índice > EMA 100 semanal']) {
    const a = (await pide('VIEJO', CASOS[n], d, 1000)).allTrades || [], b = (await pide('VIEJO', [], { ...d, filtrosExtra: [fila[n]] }, 1000)).allTrades || []
    ok(a.length > 3 && ops(a) === ops(b), `ORO · ${ne}, ${n}: el panel da las mismas ${a.length} operaciones que la fila de un plan`)
  }

  // ── 5 · Aviso: ¿desde cuándo es justa la comparación con Buy&Hold? (§475) ──
  // A mano: JOVEN cotiza desde su vela 1; su EMA 200 nace en la 200 y, con ese cierre, puede comprar a la apertura de la 201 (índice 200).
  const j1 = (await pide('JOVEN', CASOS['valor > EMA 200'])).avisosFiltros, esp = [{ symbol: 'JOVEN', desde: joven[0], justa: joven[200], filtros: ['Activo > EMA200'] }]
  ok(txt(j1) === txt({ sinMedia: esp }), `EMA 200 de una empresa joven: justa desde su vela 201 (${txt(j1)})`)
  ok(txt((await unoTodo('JOVEN', CASOS['valor > EMA 200'])).sinMedia) === txt(esp), 'el gráfico de un valor avisa de lo mismo')
  ok((await pide('JOVEN', CASOS['valor > EMA 200'], DEF, null, joven[200])).avisosFiltros === undefined, 'poniendo esa fecha de inicio, el aviso desaparece')
  ok((await pide('JOVEN', CASOS['valor > EMA 200'], DEF, null, joven[199])).avisosFiltros === undefined, 'un día antes: retraso de un día, no se avisa (hasta 10 días se dejan pasar)')
  ok((await pide('VIEJO', CASOS['valor > EMA 200'])).avisosFiltros === undefined && (await pide('JOVEN', CASOS['índice > EMA 200'])).avisosFiltros === undefined && (await pide('JOVEN', [])).avisosFiltros === undefined, 'empresa con historia, filtro del índice o sin filtros: sin aviso')
  const jn = (await pide('JOVEN', CASOS['valor > EMA 200 semanal'])).avisosFiltros?.sinMedia
  ok(jn?.length === 1 && jn[0].justa === null, 'EMA 200 semanal con 140 semanas de vida: no llega a tener media')
  const AC = require(R + '/components/AvisoComparacion.js'), a1 = { avisosFiltros: { sinMedia: [{ symbol: 'NUEVA', desde: '2020-09-30', justa: '2021-07-19', filtros: ['Activo > EMA200'] }] } }, a2 = { avisosFiltros: { sinMedia: [{ symbol: 'OTRA', desde: '2021-04-14', justa: '2022-01-31', filtros: ['Activo > EMA200'] }, { symbol: 'CORTA', desde: '2025-06-02', justa: null, filtros: ['Activo > EMA200'] }] } }
  const r1 = AC.resumenComparacion([a1, null]), r2 = AC.resumenComparacion([a1, a2, a1])
  ok(AC.textoComparacion(r1) === 'Comparación justa con Buy&Hold desde el 19/07/2021: antes, NUEVA no tiene datos para el filtro', AC.textoComparacion(r1))
  ok(r2.fecha === '2022-01-31' && AC.textoComparacion(r2) === 'Comparación justa con Buy&Hold desde el 31/01/2022: antes, NUEVA y OTRA no tienen datos para el filtro · CORTA: sin datos para el filtro en todo el periodo', AC.textoComparacion(r2))
  ok(/pon el 31\/01\/2022 como fecha de inicio y quita CORTA/.test(AC.ayudaComparacion(r2)) && AC.resumenComparacion([{}, null]) === null, 'el «?» dice qué fecha poner y qué quitar; sin avisos, nada')

  console.log(fallos ? `filtros-backtest: ${fallos} FALLOS` : 'filtros-backtest: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
