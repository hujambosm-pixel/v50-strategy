// scripts/comprobaciones/plan-vista.js — una vista del screener como valores del plan, el MOTOR (docs/builder.md §274).
// Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// A mano.
//   1 · La máscara de las listas de cada lunes (lib/planes/vistaUniverso.js universoDeSemanas):
//       lunes 02/03/2020 [A, B] · 09/03 [A] · 16/03 [B, A]  →  A [[02/03, 23/03)] (tres semanas seguidas, un solo tramo; la última foto vale
//       7 días) · B [[02/03, 09/03), [16/03, 23/03)]. Con el plan desde el 10/03, la semana del 02/03 (acaba el 09/03) ya no cuenta.
//   2 · La lista en la SEÑAL (lib/editor/interprete.js, ctx.puedeEntrar). 30 sesiones desde el lunes 02/03/2020 (d0…d29); VAL a 100 hasta
//       d9 y desde d10 cierra a 104, 106, 108… (+2 al día); cada vela abre al cierre de la anterior.
//       «De estado» (cierre > SMA 3, cierto desde d10): sin la lista, señal al cierre de d10 → compra a la apertura de d11 = 104.
//       Con VAL en la lista solo desde el lunes 23/03 (d15): la compra se mira en la vela en que se haría (la siguiente a la señal) →
//       señal al cierre del viernes d14 → compra a la apertura del lunes d15 = cierre de d14 = 112.
//       Con la orden «al cierre», se mira la misma vela: compra al cierre de d15 = 114.
//       «De un momento» (el cierre CRUZA su SMA 3: solo en d10): con la lista desde d15, NINGUNA operación (se pierde, como con un filtro).
//       Con la máscara SOLO después (lo que hace el Nasdaq-100), el «de estado» tampoco compraría: su operación de d11 se descarta y no hay otra
//       mientras sigue «dentro» → por eso la vista va en la señal.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
const E = require('./entorno')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const txt = (x) => JSON.stringify(x)

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  { const Mod = require('module'), orig = Mod._load; const vacio = new Proxy({}, { get: (_, k) => k === '__esModule' ? true : () => null }); const nada = new Proxy(function () {}, { get: (_, k) => k === '__esModule' ? true : k === Symbol.toPrimitive ? () => 0 : nada, apply: () => nada })
    Mod._load = function (req, ...r) { return req === 'recharts' ? vacio : req === 'lightweight-charts' ? nada : orig.call(this, req, ...r) } }
  if (!globalThis.ResizeObserver) globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const V = require(R + '/lib/planes/vistaUniverso.js'), I = require(R + '/lib/editor/interprete.js'), U = require(R + '/lib/universoDinamico.js')
  const Li = require(R + '/lib/planes/lista.js'), PD = require(R + '/components/backtesting/PlanPorDentro.js'), Pa = require(R + '/lib/builder/planPantalla.js'), Api = require(R + '/pages/api/plan.js')

  // ── 1 · La máscara ──
  const S = [['2020-03-09', ['A']], ['2020-03-02', ['A', 'B']], ['2020-03-16', ['B', 'A']]]   // desordenadas a propósito
  const u = V.universoDeSemanas(S, '2020-01-01', '2020-12-31')
  ok(txt(u.mascara) === txt({ A: [['2020-03-02', '2020-03-23']], B: [['2020-03-02', '2020-03-09'], ['2020-03-16', '2020-03-23']] }) && txt(u.simbolos) === '["A","B"]' && u.semanas === 3 && u.primera === '2020-03-02' && u.ultima === '2020-03-16',
    `la máscara: A un tramo de tres semanas; B dos tramos (${txt(u.mascara)})`)
  const u2 = V.universoDeSemanas(S, '2020-03-10', '2020-12-31')
  ok(txt(u2.mascara) === txt({ A: [['2020-03-09', '2020-03-23']], B: [['2020-03-16', '2020-03-23']] }) && u2.semanas === 2, `desde el 10/03: la semana del 02/03 ya no cuenta (${txt(u2.mascara)})`)
  const u3 = V.universoDeSemanas(S, '2020-01-01', '2020-03-08')
  ok(txt(u3.mascara) === txt({ A: [['2020-03-02', '2020-03-09']], B: [['2020-03-02', '2020-03-09']] }), 'hasta el 08/03: solo la primera semana')
  ok(U.admiteEntrada(u.mascara, 'B', '2020-03-06') && !U.admiteEntrada(u.mascara, 'B', '2020-03-09') && U.admiteEntrada(u.mascara, 'B', '2020-03-20') && !U.admiteEntrada(u.mascara, 'B', '2020-03-23'),
    'con admiteEntrada de siempre: B entra el 06/03 y el 20/03; no el 09/03 ni el 23/03')
  ok(V.esUniversoVista('vista:12') && !V.esUniversoVista('vista:') && !V.esUniversoVista('ndx_vol_10') && V.idDeVista('vista:12') === 12 && V.universoDeVista(12) === 'vista:12', 'el universo se guarda como «vista:<id>»')

  // ── El estado (como estadoUniversoMc) ──
  const d0 = { semanas: S, nombre: 'Poca deuda' }
  const e = (o) => V.estadoUniversoVista({ datos: d0, nombre: 'Poca deuda', desde: '2020-03-02', hasta: '2020-12-31', ...o })
  ok(e({ datos: undefined }).motivo === 'Leyendo la vista del screener «Poca deuda»…' && e({ datos: { error: 'Sin sesión' } }).motivo === 'Sin sesión', 'leyendo y error')
  ok(e({ desde: '2019-01-01' }).motivo === 'las fotos del screener empiezan el lunes 02/03/2020: empieza el plan ese día o después.', `antes de la primera foto: lo dice (${e({ desde: '2019-01-01' }).motivo})`)
  ok(e({ datos: { semanas: [['2020-03-02', []]] } }).motivo === 'ningún valor pasa la vista «Poca deuda» en ese periodo.', 'sin valores')
  const muchas = [['2020-03-02', Array.from({ length: 901 }, (_, i) => `S${i}`)]]
  ok(e({ datos: { semanas: muchas } }).motivo.startsWith('en ese periodo pasan la vista 901 valores distintos; como mucho, 900'), 'más de 900 valores distintos: lo dice')
  ok(e({ conEstrategia: false }).activo === false && e({}).activo === true && txt(e({}).universo.simbolos) === '["A","B"]', 'con todo: activo, con sus valores')

  // ── 2 · La lista en la señal ──
  const dias = []; for (let d = new Date('2020-03-02T00:00:00Z'); dias.length < 30; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) dias.push(d.toISOString().slice(0, 10)) }
  const VAL = dias.map((date, i) => { const c = i < 10 ? 100 : 104 + 2 * (i - 10), o = i < 1 ? c : (i - 1 < 10 ? 100 : 104 + 2 * (i - 11)); return { date, open: o, high: Math.max(o, c), low: Math.min(o, c), close: c, volume: 1000 } })
  ok(dias[10] === '2020-03-16' && dias[14] === '2020-03-20' && dias[15] === '2020-03-23' && VAL[14].close === 112 && VAL[15].open === 112 && VAL[15].close === 114, 'las fechas y los precios del dibujo')
  const sobre = { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado: 'encima' } }
  const base = (senal, orden = 'apertura') => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: orden }, senal }, stops: [{ id: 'inicial', tipo: 'porcentaje', pct: 50, motivo: 'stop' }], salidas: [] })
  const ESTADO = base(sobre), CIERRE = base(sobre, 'cierre'), MOMENTO = base({ c: 'cruza', de: sobre })
  const ops = (def, ctx = {}) => { const r = I.interpreta(def, VAL, {}, ctx); return [...r.trades, ...(r.openPosition ? [r.openPosition] : [])].map(t => [t.entryDate, t.entryPrice]) }
  const desde23 = (f) => f >= '2020-03-23'
  ok(txt(ops(ESTADO)) === txt([['2020-03-17', 104]]), `sin la lista: compra a la apertura de d11 a 104 (${txt(ops(ESTADO))})`)
  ok(txt(ops(ESTADO, { puedeEntrar: desde23 })) === txt([['2020-03-23', 112]]), `«de estado» con la lista desde el lunes 23/03: compra ese lunes a 112 (${txt(ops(ESTADO, { puedeEntrar: desde23 }))})`)
  ok(txt(ops(CIERRE, { puedeEntrar: desde23 })) === txt([['2020-03-23', 114]]), `con la orden «al cierre»: compra al cierre del 23/03 a 114 (${txt(ops(CIERRE, { puedeEntrar: desde23 }))})`)
  ok(txt(ops(MOMENTO)) === txt([['2020-03-17', 104]]) && txt(ops(MOMENTO, { puedeEntrar: desde23 })) === '[]', '«de un momento» bloqueado por la lista: se pierde (ninguna operación)')
  ok(txt(ops(ESTADO, { puedeEntrar: undefined })) === txt(ops(ESTADO)) && txt(I.interpreta(ESTADO, VAL, {}, {})) === txt(I.interpreta(ESTADO, VAL, {}, { referencias: {} })), 'sin puedeEntrar: exactamente como siempre')
  const soloDespues = ops(ESTADO).filter(([f]) => U.admiteEntrada({ VAL: [['2020-03-23', '2020-04-30']] }, 'VAL', f))
  ok(soloDespues.length === 0, 'con la máscara solo después (como el Nasdaq-100), el «de estado» no compraría: por eso la vista va en la señal')

  // ── 3 · La lista guardada en el plan ──
  ok(Li.mergeLista({ universo: 'vista:7' }).universo === 'vista:7' && Li.mergeLista({ universo: 'vista:x' }).universo === 'manual', 'mergeLista guarda «vista:7» y descarta lo que no vale')
  ok(txt(Li.validaLista(Li.mergeLista({ universo: 'vista:7', modo: 'concentrado' }))) === '[]' && Li.validaLista(Li.mergeLista({ universo: 'vista:7', modo: 'compartido' })).some(x => x.includes('con una vista del screener o un índice entero, el reparto tiene que ser «Capital concentrado»')),
    'con una vista: solo «Capital concentrado» (los demás, más adelante)')
  ok(Li.validaLista(Li.mergeLista({ universo: 'ndx_vol_10', modo: 'compartido' })).includes('con el Nasdaq-100, el reparto tiene que ser «Capital concentrado».'), 'el Nasdaq-100 dice lo de siempre')

  // ── 4 · La petición y /api/plan ──
  const EMA20 = E.FILAS.find(s => s.name === 'Prueba editor EMA20'); if (!EMA20) throw new Error('falta «Prueba editor EMA20» en la copia de backups/')
  const est = { ...EMA20 }
  const SIMB = ['AAPL', 'AMZN', 'MSFT', 'NVDA', 'META', 'GOOGL']
  const semanas = []; for (let d = new Date('2011-01-03T00:00:00Z'), k = 0; d < new Date('2026-11-24T00:00:00Z'); d = new Date(d.getTime() + 7 * 864e5), k++) semanas.push([d.toISOString().slice(0, 10), [SIMB[k % 6], SIMB[(k + 1) % 6]]])
  const a = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, activo: 'AAPL', ocioso: 'LIQUIDEZ', donde: 'lista', lista: Li.mergeLista({ universo: 'vista:7', modo: 'concentrado' }) }
  const datos = { 'vista:7': { semanas, nombre: 'Poca deuda' } }
  const c = PD.peticionPorDentro({ a, estrategia: est, universoDatos: datos })
  const per = Pa.fechasDe(a)
  ok(!!c && c.modoAsig === 'concentrado' && c.universo?.regla === 'vista' && c.universo.n === 7 && txt(c.universo.elegidos) === '{}' && txt(c.symbols) === txt([...SIMB].sort()) && txt(Object.keys(c.universo.mascara)) === txt(c.symbols) && c.cfg.fromDate === per.desde,
    `la petición: concentrado, regla «vista», n = 7, los 6 valores (${c && txt(c.symbols)})`)
  ok(PD.peticionPorDentro({ a, estrategia: est }) === null && PD.motivoSinPeticion({ a, estrategia: est }) === 'Leyendo la vista del screener «la vista»…', 'sin lo de la base aún: no pide nada y dice que lo está leyendo')
  ok(PD.motivoSinPeticion({ a, estrategia: est, universoDatos: { 'vista:7': { semanas: [['2011-01-03', []]] } } }) === 'Con la vista del screener no se calcula: ningún valor pasa la vista «la vista» en ese periodo.', 'sin valores: lo dice')
  const plan = Pa.planDe(a, est), pieza = plan.piezas[0]
  ok(Api.errorCuerpoLista(plan, pieza, c) === null, `/api/plan acepta la petición de su vista (${Api.errorCuerpoLista(plan, pieza, c)})`)
  ok(Api.errorCuerpoLista(plan, pieza, { ...c, universo: { ...c.universo, n: 8 } }) !== null && Api.errorCuerpoLista(plan, pieza, { ...c, universo: { ...c.universo, regla: 'volatilidad' } }) !== null, 'y rechaza la de otra vista o la de otro universo')
  const aN = { ...a, lista: Li.mergeLista({ universo: 'ndx_vol_10', modo: 'concentrado' }) }, pN = Pa.planDe(aN, est)
  ok(Api.errorCuerpoLista(pN, pN.piezas[0], c) !== null, 'un plan del Nasdaq-100 no acepta la petición de una vista')

  // ── 5 · La pantalla (§275): elegir la vista, sus filtros en una línea, cuántos valores y el aviso del PEG ──
  const path = require('path'), React = require(path.join(R, 'node_modules', 'react')), { renderToString } = require(path.join(R, 'node_modules', 'react-dom', 'server')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
  const BP = require(R + '/components/BuilderPlan.js').default, Sv = require(R + '/lib/screener/vista.js'), VP = require(R + '/lib/builder/vistaPlan.js')
  const hasta = async (cond, max = 20000) => { const t0 = Date.now(); do { await D.espera(5); try { if (cond()) { await D.espera(5); return true } } catch (_) {} } while (Date.now() - t0 < max); return false }
  const vistaR = Sv.vistaNueva({ on: ['roce'] }), vistas = [{ id: 5, nombre: 'Poca deuda', vista: vistaR }, { id: 6, nombre: 'Crecer barato', vista: Sv.vistaNueva({ on: ['roa'] }) }]
  const datosSem = { semanas, noSeAplican: ['pegEsp'], seAplicaDesde: { pegEsp: '2024-06-17' }, primera: semanas[0][0], ultima: semanas[semanas.length - 1][0] }
  ok(VP.lineaFiltros(vistaR).startsWith('ROCE ≥ 25') && VP.avisoVista(datosSem) === 'PEG esperado: solo desde el 17/06/2024 (antes no se aplica)', `la línea de filtros («${VP.lineaFiltros(vistaR)}») y el aviso del PEG`)
  const cV = VP.cuentaVista(semanas, '2016-01-01', '2025-12-31')
  ok(cV.min === 2 && cV.max === 2 && cV.distintos === 6 && VP.textoCuenta(cV) === 'Cada lunes, entre 2 y 2 valores · 6 distintos en el periodo', `cuántos valores (${VP.textoCuenta(cV)})`)
  const pedidas = [], cuerpos = []
  const aV = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, activo: 'AAPL', ocioso: 'LIQUIDEZ', donde: 'lista', lista: Li.mergeLista({ universo: 'vista:5', modo: 'concentrado' }) }
  const props = (ini = {}) => ({ estrategias: [est], estrategiaId: est.id, datosLista: { watchlist: [], wlLists: [], rankingData: {} },
    deps: { ctx: null, calcula: async (p, cuerpoLista) => { cuerpos.push(cuerpoLista); throw new Error('no calcula') }, semanasVista: async (v) => { pedidas.push(v); return datosSem } },
    inicial: { planes: [], pestana: 'n1', simbolos: ['AAPL'], cartera: { abiertas: ['e'], valores: ['e'] }, ajustes: aV, vistasScreener: vistas, ...ini } })
  const h = renderToString(React.createElement(BP, props())).split('<!-- -->').join('')
  ok(h.includes('la vista «Poca deuda»') && /data-texto-valores="">Vista «Poca deuda»</.test(h) && h.includes('Leyendo la vista del screener…') && !h.includes('data-numero-valores'),
    'con una vista: el resumen y el botón «Valores» la nombran y se está leyendo')
  const m = D.monta(React.createElement(BP, props()), RDC)
  const tx = () => m.raiz.textContent
  await hasta(() => tx().includes('Filtros: ROCE') && cuerpos.length > 0)
  ok(!!m.raiz.busca(n => n.hasAttribute && n.hasAttribute('data-resumen-pieza') && n.textContent.startsWith('en la vista «Poca deuda»')), '§276: el resumen del bloque dice «en la vista «Poca deuda»» (no «el Nasdaq-100»)')
  ok(pedidas.length === 1 && JSON.stringify(pedidas[0]) === JSON.stringify(vistaR), 'pide la lista de cada lunes con la vista tal como está en el screener (una vez)')
  ok(tx().includes('Filtros: ROCE ≥ 25') && tx().includes('Cada lunes, entre 2 y 2 valores') && tx().includes('PEG esperado: solo desde el 17/06/2024'), 'enseña los filtros, cuántos valores y el aviso del PEG')
  const cu = cuerpos[cuerpos.length - 1]
  ok(!!cu && cu.universo?.regla === 'vista' && cu.universo.n === 5 && cu.modoAsig === 'concentrado' && cu.symbols.length === 6, `y calcula con la petición de la vista (${cu && JSON.stringify(cu.universo && { regla: cu.universo.regla, n: cu.universo.n })}, ${cu && cu.symbols.length} valores)`)
  ok(m.raiz.textContent.includes('La estrategia, tal como la usa este plan') ? tx().includes('en la vista «Poca deuda»') : true, 'la línea de arriba dice «en la vista «Poca deuda»»')
  const elige = async (v) => { D.pulsa(m.raiz.conAtributo('data-boton-valores')[0]); await hasta(() => document.body.conAtributo('data-fila-cambia').length); const o = document.body.conAtributo('data-fila-cambia'), t = o.map(x => x.textContent).join('|'); D.pulsa(v ? o.find(x => x.getAttribute('data-fila-cambia') === v) : document.body.conAtributo('data-etiqueta-valor')[0].busca(n => n.nodeName === 'BUTTON')); await D.espera(40); D.pulsa(document.body.conAtributo('data-fuera-valores')[0]); await D.espera(40); return t }
  const opsLista = await elige(''); await hasta(() => !tx().includes('la vista «'))
  ok(!tx().includes('la vista «') && !m.raiz.busca(n => n.hasAttribute && n.hasAttribute('data-info-vista')), 'su ×: vuelve a los valores de siempre')
  ok(/Nasdaq-100 entero/.test(opsLista) && /S&P 500 entero/.test(opsLista) && /Vista «Poca deuda»/.test(opsLista) && /Vista «Crecer barato»/.test(opsLista), '§453: el desplegable: el Nasdaq-100 entero y tus vistas')
  await elige('vista:6'); await hasta(() => tx().includes('la vista «Crecer barato»') && pedidas.length === 2)
  ok(tx().includes('la vista «Crecer barato»') && pedidas.length === 2 && JSON.stringify(pedidas[1]) === JSON.stringify(vistas[1].vista), 'elegir otra vista: la nombra y pide su lista')
  m.quita(); await D.espera(5)
  const m2 = D.monta(React.createElement(BP, props({ ajustes: { ...aV, lista: Li.mergeLista({ universo: 'vista:99', modo: 'concentrado' }) } })), RDC)
  await hasta(() => m2.raiz.textContent.includes('ya no existe'))
  ok(m2.raiz.textContent.includes('Esa vista del screener ya no existe') && pedidas.length === 2, 'una vista borrada: lo dice (sin pedir nada)')
  m2.quita(); await D.espera(5)

  // ── 5b · Un filtro de la vista AL REVÉS (§278) ──
  //   Precios planos y sin operaciones: tu plan y «al revés» acaban igual; lo que se comprueba es que se pide la lista al revés, que se
  //   calcula con sus valores (3, otra petición) y que la fila sale con su nombre y su cuenta. Con más de 900 valores, lo dice.
  {
    const vistaR2 = Sv.vistaNueva({ on: ['roce', 'per'] }), vistas2 = [{ id: 5, nombre: 'Poca deuda', vista: vistaR2 }]
    const op = VP.filtrosParaReves(vistaR2, { noSeAplican: [] })
    ok(op.length === 2 && op[0].id === 'roce' && op[0].texto.startsWith('ROCE ≥ 25') && VP.nombreReves(op[0].texto) === `Tu plan con «${op[0].texto}» al revés`, `§278: los filtros que se pueden poner al revés (${op.map(o => o.texto).join(' · ')})`)
    ok(VP.filtrosParaReves(vistaR2, { noSeAplican: ['per'] }).length === 1 && VP.filtrosParaReves(vistaR2, { noSeAplican: ['per'], seAplicaDesde: { per: '2024-06-17' } }).length === 2, '§278: uno que no se aplica nunca no se ofrece; uno que se aplica desde una fecha, sí')
    const sem3 = semanas.map(([l]) => [l, ['R1', 'R2', 'R3']]), sem200 = semanas.map(([l], k) => [l, Array.from({ length: 150 }, (_, j) => `Z${(k * 150 + j) % 1000}`)])
    const datosRev = { semanas: sem3, noSeAplican: [], primera: semanas[0][0], ultima: semanas[semanas.length - 1][0] }
    const datosNorm = { ...datosSem, noSeAplican: [] }
    const Ev = require(R + '/lib/planes/evalua.js')
    const datosDe = (p, cu) => { const F2 = ['2016-01-04', '2019-01-02', '2022-01-03', '2025-12-31'], plano = F2.map(() => ({ open: 100, close: 100 }))
      return { fechas: F2, qqq: plano, etf: F2.map(() => null), spy: plano, lista: { opciones: {}, activos: cu.symbols.map(s => ({ symbol: s, fechas: F2, abre: F2.map(() => 50), cierra: F2.map(() => 50), candidatos: [] })), mascara: cu.universo.mascara } } }
    const pedidas2 = [], cuerpos2 = []
    let revesDe = datosRev
    const props2 = () => ({ estrategias: [est], estrategiaId: est.id, datosLista: { watchlist: [], wlLists: [], rankingData: {} },
      deps: { ctx: null, calcula: async (p, cu) => { cuerpos2.push(cu); return { evaluacion: Ev.evaluaPlan(p, datosDe(p, cu), { detalle: true }) } }, semanasVista: async (v, f) => { pedidas2.push(f || null); return f ? revesDe : datosNorm } },
      inicial: { planes: [], pestana: 'n1', simbolos: ['AAPL'], cartera: { abiertas: ['e'], valores: ['e'] }, ajustes: { ...aV, aportacion: 0 }, vistasScreener: vistas2 } })
    const m3 = D.monta(React.createElement(BP, props2()), RDC)
    const t3 = () => m3.raiz.textContent, selR = () => m3.raiz.busca(n => n.hasAttribute && n.hasAttribute('data-select-reves'))
    await hasta(() => !!selR())
    ok(!!selR() && t3().includes('Probar también con un filtro de la vista al revés') && !m3.raiz.busca(n => n.getAttribute && n.getAttribute('data-fila') === 'VISTA_REVES'), '§278: bajo la tabla, el desplegable (en «Ninguno», sin fila)')
    D.escribe(selR(), 'roce')
    const filaR = () => m3.raiz.busca(n => n.getAttribute && n.getAttribute('data-fila') === 'VISTA_REVES' && !n.hasAttribute('data-estado-reves'))
    await hasta(() => !!filaR())
    const cuR = cuerpos2[cuerpos2.length - 1]
    ok(pedidas2.includes('roce') && !!filaR() && filaR().textContent.startsWith('Tu plan con «ROCE ≥ 25') && filaR().textContent.includes('10.000'), `§278: pide la lista con el ROCE al revés y sale la fila «Tu plan con «ROCE ≥ 25 %» al revés» con su final (${filaR() && filaR().textContent.slice(0, 80)})`)
    ok(!!cuR && JSON.stringify(cuR.symbols) === '["R1","R2","R3"]' && cuR.universo?.regla === 'vista' && cuerpos2.length === 2, `§278: lo calcula con los 3 valores de la lista al revés, en otra petición (${cuerpos2.length} peticiones)`)
    ok(t3().includes('Cada lunes, entre 3 y 3 valores · 3 distintos en el periodo'), '§278: junto al desplegable, cuántos valores tiene la lista al revés')
    D.escribe(selR(), ''); await hasta(() => !filaR())
    ok(!filaR(), '§278: «Ninguno»: fuera la fila')
    revesDe = { ...datosRev, semanas: sem200 }
    D.escribe(selR(), 'per')
    const estR = () => m3.raiz.busca(n => n.hasAttribute && n.hasAttribute('data-estado-reves'))
    await hasta(() => estR() && estR().textContent.includes('como mucho'))
    ok(!!estR() && estR().textContent.includes('No se calcula: con ese filtro al revés pasan 1000 valores distintos en el periodo y como mucho caben 900.') && cuerpos2.length === 2, `§278: con más de 900 valores, la fila lo dice y no calcula (${estR() && estR().textContent})`)
    m3.quita(); await D.espera(5)
  }

  // ── 6 · Los dos «comprar y mantener» de la vista (§277), a mano ──
  //   Lunes 06/01 [A, B] · 13/01 [A, C, D] (sale B, entran C y D) · 20/01 igual · 27/01 [A, C] (sale D, no entra nadie). 1.000 €, sin costes.
  //   A a 10 siempre; B 20 → 30 (desde el 13/01) → 40 (desde el 20/01); C 5 → 6 (desde el 20/01); D 10 → 12 (desde el 27/01).
  //   Sigue la lista: el 06/01, 500 € en A (50) y 500 € en B (25). El 13/01 vende B a 30 = 750 € → 375 € en C (75) y 375 € en D (37,5); A no
  //     se toca. El 27/01 vende D a 12 = 450 € y, sin nadie que entre, espera en liquidez. Final: 50 × 10 + 75 × 6 + 450 = 1.400 €.
  //   La lista del primer día: A (50) y B (25), sin tocarla: 50 × 10 + 25 × 40 = 1.500 €.
  {
    const Ev = require(R + '/lib/planes/evalua.js'), Pl = require(R + '/lib/planes/plan.js')
    const F = ['2020-01-06', '2020-01-07', '2020-01-13', '2020-01-14', '2020-01-20', '2020-01-27', '2020-01-28']
    const act = (symbol, px) => ({ symbol, fechas: F, abre: px, cierra: px, candidatos: [] })
    const activos = [act('A', [10, 10, 10, 10, 10, 10, 10]), act('B', [20, 20, 30, 30, 40, 40, 40]), act('C', [5, 5, 5, 5, 6, 6, 6]), act('D', [10, 10, 10, 10, 10, 12, 12])]
    const mascara = V.universoDeSemanas([['2020-01-06', ['A', 'B']], ['2020-01-13', ['A', 'C', 'D']], ['2020-01-20', ['A', 'C', 'D']], ['2020-01-27', ['A', 'C']]], F[0], F[6]).mascara
    const planV = { tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 1000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
      piezas: [{ id: 'e', tipo: 'estrategia', donde: 'lista', lista: Li.mergeLista({ universo: 'vista:3', modo: 'concentrado' }), activo: 'A', ocioso: 'LIQUIDEZ', peso: 1, apalancamiento: 1, estrategia: { id: 'x', name: 'Inventada' } }],
      reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ninguno', reglaDosMeses: true },
      costes: { comisionPct: 0, comisionMinEur: 0, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, periodo: { desde: F[0], hasta: F[6] } }
    const refs = Ev.referenciasDe(planV), rS = refs.find(x => x.id === 'ACTIVO'), rP = refs.find(x => x.id === 'VISTA_PRIMER')
    ok(rS?.nombre === 'Buy&Hold de la vista (sigue la lista)' && rP?.nombre === 'Buy&Hold de la lista del primer día' && !refs.some(x => x.nombre === 'Lo mismo a la lista a partes iguales (comprar y mantener)'),
      'con una vista: las dos filas (y no la de la lista a partes iguales)')
    const datosV = { fechas: F, qqq: F.map(() => null), etf: F.map(() => null), spy: F.map(() => null), lista: { opciones: {}, activos, mascara } }
    const eS = Pl.ejecutaPlan(rS.plan, datosV), eP = Pl.ejecutaPlan(rP.plan, datosV)
    ok(Math.abs(eS.valorNeto - 1400) < 1e-9, `sigue la lista: vende lo que sale, compra solo lo que entra, lo demás no se toca → 1.400 € (${eS.valorNeto})`)
    ok(Math.abs(eP.valorNeto - 1500) < 1e-9, `la lista del primer día, sin tocarla → 1.500 € (${eP.valorNeto})`)
    ok(eS.costes.ordenes === 2 + 1 + 2 + 1 + 2, `órdenes de «sigue»: 2 compras, vende B, compra C y D, vende D y la venta final de A y C = 8 (${eS.costes.ordenes})`)
    // §452: la estrategia «Buy&Hold» en la vista ES «sigue la lista»: 1.400 €, y con aportaciones, comisiones e impuestos, idéntica día a día.
    {
      const BH = { id: 'bh', name: 'Buy&Hold', definition: { tipo: 'editor', motor: 1, formato: 1, nombre: 'Buy&Hold', entrada: { orden: { tipo: 'apertura' }, senal: { c: 'siempre', p: {} } }, stops: [], salidas: [] }, params: {} }
      const pM = (o = {}, m = {}) => ({ ...planV, ...o, piezas: [{ ...planV.piezas[0], ocioso: 'SPY', estrategia: BH, ...m }] })
      const Es = require(R + '/lib/planes/estrategia.js'), m1 = Pl.ejecutaPlan(pM(), datosV, { libro: true }), ops = m1.estrategias.e.operaciones
      ok(Es.mantieneLista(pM().piezas[0]) && !Es.mantieneLista(planV.piezas[0]) && !Es.mantieneLista({ ...pM().piezas[0], filtros: { filas: [{}] } }) && !Es.mantieneLista({ ...pM().piezas[0], lista: { universo: 'ndx_vol_10' } }), 'mantiene la lista: por su regla, con una vista o una lista a mano y sin filtros')
      ok(Math.abs(m1.valorNeto - 1400) < 1e-9 && m1.costes.ordenes === 8, `«Buy&Hold» en la vista → 1.400 € y 8 órdenes (${m1.valorNeto}, ${m1.costes.ordenes})`)
      ok(ops.map(o => o.symbol + (o.exitDate || '')).join() === 'A,B2020-01-13,C,D2020-01-27' && ops[1].exitPrice === 30 && Math.abs(ops[2].capital - 375) < 1e-9 && m1.estrategias.e.ocioso === 'LIQUIDEZ' && m1.libro.operaciones.length === 4, 'sus operaciones: A y C siguen; B se vende el 13/01 a 30 y D, el 27/01')
      const caro = { dinero: { capitalInicial: 1000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [{ fecha: F[3], importe: 200 }, { fecha: F[5], importe: 100 }] }, impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, costes: { comisionPct: 0.1, comisionMinEur: 0.2, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } } }
      const igual = (dat, l) => { const p = pM(caro, l ? { lista: l } : {}), q = { ...planV, ...caro, piezas: [{ ...planV.piezas[0], ...(l ? { lista: l } : {}) }] }, a = Pl.ejecutaPlan(p, dat), b = Pl.ejecutaPlan(Ev.referenciasDe(q).find(x => x.id === 'ACTIVO').plan, dat); return Math.abs(a.valorNeto - b.valorNeto) < 1e-9 && a.costes.ordenes === b.costes.ordenes && a.serie.every((x, k) => Math.abs(x.patrimonio - b.serie[k].patrimonio) < 1e-9) }
      ok(igual(datosV) && igual({ ...datosV, lista: { opciones: {}, activos } }, Li.mergeLista({ universo: 'manual', simbolos: ['A', 'B', 'C', 'D'], modo: 'compartido' })), 'con aportaciones, comisiones e impuestos: la misma cartera que su referencia, día a día (vista y lista a mano)')
      ok(txt(Es.simbolosDe({ ...pM().piezas[0], activo: '', ocioso: 'LIQUIDEZ' })) === '[]' && txt(Es.simbolosDe({ ...pM().piezas[0], activo: '' })) === '["SPY"]', 'con una lista (sin valor suelto) no pide precios de un símbolo vacío')
      // §453: el Nasdaq-100 entero se sigue igual que una vista, con su propia petición.
      const pN = pM({}, { lista: Li.mergeLista({ universo: 'ndx_todo', modo: 'concentrado' }) }), rN = Ev.referenciasDe({ ...pN, piezas: [{ ...pN.piezas[0], estrategia: planV.piezas[0].estrategia }] })
      ok(Li.mergeLista({ universo: 'ndx_todo' }).universo === 'ndx_todo' && Es.mantieneLista(pN.piezas[0]) && Math.abs(Pl.ejecutaPlan(pN, datosV).valorNeto - 1400) < 1e-9 && rN.find(x => x.id === 'ACTIVO').nombre === 'Buy&Hold del Nasdaq-100 (lo sigue)', 'el Nasdaq-100 entero: compra lo que hay, vende lo que sale del índice → 1.400 €')
      const aN = { ...Pa.AJUSTES_PLAN, donde: 'lista', lista: pN.piezas[0].lista, ocioso: 'LIQUIDEZ', activo: '' }, udN = { ndx_todo: { conPrecios: ['AAA', 'BBB'], miembros: [['AAA', '2010-01-01', null], ['BBB', '2018-01-01', '2020-01-01'], ['ZZZ', '2010-01-01', null]].map(([s, desde, hasta]) => ({ simbolo: s, simbolo_yahoo: s, nombre: s, desde, hasta, excluido_motivo: null })) } }
      const cN = PD.peticionPorDentro({ a: aN, estrategia: BH, universoDatos: udN })
      ok(cN?.universo.regla === 'indice' && txt(cN.symbols) === '["AAA","BBB"]' && txt(cN.universo.mascara.BBB) === '[["2018-01-01","2020-01-01"]]' && /Leyendo el Nasdaq-100/.test(PD.motivoSinPeticion({ a: aN, estrategia: BH })), 'la petición: cada empresa, solo mientras está en el índice; mientras se lee, lo dice')
      const plN = { dinero: { capitalInicial: cN.cfg.capitalIni }, periodo: { desde: cN.cfg.fromDate, hasta: cN.cfg.toDate }, costes: Pa.costesDe(aN) }, piN = { ...pN.piezas[0], peso: 1, velas: 'diarias' }
      ok(Api.errorCuerpoLista(plN, piN, cN) === null && Api.errorCuerpoLista(plN, piN, { ...cN, universo: { ...cN.universo, regla: 'vista', n: 3 } }) !== null, 'y /api/plan la acepta solo si es la del Nasdaq-100')
      // La empresa que más pesa. 5 valores; X vale 60 de 100 € el segundo día y 30 de 100 el último.
      const Dp = require(R + '/lib/builder/detallePlan.js'), se = ['2020-01-01', '2020-01-02', '2020-01-03'].map(date => ({ date, patrimonio: 100 })), eV = { X: [20, 60, 30], B: [20, 10, 20], C: [20, 10, 20], D: [20, 10, 15], E: [20, 10, 15] }, p5 = Dp.empresaQueMasPesa(eV, se, ['X', 'B', 'C', 'D', 'E'])
      ok(p5.simbolo === 'X' && p5.pct === 0.6 && p5.final === 0.3 && Dp.textoPeso(p5) === 'X llegó a ser el 60 % de tu dinero (02/01/2020) y al final era el 30 %. El resultado depende mucho de esa empresa.' && Dp.empresaQueMasPesa({ ...eV, X: [20, 24, 20] }, se, ['X', 'B', 'C', 'D', 'E']) === null && Dp.empresaQueMasPesa(eV, se, ['X', 'B', 'C', 'D', 'E'], 2) === null && Dp.empresaQueMasPesa(eV, se, ['X', 'B']) === null, 'avisa de la empresa que pesa mucho; no si es lo normal con esas posiciones o con esos pocos valores')
      const rM = Ev.referenciasDe(pM()).map(x => x.id).join(); ok(rM === 'QQQ,SPY,LIQUIDEZ,VISTA_PRIMER', `sin las filas que serían el mismo plan (${rM})`)
      // Los impuestos de julio, dos años: la lista entera paga vendiendo a prorrata, igual que la referencia.
      const F2 = ['2020-01-06', '2020-01-13', '2020-06-30', '2021-06-30', '2021-07-01', '2021-07-02'], ac2 = [['A', [10, 20, 20, 20, 20, 20]], ['B', [10, 30, 30, 30, 30, 30]], ['C', [5, 5, 6, 7, 8, 9]]].map(([symbol, px]) => ({ symbol, fechas: F2, abre: px, cierra: px, candidatos: [] }))
      const d2 = { fechas: F2, qqq: F2.map(() => null), etf: F2.map(() => null), spy: F2.map(() => null), lista: { opciones: {}, activos: ac2, mascara: { A: [[F2[0], '2030-01-01']], B: [[F2[0], F2[1]]], C: [[F2[1], '2030-01-01']] } } }
      const per = { ...caro, dinero: planV.dinero, periodo: { desde: F2[0], hasta: F2[5] } }, x1 = Pl.ejecutaPlan({ ...pM(per) }, d2), x2 = Pl.ejecutaPlan(Ev.referenciasDe({ ...planV, ...per }).find(x => x.id === 'ACTIVO').plan, d2)
      ok(x1.impuestos.pagados > 0 && Math.abs(x1.valorNeto - x2.valorNeto) < 1e-9 && Math.abs(x1.impuestos.pagados - x2.impuestos.pagados) < 1e-9, `el impuesto de julio, igual que la referencia (${x1.impuestos.pagados.toFixed(2)} €)`)
    }
    let falla = null; try { Pl.ejecutaPlan(rS.plan, { ...datosV, lista: { opciones: {}, activos } }) } catch (e) { falla = e.message }
    ok(falla === 'Faltan las listas de cada lunes de la vista (la máscara).', 'sin la máscara: lo dice')
  }

  console.log(fallos ? `FALLOS: ${fallos}` : 'plan-vista: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
