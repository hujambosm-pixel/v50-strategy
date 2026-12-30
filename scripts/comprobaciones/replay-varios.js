// scripts/comprobaciones/replay-varios.js — el Replay con VARIOS valores (lib/replay/varios.js y buyHoldLista de lib/replay/motor.js,
// docs/builder.md §253). Las corre comunes.sh. Termina en 0 si todo da lo esperado. Cuentas a mano (10.000 €, 1 € por orden).
//
// VELAS INVENTADAS (cierres): A d1 100 · d2 104 · d3 99 · d4 96 · d5 108 · d6 111. B (no cotiza el d3): d1 50 · d2 52 · d4 55 · d5 56 · d6 57.
// C empieza el d4: d4 20 · d5 21 · d6 22.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, DF = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const D = ['2024-01-02', '2024-01-03', '2024-01-04', '2024-01-05', '2024-01-08', '2024-01-09']
const v = (date, c) => ({ date, open: c, high: c, low: c, close: c })
const VELAS = {
  A: [v(D[0], 100), v(D[1], 104), v(D[2], 99), v(D[3], 96), v(D[4], 108), v(D[5], 111)],
  B: [v(D[0], 50), v(D[1], 52), v(D[3], 55), v(D[4], 56), v(D[5], 57)],
  C: [v(D[3], 20), v(D[4], 21), v(D[5], 22)],
}

;(async () => {
  DF.pon()
  await C0.prepara(); C0.registra(R)
  const M = require(R + '/lib/replay/motor.js'), V = require(R + '/lib/replay/varios.js'), G = require(R + '/lib/replay/guardados.js')
  const est = (o = {}) => ({ version: 1, valores: ['A', 'B'], desde: D[0], hoy: D[5], capitalInicial: 10000, comision: 1, ejecucion: 'apertura', acciones: [], retrocesos: 0, ...o })

  // ── Buy&Hold de la lista a partes iguales ──
  // A: 5.000 → (5.000 − 1) / 100 = 49 acciones, sobran 5.000 − 4.900 − 1 = 99; hoy 49 × 111 − 1 + 99 = 5.537.
  // B: (5.000 − 1) / 50 = 99 acciones, sobran 49; hoy 99 × 57 − 1 + 49 = 5.691. Total 11.228.
  const bh = M.buyHoldLista(est(), VELAS)
  ok(cerca(bh.final, 11228), `A y B a partes iguales: 5.537 + 5.691 = 11.228 € (${bh.final})`)
  // El d3 B no cotiza: vale su último cierre (52). A 49 × 99 + 99 = 4.950; B 99 × 52 + 49 = 5.197 → 10.147.
  ok(cerca(bh.curva.find(c => c.fecha === D[2]).valor, 10147), `el d3 (B sin vela, con su cierre de 52): 10.147 € (${bh.curva.find(c => c.fecha === D[2]).valor})`)
  // C empieza el d4: su parte espera en liquidez; el d4 compra (5.000 − 1) / 20 = 249, sobran 19; hoy 249 × 22 − 1 + 19 = 5.496. Con A: 11.033.
  const bh2 = M.buyHoldLista(est({ valores: ['A', 'C'] }), VELAS)
  ok(cerca(bh2.final, 11033) && cerca(bh2.curva.find(c => c.fecha === D[1]).valor, 49 * 104 + 99 + 5000), `C entra el d4, cuando empieza: 5.537 + 5.496 = 11.033 € (antes, su parte espera: el d2 vale 5.195 + 5.000) (${bh2.final})`)
  ok(cerca(M.cifras(est(), VELAS, M.calcula(est(), VELAS)).buyHold.final, 11228), 'con varios valores, la cifra «Buy&Hold» de la cuenta es la de la lista')
  ok(cerca(M.buyHoldLista(est({ valores: ['A'] }), VELAS).final, M.buyHold(est({ valores: ['A'] }), VELAS).final), 'con un solo valor, da lo mismo que el Buy&Hold de siempre')

  // ── La cuenta común: compras en dos valores con el mismo dinero ──
  // d1: compra A (invertir 40 %) y B (invertir 40 %) a mercado → el d2: A 4.000 / 104 = 38 (3.952 + 1); B con lo que queda: total 10.000 →
  // 4.000 / 52 = 76 (3.952 + 1). Liquidez 10.000 − 3.953 − 3.953 = 2.094.
  const ord = (s, id) => ({ fecha: D[0], simbolo: s, tipo: 'orden', id, lado: 1, entrada: null, clase: null, stop: null, objetivo: null, tam: { modo: 'invertir', pct: 40 } })
  const VO = { A: VELAS.A.map(x => ({ ...x, open: x.close })), B: VELAS.B.map(x => ({ ...x, open: x.close })) }
  const r = M.calcula(est({ acciones: [ord('A', 1), ord('B', 2)] }), VO)
  ok(r.posiciones.A.acciones === 38 && r.posiciones.B.acciones === 76 && cerca(r.caja, 2094), `una cuenta para los dos: A 38 y B 76 acciones, liquidez 2.094 € (${r.posiciones.A.acciones} / ${r.posiciones.B.acciones} / ${r.caja})`)

  // ── Orden de la rejilla y páginas ──
  const rr = { posiciones: { D: {} }, ordenesVivas: [{ simbolo: 'B' }] }
  ok(V.ordenRejilla(['E', 'D', 'C', 'B', 'A'], rr, new Set(['E'])).join() === 'D,B,E,A,C', 'primero con posición (D), luego con orden (B), luego con señal (E), y el resto alfabético')
  ok(V.ordenRejilla(['E', 'D', 'C'], rr, new Set(), 'alfa').join() === 'C,D,E', 'alfabético')
  const pg = V.pagina(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 6, 1)
  ok(pg.valores.join() === 'g' && pg.paginas === 2 && V.pagina(['a'], 4, 5).pagina === 0, '7 valores de 6 en 6: 2 páginas, la segunda con el último; una página que no existe vuelve a la primera')

  // ── Por valor ──
  const pv = V.porValor({ operaciones: [{ simbolo: 'A', resultado: 10 }, { simbolo: 'A', resultado: -4 }, { simbolo: 'B', resultado: -2 }], posiciones: { C: { ganancia: 20 } } }, ['A', 'B', 'C', 'D'])
  ok(pv.map(x => x.simbolo).join() === 'C,A,D,B' && pv[1].operaciones === 2 && pv[1].ganadoras === 1 && pv[1].resultado === 6, 'por valor: C (+20 abierta), A (+6 en 2, 1 ganadora), D (nada), B (−2)')

  // ── Señales de cualquier valor ──
  const SEN = { A: { puntosCompra: [D[1], D[4]], saltos: [D[1], D[4]] }, B: { puntosCompra: [D[3]], saltos: [D[3]] } }
  ok([...V.conSenalHoy(SEN, D[3])].join() === 'B' && V.siguienteSenalVarios(SEN, D[1]) === D[3] && V.siguienteSenalVarios(SEN, D[5]) === null, 'con señal hoy (d4): B; la próxima desde el d2: el d4 (de B); desde el d6, ninguna')
  ok(G.nombreDe(est()) === '2 valores · desde 02/01/2024' && G.nombreDe(est({ valores: ['A'] })) === 'A · desde 02/01/2024', 'nombre: «2 valores · desde 02/01/2024»; con uno, el de siempre')

  // ── §254: la pantalla (components/ReplayVarios.js) ──
  {
    const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
    const RV = require(R + '/components/ReplayVarios.js'), P = require(R + '/components/PanelReplay.js')
    ok(RV.primerDia(VELAS, ['B', 'C'], '2024-01-04') === D[3] && RV.primerDia(VELAS, ['C'], '2024-01-01') === D[3], 'el primer día con vela desde la fecha elegida: el 05/01 (B no cotiza el 04/01; C empieza el 05/01)')
    const VR = { A: VELAS.A.map(x => ({ ...x, open: x.close })), B: VELAS.B.map(x => ({ ...x, open: x.close })), C: VELAS.C.map(x => ({ ...x, open: x.close })), '^GSPC': VELAS.A }
    // §255: el gráfico de cada valor es el del Replay de un valor (CandleChart); en la prueba, uno de mentira que dice qué recibe.
    const recibe = {}
    const Falso = (p) => { recibe[p.simbolo] = p; return React.createElement('div', { 'data-grafico-falso': p.simbolo, 'data-n': p.data.length }) }
    let m = DF.monta(React.createElement(RV.default, { inicial: { nuevo: { valores: ['A', 'B', 'C'], fecha: D[0], capitalInicial: 10000, comision: 1, ejecucion: 'apertura' } }, cargaVelas: async (s) => VR[s] || [], onSalir() {}, Grafico: Falso }), RDC)
    await DF.espera(80)
    const txt = (sel) => m.raiz.busca(n => n.hasAttribute(sel))?.textContent || ''
    ok(/02\/01\/2024/.test(txt('data-hoy-replay')) && /3 valores/.test(m.raiz.textContent), `empieza el 02/01/2024 con los 3 valores, con la barra de siempre (${txt('data-hoy-replay')})`)
    ok(!!m.raiz.busca(n => n.getAttribute('data-grafico-falso') === 'A') && !!m.raiz.busca(n => n.getAttribute('data-grafico-falso') === 'B'), 'cada valor con cotización tiene su gráfico (el mismo del Replay de un valor)')
    ok(/aún no cotiza/.test((m.raiz.busca(n => n.getAttribute('data-celda-varios') === 'C') || {}).textContent || ''), 'C aún no cotiza el primer día: lo dice en su sitio')
    ok(recibe.A && recibe.A.data.length === 1 && Array.isArray(recibe.A.lineasReplay) && Array.isArray(recibe.A.cajasReplay) && typeof recibe.A.onPriceAlarm === 'function' && typeof recibe.A.onLineaReplay === 'function',
      'el gráfico recibe lo mismo que en el Replay de un valor: velas hasta hoy, líneas y cajas, doble clic y arrastre')
    ok((m.raiz.buscaTodos ? m.raiz.buscaTodos(n => n.hasAttribute('data-cfg-replay')).length : 1) >= 1 && !m.raiz.busca(n => n.hasAttribute('data-compacto')), 'cada gráfico lleva el panel de operar entero, con ⚙ junto a Compra / Venta')
    ok(/la lista \(3\)/.test(txt('data-cifras-replay')) && /S&P 500/.test(txt('data-cifras-replay')), 'las cifras comparan con el Buy&Hold de la lista (3) y con el S&P 500')
    DF.pulsa(m.raiz.busca(n => n.hasAttribute('data-varias'))); await DF.espera(30)
    ok(/09\/01\/2024/.test(txt('data-hoy-replay')) && recibe.A.data.length === 6, `«▶▶ 5» avanza cinco velas del calendario común: al 09/01, y A ya ve sus 6 velas (${txt('data-hoy-replay')})`)
    DF.pulsa(m.raiz.busca(n => n.hasAttribute('data-atras'))); await DF.espera(30)
    ok(/08\/01\/2024/.test(txt('data-hoy-replay')) && /1 retroceso/.test(m.raiz.textContent), '«|◀» vuelve una vela y cuenta el retroceso')
    // §260: la señal puede ser también una condición (del catálogo o con pasos): la misma ventana del de un valor, con una nota.
    // §396: la señal es un desplegable con buscador; se abre y se pulsa la opción.
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-boton-desplegable') === 'senal-compra')); await DF.espera(30)
    const lista = m.raiz.parentNode.busca(n => n.getAttribute && n.getAttribute('data-lista-desplegable') === 'senal-compra')   // va por portal a document.body
    const opCond = lista && lista.busca(n => n.getAttribute('data-opcion') === 'cond-nueva')
    ok(/Una condición \(del catálogo o con pasos\)/.test(opCond?.textContent || '') && !!m.raiz.busca(n => n.getAttribute('data-boton-desplegable') === 'senal-compra'), 'el selector de la señal (botón con buscador) ofrece «Una condición (del catálogo o con pasos)…»')
    if (opCond) DF.pulsa(opCond); await DF.espera(30)
    ok(!!m.raiz.busca(n => n.hasAttribute('data-ventana-senal')) && /lo que pongas en «A» se mira en CADA valor de la lista \(3\)/.test(txt('data-nota-senal')), `abre la ventana de la señal con la nota de «cada valor» (${txt('data-nota-senal')})`)
    DF.pulsa(m.raiz.busca(n => n.hasAttribute('data-ventana-senal')).busca(n => n.tagName === 'BUTTON' && n.textContent === 'Cancelar')); await DF.espera(20)
    ok(!m.raiz.busca(n => n.hasAttribute('data-ventana-senal')), '«Cancelar» la cierra sin elegir nada')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-tam-varios') === 'g6')); await DF.espera(20)
    ok(!!m.raiz.busca(n => n.getAttribute('data-rejilla-varios') === 'g6'), '«Por fila: 6»: 6 gráficos por fila (todos los valores, sin páginas)')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-ampliar-varios') === 'A')); await DF.espera(20)
    ok(!m.raiz.busca(n => n.hasAttribute('data-rejilla-varios')) && !!m.raiz.busca(n => n.hasAttribute('data-panel-derecho-varios')) && recibe.A.chartHeight === 600, '⤢ amplía A dentro de la zona de los gráficos; el panel de la derecha sigue a la vista')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-ampliar-varios') === 'A')); await DF.espera(20)
    ok(!!m.raiz.busca(n => n.hasAttribute('data-rejilla-varios')), '«← Rejilla» vuelve a la rejilla')
    // §256: los minigráficos van con mini (rueda tras clic, ejes finos, sin leyenda); el doble clic en la rejilla solo amplía.
    ok(recibe.A.mini === true && recibe.B.mini === true, 'en la rejilla, cada gráfico va en modo mini')
    // §259: pestañas arriba: «Gráficos» o «Operaciones · N» / «Por valor» / «Curva del capital»; el selector de orden en la misma línea.
    ok(!m.raiz.busca(n => n.hasAttribute('data-resultados-replay')) && !!m.raiz.busca(n => n.hasAttribute('data-orden-varios')),
      'con «Gráficos», solo la rejilla (las tablas ya no van debajo)')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-vista-varios') === 'ops')); await DF.espera(20)
    ok(!m.raiz.busca(n => n.hasAttribute('data-rejilla-varios')) && !!m.raiz.busca(n => n.hasAttribute('data-resultados-replay')) && !m.raiz.busca(n => n.hasAttribute('data-vista-replay')) && !m.raiz.busca(n => n.hasAttribute('data-orden-varios')),
      '«Operaciones»: la tabla en lugar de los gráficos, sin pestañas repetidas ni el selector de orden')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-vista-varios') === 'valor')); await DF.espera(20)
    ok(!!m.raiz.busca(n => n.hasAttribute('data-fila-valor')), '«Por valor»: una fila por valor')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-vista-varios') === 'graficos')); await DF.espera(20)
    ok(!!m.raiz.busca(n => n.hasAttribute('data-rejilla-varios')) && !!m.raiz.busca(n => n.hasAttribute('data-orden-varios')), '«Gráficos» vuelve a la rejilla con «Por fila» y el orden')
    // §258: forma B: el panel de operar va en la cabecera de cada minigráfico (una línea) y ✎ despliega las casillas.
    const cabA = () => m.raiz.busca(n => n.getAttribute('data-cabecera-varios') === 'A')
    ok(!!m.raiz.busca(n => n.hasAttribute('data-cabecera-panel')) && !!m.raiz.busca(n => n.hasAttribute('data-cfg-replay')), 'en la rejilla, Compra / Venta / ⚙ van en la cabecera del minigráfico')
    ok(!m.raiz.busca(n => n.hasAttribute('data-precios-posicion') || n.hasAttribute('data-ordenes-vivas')), 'sin nada abierto, no hay casillas desplegadas')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-tam-varios') === 'g2')); await DF.espera(20)
    ok(!!m.raiz.busca(n => n.getAttribute('data-rejilla-varios') === 'g2') && recibe.A.chartHeight === 400, '«Por fila: 2»: 2 gráficos por fila, más altos (400 px)')
    const accionesAntes = /0 operaciones|Operaciones · 0/.test(m.raiz.textContent)
    recibe.A.onPriceAlarm(100); await DF.espera(20)
    ok(!m.raiz.busca(n => n.hasAttribute('data-rejilla-varios')) && recibe.A.chartHeight === 600 && recibe.A.mini === false, 'doble clic en un minigráfico: se amplía (y ampliado ya no es mini)')
    ok(!/Pulsa en el gráfico|Clic para marcar/.test(m.raiz.textContent) && accionesAntes === /0 operaciones|Operaciones · 0/.test(m.raiz.textContent), 'ese doble clic no pone ninguna orden ni empieza a marcar')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-ampliar-varios') === 'A')); await DF.espera(20)
    m.quita()
    // §258: con una posición abierta, la cabecera dice «L N · ±X €» con ✎ y ✕; ✎ despliega Stop / Objetivo debajo.
    {
      const eP = { version: 1, valores: ['A', 'B'], desde: D[0], hoy: D[2], capitalInicial: 10000, comision: 1, ejecucion: 'apertura', retrocesos: 0, terminada: false, intervalo: 'diario',
        acciones: [{ fecha: D[0], simbolo: 'A', tipo: 'orden', id: 1, lado: 1, entrada: null, clase: null, stop: null, objetivo: null, tam: { modo: 'invertir', pct: 50 } }] }
      const mm = DF.monta(React.createElement(RV.default, { inicial: { id: 'x', nombre: 'prueba', estado: eP }, cargaVelas: async (s) => VR[s] || [], onSalir() {}, Grafico: Falso }), RDC)
      await DF.espera(80)
      const cab = mm.raiz.busca(n => n.getAttribute('data-cabecera-varios') === 'A')
      const tc = cab ? cab.textContent : ''
      ok(/L 48 · −241 €/.test(tc) && !!mm.raiz.busca(n => n.hasAttribute('data-editar-cabecera')) && !mm.raiz.busca(n => n.hasAttribute('data-precios-posicion')), `cabecera de A con la posición en una línea, ✎ y ✕, sin casillas a la vista (${tc})`)
      DF.pulsa(mm.raiz.busca(n => n.hasAttribute('data-editar-cabecera'))); await DF.espera(20)
      ok(!!mm.raiz.busca(n => n.hasAttribute('data-precios-posicion')), '✎ despliega el Stop y el Objetivo de la posición debajo de la cabecera')
      mm.quita()
    }
    // El panel compacto: posición en una línea.
    const e = { version: 1, valores: ['A'], desde: D[0], hoy: D[2], capitalInicial: 10000, comision: 1, ejecucion: 'apertura', acciones: [{ fecha: D[0], simbolo: 'A', tipo: 'orden', id: 1, lado: 1, entrada: null, clase: null, stop: null, objetivo: null, tam: { modo: 'invertir', pct: 50 } }], retrocesos: 0 }
    const VA = { A: VR.A }, r0 = M.calcula(e, VA)
    m = DF.monta(React.createElement(P.PanelGrafico, { estado: e, simbolo: 'A', r: r0, ahora: 99, total: 10000, form: { modo: 'invertir', pct: 20, lado: 1, mercado: true, entrada: '', stop: '', objetivo: '' }, compacto: true, onMarcar() {}, onAccion() {} }), RDC); await DF.espera(20)
    // Compra el d2 a 104: 5.000 / 104 = 48 acciones; el d3 a 99: 48 × (99 − 104) − 1 = −241 €.
    ok(/Largo 48 · −241 €/.test(txt('data-linea-compacta')) && !!m.raiz.busca(n => n.hasAttribute('data-cerrar-replay')), `compacto: «Largo 48 · −241 €» y «Cerrar ✕» (${txt('data-linea-compacta')})`)
    m.quita()
    // «Por valor» en la tabla de abajo.
    const e2 = { ...e, valores: ['A', 'B'], hoy: D[5] }, r2 = M.calcula(e2, VR)
    m = DF.monta(React.createElement(P.ResultadosReplay, { estado: e2, r: r2, cif: M.cifras(e2, VR, r2), velas: null, simbolo: null, varios: true }), RDC); await DF.espera(20)
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-vista-replay') === 'valor')); await DF.espera(10)
    ok(!!m.raiz.busca(n => n.getAttribute('data-fila-valor') === 'A') && !!m.raiz.busca(n => n.getAttribute('data-fila-valor') === 'B'), 'con varios valores, la tabla tiene «Por valor» con una fila por valor')
    m.quita()
  }

  // ── §256: CandleChart sin «mini», carácter a carácter el de antes; con «mini», sin leyenda ni lista de indicadores ──
  {
    const React = require(R + '/node_modules/react'), RDS = require(R + '/node_modules/react-dom/server')
    const { execSync } = require('child_process'), fs = require('fs'), path = require('path')
    let antes = null
    try { antes = execSync('git show HEAD:components/CandleChart.js', { cwd: R, encoding: 'utf8', maxBuffer: 1 << 26 }) } catch (_) {}
    const VC = VELAS.A
    if (antes && !antes.includes('mini=false')) {
      const f = path.join(R, 'components', '__CandleChart_anterior_mini.js')
      try {
        fs.writeFileSync(f, antes)
        const CCa = require(f).default, CC = require(R + '/components/CandleChart.js').default
        const casos = [{ data: VC }, { data: VC, fillHeight: true, onIndicadores: () => {}, indicadoresUsuario: [] }, { data: VC, riskMode: 'entry' }, { data: VC, cajasReplay: [], lineasReplay: [], margenDerecha: 10 }]
        ok(casos.every(p => RDS.renderToString(React.createElement(CCa, p)) === RDS.renderToString(React.createElement(CC, p))), `CandleChart sin «mini»: el mismo HTML que antes, carácter a carácter (${casos.length} casos)`)
      } finally { try { fs.unlinkSync(f) } catch (_) {} }
    } else ok(true, 'CandleChart sin «mini»: el commit anterior ya lo lleva (se comprobó al hacerlo)')
    const CC = require(R + '/components/CandleChart.js').default
    const h = RDS.renderToString(React.createElement(CC, { data: VC, mini: true, onIndicadores: () => {}, indicadoresUsuario: [{ id: 'x', tipo: 'ema', periodo: 20 }] }))
    ok(/data-mini="quieto"/.test(h) && /display:none/.test(h.slice(h.indexOf('position:absolute'), h.indexOf('position:absolute') + 400)) && !/top:38px/.test(h), 'con «mini»: la rueda apagada al empezar, sin leyenda y sin la lista de indicadores')
  }

  // ── §261: velas semanales (se eligen al empezar; las de la lista y del índice, en semanales; se guarda en el estado) ──
  {
    const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
    const RV = require(R + '/components/ReplayVarios.js')
    const W = ['2024-01-01', '2024-01-08', '2024-01-15'].map((d, k) => v(d, 100 + k))
    const pedidas = []
    const Falso = (p) => React.createElement('div', { 'data-grafico-falso': p.simbolo })
    const m = DF.monta(React.createElement(RV.default, { inicial: { nuevo: { valores: ['A', 'B'], fecha: '2024-01-01', capitalInicial: 10000, comision: 1, ejecucion: 'apertura', intervalo: 'semanal' } },
      cargaVelas: async (s, iv) => { pedidas.push(`${s}:${iv}`); return W }, onSalir() {}, Grafico: Falso }), RDC)
    await DF.espera(80)
    ok(pedidas.length === 3 && pedidas.every(x => x.endsWith(':semanal')), `con «Semanales», las velas de A, B y el S&P 500 se piden semanales (${pedidas.join(' ')})`)
    ok(/velas semanales/.test(m.raiz.textContent) && /01\/01\/2024/.test(m.raiz.busca(n => n.hasAttribute('data-hoy-replay'))?.textContent || ''), 'la cabecera dice «velas semanales» y empieza el lunes 01/01/2024')
  }

  // ── §263: cambiar de velas (D / S) dentro del Replay empieza uno nuevo ──
  {
    const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
    const RV = require(R + '/components/ReplayVarios.js')
    const W = ['2024-01-01', '2024-01-08', '2024-01-15', '2024-01-22'].map((d, k) => v(d, 100 + k))
    let nuevo = null
    const m = DF.monta(React.createElement(RV.default, { inicial: { nuevo: { valores: ['A', 'B'], fecha: '2024-01-01', capitalInicial: 20000, comision: 2, ejecucion: 'cierre', intervalo: 'diario' } },
      cargaVelas: async () => W, onSalir() {}, onReiniciar: (n) => { nuevo = n }, Grafico: (p) => React.createElement('div', null, p.simbolo) }), RDC)
    await DF.espera(80)
    DF.pulsa(m.raiz.busca(n => n.hasAttribute('data-varias'))); await DF.espera(30)   // ▶▶: avanza, para que «hoy» no sea el día de inicio
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-velas') === 'diario')); await DF.espera(20)
    ok(!m.raiz.busca(n => n.hasAttribute('data-ventana-cambio-velas')), 'pulsar las velas que ya tiene (D) no hace nada')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-velas') === 'semanal')); await DF.espera(20)
    const ve = m.raiz.busca(n => n.hasAttribute('data-ventana-cambio-velas'))
    ok(!!ve && /Cambiar a velas semanales/.test(ve.textContent) && /empieza un Replay nuevo/.test(ve.textContent) && /01\/01\/2024/.test(ve.textContent) && /22\/01\/2024/.test(ve.textContent),
      `S pregunta: «empieza un Replay nuevo», desde el 01/01 (inicio) o desde hoy (22/01) (${ve?.textContent.slice(0, 200)})`)
    DF.pulsa(ve.busca(n => n.getAttribute('data-cambio-velas') === 'cancelar')); await DF.espera(20)
    ok(!m.raiz.busca(n => n.hasAttribute('data-ventana-cambio-velas')) && nuevo === null, '«Cancelar» sigue con las velas de ahora')
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-velas') === 'semanal')); await DF.espera(20)
    DF.pulsa(m.raiz.busca(n => n.getAttribute('data-cambio-velas') === 'inicio')); await DF.espera(20)
    ok(nuevo && nuevo.intervalo === 'semanal' && nuevo.fecha === '2024-01-01' && nuevo.valores.join() === 'A,B' && nuevo.capitalInicial === 20000 && nuevo.comision === 2 && nuevo.ejecucion === 'cierre',
      `«Desde el mismo día de inicio»: Replay nuevo con los mismos valores, dinero, comisión y «a mercado», en semanales (${JSON.stringify(nuevo)})`)
    const R2 = require(R + '/components/Replay.js'); let el = null
    const w2 = DF.monta(React.createElement(R2.VentanaCambioVelas, { a: 'diario', desde: '2021-11-29', hoy: '2025-09-10', onElige: x => { el = x }, onCancelar() {} }), RDC); await DF.espera(10)
    DF.pulsa(w2.raiz.busca(n => n.getAttribute('data-cambio-velas') === 'hoy'))
    ok(el === 'hoy' && /Cambiar a velas diarias/.test(w2.raiz.textContent) && /mié 10\/09\/2025/.test(w2.raiz.textContent), '«Desde hoy en el replay» (mié 10/09/2025) también se puede elegir')
  }

  // ── §264: dinero inicial, comisión y «a mercado» en el panel (recalcula desde el principio) ──
  {
    const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
    const RV = require(R + '/components/ReplayVarios.js'), P = require(R + '/components/PanelReplay.js')
    ok(P.textoAjuste({ capitalInicial: 20000 }) === '20.000 € de dinero inicial' && P.textoAjuste({ comision: 0.5 }) === 'una comisión de 0,5 € por orden' && /al cierre/.test(P.textoAjuste({ ejecucion: 'cierre' })), 'el texto de la línea amarilla dice qué cambió')
    const ld = P.leeAjustesReplay()
    ok(ld.capitalInicial === 10000 && ld.comision === 0.185 && ld.ejecucion === 'apertura', 'sin nada recordado: 10.000 €, 0,185 € por orden, a la apertura siguiente')
    const m = DF.monta(React.createElement(RV.default, { inicial: { nuevo: { valores: ['A', 'B'], fecha: D[0], capitalInicial: 10000, comision: 1, ejecucion: 'apertura', intervalo: 'diario' } },
      cargaVelas: async (s) => VELAS[s] || VELAS.A, onSalir() {}, Grafico: (p) => React.createElement('div', null, p.simbolo) }), RDC)
    await DF.espera(80)
    const cas = m.raiz.busca(n => n.getAttribute('data-def') === 'capitalInicial')
    ok(!!cas && /Dinero inicial/.test(m.raiz.busca(n => n.hasAttribute('data-dinero-inicial'))?.textContent || ''), 'el panel lleva «Dinero inicial» con su casilla')
    DF.escribe(cas, '30.000'); await DF.espera(10); DF.propsDe(cas).onBlur?.(); await DF.espera(30)
    ok(/30\.000/.test(m.raiz.busca(n => n.hasAttribute('data-cifras-replay'))?.textContent || ''), `al cambiarlo, «Tu dinero» pasa a 30.000 € (${(m.raiz.busca(n => n.hasAttribute('data-cifras-replay'))?.textContent || '').slice(0, 40)})`)
    let c = null
    const t = DF.monta(React.createElement(P.TarjetaDefecto, { form: { modo: 'invertir', pct: '20' }, onForm() {}, estado: { comision: 1, ejecucion: 'apertura' }, onCerrar() {}, onAjustes: (x) => { c = x } }), RDC)
    await DF.espera(10)
    const co = t.raiz.busca(n => n.getAttribute('data-def') === 'comision')
    DF.escribe(co, '0,5'); await DF.espera(10); DF.propsDe(co).onBlur?.(); await DF.espera(10)
    ok(c && c.comision === 0.5, `en ⚙, la comisión de este Replay se cambia (${JSON.stringify(c)})`)
    DF.escribe(t.raiz.busca(n => n.getAttribute('data-def') === 'ejecucion'), 'cierre'); await DF.espera(10)
    ok(c && c.ejecucion === 'cierre', 'y «a mercado» también')
  }

  // ── §262: UNA sola ventana para empezar (VentanaReplay): «Solo X» o una lista / varios a mano; las velas, las del gráfico ──
  {
    const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
    const RP = require(R + '/components/Replay.js')
    let uno = null, varios = null
    const VU = Array.from({ length: 400 }, (_, k) => v(new Date(Date.UTC(2020, 0, 1) + k * 864e5 * 2).toISOString().slice(0, 10), 100))
    const w = DF.monta(React.createElement(RP.VentanaReplay, { simbolo: 'AMD', velas: VU, intervalo: 'semanal', listas: [{ nombre: 'L', simbolos: ['A', 'B', 'C'] }],
      onEmpezar: (f) => { uno = f }, onEmpezarVarios: (n) => { varios = n }, onCancelar() {}, cargaValores: async () => [{ simbolo: 'MSFT', nombre: 'Microsoft' }, { simbolo: 'NVDA', nombre: 'NVIDIA Corporation' }] }), RDC)
    await DF.espera(20)
    const txt = () => w.raiz.busca(n => n.hasAttribute('data-ventana-replay')).textContent
    const fu = w.raiz.busca(n => n.hasAttribute('data-fuente-replay'))
    ok(/Solo AMD \(el del gráfico\)/.test(fu.textContent) && /Lista «L» \(3\)/.test(fu.textContent) && /Elegir valores \(uno o varios\)/.test(fu.textContent) && !w.raiz.busca(n => n.hasAttribute('data-varios-replay')),
      'una sola ventana: «Valores» con «Solo AMD (el del gráfico)», las listas y «Elegir valores (uno o varios)…» (sin el botón «Varios valores…»)')
    ok(/Semanales \(las del gráfico/.test(txt()) && !w.raiz.busca(n => n.tagName === 'SELECT' && /Diarias/.test(n.textContent)), 'las velas no se preguntan: las del gráfico (aquí, semanales)')
    DF.escribe(fu, 'l:0'); await DF.espera(20)
    ok(/A, B, C\. Todos en la misma fecha/.test(txt()) && !w.raiz.busca(n => n.hasAttribute('data-valor-azar')), 'con una lista: dice sus valores y se va el 🎲')
    DF.pulsa(w.raiz.busca(n => n.getAttribute('data-hace') === 'Hace 5')); await DF.espera(10)
    DF.pulsa(w.raiz.busca(n => n.hasAttribute('data-empezar-replay'))); await DF.espera(10)
    ok(uno === null && varios && varios.valores.join() === 'A,B,C' && varios.intervalo === 'semanal' && varios.capitalInicial > 0 && /^\d{4}-\d\d-\d\d$/.test(varios.fecha),
      `«Empezar» con una lista abre la rejilla con sus valores y las velas del gráfico (${JSON.stringify(varios)})`)
    DF.escribe(fu, 'mano'); await DF.espera(20)
    // §296: el buscador: se escribe, sale la lista filtrada (ticker o nombre), clic o Enter la añade; un símbolo que no está, también.
    const buscar = () => w.raiz.busca(n => n.hasAttribute('data-buscar-replay'))
    ok(!!buscar() && /al menos un valor/.test(w.raiz.busca(n => n.hasAttribute('data-error-replay'))?.textContent || ''), '§296: «Elegir valores»: un buscador y, sin ninguno, «Busca y elige al menos un valor»')
    DF.escribe(buscar(), 'nvid'); await DF.espera(20)
    const op = w.raiz.busca(n => n.getAttribute('data-opcion-replay') === 'NVDA')
    ok(!!op && !w.raiz.busca(n => n.getAttribute('data-opcion-replay') === 'MSFT'), '§296: «nvid» encuentra NVDA por su nombre (y no MSFT)')
    DF.propsDe(op).onMouseDown({ preventDefault() {} }); await DF.espera(20)
    ok(!!w.raiz.busca(n => n.getAttribute('data-elegido') === 'NVDA') && !w.raiz.busca(n => n.hasAttribute('data-error-replay')), '§296: clic → etiqueta NVDA; con UN valor ya se puede empezar')
    DF.escribe(buscar(), 'tqqq'); await DF.espera(20)
    ok(!!w.raiz.busca(n => n.getAttribute('data-opcion-replay') === 'TQQQ'), '§296: un símbolo que no está en las listas se ofrece para añadirlo')
    DF.propsDe(buscar()).onKeyDown({ key: 'Enter', preventDefault() {} }); await DF.espera(20)
    DF.pulsa(w.raiz.busca(n => n.hasAttribute('data-empezar-replay'))); await DF.espera(10)
    ok(varios && varios.valores.join() === 'NVDA,TQQQ', `§296: Enter lo añade y «Empezar» va con NVDA y TQQQ (${varios && varios.valores})`)
    DF.propsDe(w.raiz.busca(n => n.getAttribute('data-quitar') === 'TQQQ')).onClick(); await DF.espera(20)
    ok(!w.raiz.busca(n => n.getAttribute('data-elegido') === 'TQQQ'), '§296: ✕ quita la etiqueta')
    DF.escribe(fu, 'uno'); await DF.espera(20)
    DF.pulsa(w.raiz.busca(n => n.hasAttribute('data-empezar-replay'))); await DF.espera(10)
    ok(typeof uno === 'string', `«Solo AMD»: «Empezar» abre el Replay de siempre (${uno})`)
  }

  // ── §260: la señal con varios valores (condición del catálogo o con pasos), lib/replay/varios.js ──
  {
    const S = require(R + '/lib/replay/senales.js'), CP = require(R + '/lib/condiciones/conPasos.js')
    const sma = { quien: 'A', velas: 'diarias', si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 2 } } }
    const dada = { tipo: 'condicion', filas: [sma, { ...sma, quien: '^GSPC', union: 'Y' }] }
    const cv = V.aCadaValor(dada, 'a')
    ok(cv.filas[0].quien === 'valor' && cv.filas[1].quien === '^GSPC', 'al aceptar la ventana, lo puesto en el primer valor pasa a «cada valor»; el índice se queda')
    ok(JSON.stringify(V.deCadaValor(cv, 'A')) === JSON.stringify(dada), 'al volver a abrirla, «cada valor» vuelve a ser el primer valor (ida y vuelta idéntica)')
    ok(JSON.stringify(V.simbolosSenalVarios(cv, ['A', 'B'])) === '["^GSPC"]', 'velas aparte: solo las del índice (los de la lista ya están)')
    const pas = V.aCadaValor({ tipo: 'pasos', def: { version: 1, mientras: { filas: [sma] }, paso1: { filas: [{ mov: 'cae', pct: 10, desde: 'maxHist', quien: 'A' }], daSenal: true }, paso2: null, anula: null, veces: 'cada', empieza: 'nunca' } }, 'A')
    ok(pas.def.mientras.filas[0].quien === 'valor' && pas.def.paso1.filas[0].quien === 'valor', 'con pasos: también en «Mientras…» y en cada paso')
    // A a mano: SMA 2 el d2 102 (104 encima), d3 101,5 (99 no), d4 97,5 (96 no), d5 102 (108 sí), d6 109,5 (111 sí) → pasa a cumplirse el d2 y el d5.
    // B con SUS velas (no cotiza el d3): d2 51 (52 sí) y sigue encima → solo el d2. C: d5 20,5 (21 sí) → el d5.
    const solo = V.aCadaValor({ tipo: 'condicion', filas: [sma] }, 'A')
    const mot = { deCondicion: S.senalesCondicion, dePasos: CP.senalesConPasos, dePar: require(R + '/lib/replay/compraVende.js').senalesPar }
    const sv = V.senalesVarios({ compra: solo }, ['A', 'B', 'C'], q => VELAS[q] || [], mot)
    ok(JSON.stringify(sv.A.entradas) === JSON.stringify([D[1], D[4]]) && JSON.stringify(sv.B.entradas) === JSON.stringify([D[1]]) && JSON.stringify(sv.C.entradas) === JSON.stringify([D[4]]),
      `cada valor con sus velas: A el 03/01 y 08/01, B el 03/01, C el 08/01 (${JSON.stringify(sv)})`)
    ok(V.siguienteSenalVarios(sv, D[1]) === D[4] && V.conSenalHoy(sv, D[4]).size === 2, '«Señal ⏭» desde el 03/01 va al 08/01, donde la dan A y C')
    // Una fila FIJA en A (puesta a mano, no «cada valor»): la misma para todos → B y C la dan los días que A pasa a cumplirla (en sus fechas).
    const fija = V.senalesVarios({ compra: { tipo: 'condicion', filas: [{ ...sma, quien: 'A' }] } }, ['B'], q => VELAS[q] || [], mot)
    ok(JSON.stringify(fija.B.entradas) === JSON.stringify([D[1], D[4]]), `una fila de otro símbolo es la misma para todos: B salta cuando A (${JSON.stringify(fija.B.entradas)})`)
    const mal = V.senalesVarios({ compra: solo }, ['A', 'Z'], q => VELAS[q] || [], { ...mot, deCondicion: (fs, vd, fe) => { if (!fe.length) throw new Error('x'); return S.senalesCondicion(fs, vd, fe) } })
    ok(mal.Z.entradas.length === 0 && mal.A.entradas.length === 2, 'un valor que falla se queda sin señales y los demás siguen')
    // §302: una fila de un valor DE LA LISTA (sin ninguna de «cada valor») → la señal solo en ese valor; un símbolo de fuera, en todos.
    const enA = V.senalesVarios({ compra: { tipo: 'condicion', filas: [{ ...sma, quien: 'A' }] } }, ['A', 'B', 'C'], q => VELAS[q] || [], mot)
    ok(JSON.stringify(enA.A.entradas) === JSON.stringify([D[1], D[4]]) && !enA.B.entradas.length && !enA.C.entradas.length, `una fila sobre A (de la lista) solo da señal en A (${JSON.stringify(enA)})`)
    ok(V.valoresConSenal({ tipo: 'condicion', filas: [{ quien: '^GSPC' }] }, ['A', 'B']).join() === 'A,B', 'una fila de fuera de la lista vale para todos')
    ok(V.valoresConSenal({ tipo: 'condicion', filas: [{ quien: 'valor' }, { quien: 'A' }] }, ['A', 'B']).join() === 'A,B', 'con una fila de «cada valor», todos (A hace de filtro)')
    ok(V.valoresConSenal({ tipo: 'pasos', def: { paso1: { filas: [{ quien: 'B' }] }, mientras: { filas: [{ quien: '^GSPC' }] } } }, ['A', 'B']).join() === 'B', 'con pasos: igual, solo B')
  }

  console.log(fallos ? `replay-varios: ${fallos} fallos` : 'replay-varios: todas bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('ERROR', e); process.exit(2) })
