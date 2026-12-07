// scripts/comprobaciones/comparar-planes.js — «Comparar planes» (docs/builder.md §128): las cuentas de lib/builder/comparaPlanes.js a mano
// con el motor, y la pantalla montada de verdad en Node (domFalso.js) dentro del paso 3. Las corre comunes.sh. Termina en 0 si todo va bien.
//   1 · Cifras: las de la tarjeta = las de la pestaña (cifrasPlan); «Crecimiento de 100 €» acaba en 100 × (1 + CAGR)^años; con QQQ plano, 100.
//   2 · Qué se compara: dinero distinto → ⚠ en aportado, final, impuestos y comisiones; periodo distinto → también CAGR, TIR y caída; los tramos, siempre.
//   3 · La respuesta de /api/plan con el VL de QQQ y SPY (§128) no cambia ninguna cifra de la pestaña.
//   4 · Montada: tarjetas, avisos, ★, fichas, QQQ/SPY, modos del gráfico, «Volver al plan», «Abrir», y los dos tonos;
//       §135: sin cabecera de pasos ni pestañas al comparar, y «Ocultar ▲» (una línea por plan, mismas cifras, gráfico de 470 px).
//   5 · §169: ids como texto y copias sin guardar del plan abierto con otra estrategia (la copia con su misma estrategia = el plan).
//   6 · §170: el botón «Comparar con otras estrategias ▾»: menú sin la del plan, hasta 3, base «tal como está», las copias se olvidan al volver.
//   7 · §171: los costes se comparan por lo que significan (sin ⚠ falso entre un plan guardado y su copia).
//   8 · §172: la vista «Tabla» (cifras de «Detalle» de cada plan; ★ y ⚠ como en las tarjetas; Buy&Hold solo con todo igual).
//   9 · §173: «Guardar como plan» en una copia (nombre propuesto, se guarda tal cual, ocupa su sitio en la comparación).
//  10 · §175: las listas de estrategias como el selector de valores (casilla a la izquierda, buscador, marcadas arriba) y el selector de
//       UNA estrategia del bloque (con su etiqueta de la prueba, las semanales elegibles y las de código en gris al final).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-9) => Number.isFinite(a) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const dia = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
  entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
  salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
  parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
// Los mismos datos a mano que planes-pantalla.js: la acción va de 100 a 114 (el plan entra a 105 y sale a 114); QQQ y SPY, planos en 100.
const PERIODO = [[100, 100, 100, 100], [100, 105, 100, 104], [105, 108, 104, 107], [107, 111, 106, 110], [110, 113, 109, 112], [112, 116, 111, 115],
  [115, 119, 114, 118], [118, 121, 117, 120], [120, 120, 112, 113], [114, 115, 113, 114], [114, 115, 113, 114], [114, 115, 113, 114]]
const datosMano = (fechasPeriodo) => {
  const cal = Array.from({ length: 300 }, (_, i) => dia('2019-01-01', i)), fechas = [...cal, ...fechasPeriodo]
  const vela = (date, [open, high, low, close]) => ({ date, open, high, low, close, volume: 1000 })
  const TEST = fechas.map((f, i) => vela(f, i < 300 ? [100, 100, 100, 100] : PERIODO[i - 300])), OCI = fechas.map(f => vela(f, [50, 50, 50, 50]))
  const plano = fechas.map(date => ({ date, open: 100, close: 100 }))
  return { fechas, qqq: plano, spy: plano, etf: fechas.map(() => null), qqqVelas: plano, velas: { TEST, OCI } }
}
const ESTR = { id: 'x', name: 'EMA2', definition: EMA, params: { ema: 2 } }
const planMano = (fs, extra = {}) => ({ tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
  piezas: [{ id: 'e', tipo: 'estrategia', estrategia: ESTR, activo: 'TEST', peso: 1, ocioso: 'OCI', aportacionDentro: 'espera', apalancamiento: 1 }],
  reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, costes: null, periodo: { desde: fs[0], hasta: fs[fs.length - 1] }, ...extra })

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), E = require(R + '/lib/planes/evalua.js'), Pa = require(R + '/lib/builder/planPantalla.js'), K = require(R + '/lib/builder/comparaPlanes.js')
  // La respuesta de /api/plan, como la da ahora (§128: patrimonio y VL de las cuatro referencias). sinVlRefs: como antes (QQQ y SPY sin VL).
  const conResp = (plan, datos, sinVlRefs = false) => { const e0 = E.evaluaPlan(plan, datos, { detalle: true, libro: true }), ej0 = Object.fromEntries(E.referenciasDe(plan).filter(x => ['OCIOSO_LIQUIDEZ', 'ACTIVO', 'QQQ', 'SPY'].includes(x.id)).map(x => [x.id, P.ejecutaPlan(x.plan, datos, { detalle: false })]))
    return { evaluacion: e0, curvas: Object.fromEntries(Object.entries(ej0).map(([id, r]) => [id, sinVlRefs && ['QQQ', 'SPY'].includes(id) ? { patrimonio: r.serie.map(x => x.patrimonio) } : { patrimonio: r.serie.map(x => x.patrimonio), vl: r.serie.map(x => x.vl) }])), ordenesReferencias: Object.fromEntries(Object.entries(ej0).map(([id, r]) => [id, r.costes.ordenes])) } }

  // ── 1 · Cifras ──
  const fs = [...Array.from({ length: 11 }, (_, i) => dia('2020-03-02', i)), '2030-03-02'], anios = (Date.parse('2030-03-02') - Date.parse('2020-03-02')) / 864e5 / 365.25
  const pA = planMano(fs), dA = datosMano(fs), rA = conResp(pA, dA), cA = K.cifrasComparacion(rA, pA), sA = Pa.cifrasPlan(rA, pA)
  const FIN_PLAN = 10000 * 114 / 105 - (10000 / 105 * 9) * 0.19   // 10.694,29 €: compra a 105, vende a 114, 19 % de 857,14 €
  ok(cerca(cA.valores.final, FIN_PLAN) && cA.valores.final === sA.seis.final, `«Tienes al final» = el de la pestaña = 10.694,29 € (obtenido ${cA.valores.final})`)
  ok(['aportado', 'twr', 'tir', 'impuestos', 'costes'].every(k => cA.valores[k] === sA.seis[k]) && cA.valores.caida === sA.seis.caidaPct && cA.valores.t1 === (sA.tramos[0]?.cagr ?? null), 'aportado, CAGR, TIR, caída, impuestos, comisiones y tramos: los de la pestaña')
  const finC = cA.crec[cA.crec.length - 1]
  ok(cerca(finC, 100 * FIN_PLAN / 10000, 1e-9), `«Crecimiento de 100 €» sin aportaciones: 100 × final / 10.000 = 106,94 € (obtenido ${finC.toFixed(4)})`)
  ok(cerca(finC / 100, Math.pow(1 + cA.valores.twr, anios), 1e-9), 'y = 100 × (1 + CAGR del plan)^años')
  ok(cA.refs.QQQ && cA.refs.QQQ.crec.every(x => cerca(x, 100)) && cerca(cA.refs.QQQ.twr, 0, 1e-12) && cerca(cA.refs.SPY.final, 10000), 'QQQ y SPY planos en 100: su línea se queda en 100 €, CAGR 0 %, final 10.000 €')
  ok(cA.refs.QQQ.twr === sA.alternativas.find(x => x.id === 'QQQ').twr && cA.refs.SPY.final === sA.alternativas.find(x => x.id === 'SPY').final, 'el Buy&Hold de cada tarjeta = la fila de «Sin estrategia» de su pestaña (mismo dinero y periodo)')
  // Con 300 €/mes, el final cambia pero el crecimiento de 100 € sigue siendo (1 + CAGR)^años: no depende de cuánto se aporta.
  const pB = planMano(fs, { dinero: { capitalInicial: 10000, aportaciones: { importe: 300, frecuencia: 'mensual', crecimientoAnual: 0 }, extraordinarias: [] } }), rB = conResp(pB, datosMano(fs)), cB = K.cifrasComparacion(rB, pB)
  ok(cB.valores.aportado > cA.valores.aportado && cerca(cB.crec[cB.crec.length - 1] / 100, Math.pow(1 + cB.valores.twr, anios), 1e-9), `con aportaciones: aporta más (${cB.valores.aportado} €) y el crecimiento de 100 € sigue siendo (1 + CAGR)^años`)
  ok(K.puntosFrente(0.1507, 0.183) === '−3,23' && K.puntosFrente(0.2, 0.15) === '+5,00' && K.puntosFrente(null, 0.1) === '—', 'los puntos frente a QQQ/SPY: 15,07 % − 18,30 % = −3,23; 20 % − 15 % = +5,00')

  // ── 2 · Qué se compara ──
  const fila = (id, nombre, plan) => ({ id, nombre, plan })
  let dif = K.diferencias([fila(1, 'A', pA), fila(2, 'B', pB)])
  ok(!dif.dinero && dif.periodo && dif.costes, 'A sin aportaciones y B con 300 €/mes: dinero distinto, mismo periodo y costes')
  const f = (k) => K.FILAS_COMPARAR.find(x => x.k === k)
  ok(['aportado', 'final', 'impuestos', 'costes'].every(k => !K.comparable(f(k), dif)) && ['twr', 'tir', 'caida', 't1', 't2'].every(k => K.comparable(f(k), dif)), 'dinero distinto: no se comparan aportado, final, impuestos ni comisiones; sí CAGR, TIR, caída y tramos')
  let av = K.avisosComparar(dif)
  ok(av.length === 1 && av[0].id === 'dinero' && av[0].detalle === '«A»: 10.000 €, sin aportaciones · «B»: 10.000 € + 300 €/mes', `el aviso dice qué mete cada uno (${av[0]?.detalle})`)
  const mej = K.mejores([cA.valores, cB.valores], dif)
  ok(!('final' in mej) && !('aportado' in mej) && mej.twr === Math.max(cA.valores.twr, cB.valores.twr), 'la ★ no se da en «Tienes al final» (no se compara) y sí en el CAGR')
  const fs2 = [...Array.from({ length: 11 }, (_, i) => dia('2021-01-01', i)), '2022-12-31'], pC = planMano(fs2)
  dif = K.diferencias([fila(1, 'A', pA), fila(3, 'C', pC)])
  ok(dif.dinero && !dif.periodo && ['twr', 'tir', 'caida', 'final'].every(k => !K.comparable(f(k), dif)) && ['t1', 't2'].every(k => K.comparable(f(k), dif)), 'periodo distinto: tampoco CAGR, TIR ni caída; los tramos sí')
  av = K.avisosComparar(dif)
  ok(av.length === 1 && av[0].id === 'periodo' && av[0].detalle === '«A»: 02/03/2020–02/03/2030 · «C»: 2021–2022', `el aviso del periodo (${av[0]?.detalle})`)
  const pD = planMano(fs, { costes: { comisionPct: 0.1, comisionMinEur: 0, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } } })
  dif = K.diferencias([fila(1, 'A', pA), fila(4, 'D', pD)])
  ok(dif.dinero && dif.periodo && !dif.costes && K.avisosComparar(dif).map(x => x.id).join() === 'costes' && K.FILAS_COMPARAR.every(x => K.comparable(x, dif)), 'solo la comisión distinta: un aviso, y todo se compara')
  { const fI = K.FILAS_COMPARAR.find(x => x.k === 'impuestos'), fT = K.FILAS_COMPARAR.find(x => x.k === 'twr'), fF = K.FILAS_COMPARAR.find(x => x.k === 'final')
    ok(K.avisoCelda(fI, dif)?.startsWith('⚠ No tienen los mismos impuestos o comisiones') && K.avisoCelda(fT, dif) === null && K.avisoCelda(fF, dif) === null, '§137: solo la comisión distinta: ⚠ con su aviso en impuestos y comisiones; nada en CAGR ni final') }
  { const t = K.textoRef({ id: 'QQQ', nombre: 'Buy&Hold QQQ' }, planMano(['2016-01-01', '2025-12-31']), { final: 64625.4, twr: 0.17454 }, 0.20537)
    // A mano: 20,537 − 17,454 = 3,083 → «+3,08».
    ok(t.includes('20,537 % − 17,454 % = +3,08') && t.includes('64.625 €') && t.includes('10.000 €, sin aportaciones') && t.includes('2016–2025') && !t.includes('cada aportación'), '§137: textoRef: dinero, periodo, final y la resta de puntos que cuadra a mano (20,537 − 17,454 = +3,08)') }
  ok(K.textoDinero(pB) === '10.000 € + 300 €/mes' && K.textoDinero(pA) === '10.000 €, sin aportaciones' && K.textoPeriodo({ periodo: { desde: '2016-01-01', hasta: '2025-12-31' } }) === '2016–2025', 'textos: «10.000 € + 300 €/mes», «10.000 €, sin aportaciones», «2016–2025»')
  ok(K.textoBloque(pA) === 'EMA2 · una acción, TEST · ocioso OCI', `el bloque de la tarjeta (${K.textoBloque(pA)})`)
  ok(K.modoGrafico(null, { dinero: false, periodo: true }) === 'crec' && K.modoGrafico(null, { dinero: true, periodo: true }) === 'eur' && K.modoGrafico('eur', { dinero: false, periodo: true }) === 'eur', 'el gráfico: «Crecimiento de 100 €» por defecto si el dinero o el periodo no coinciden; si no, «Tu dinero en €»')
  const calc = [{ id: 1, nombre: 'A', color: 'a', c: cA }, { id: 2, nombre: 'B', color: 'b', c: cB }], refs = [{ id: 'QQQ', nombre: 'Buy&Hold QQQ', color: 'q' }]
  let g = K.lineasGrafico(calc, { modo: 'eur', dif: { dinero: false, periodo: true }, refs })
  ok(g.lineas.length === 2 && g.refsFuera, 'en € con dinero distinto: sin QQQ/SPY (cada plan tendría los suyos)')
  g = K.lineasGrafico(calc, { modo: 'crec', dif: { dinero: false, periodo: true }, refs })
  ok(g.lineas.length === 3 && g.lineas[2].ref && !g.refsFuera, 'en «Crecimiento de 100 €»: con QQQ')
  const t = K.tablaAnios(calc, refs)
  ok(t.cols.length === 3 && t.filas.length === cA.anios.length && t.filas[0].valores[0] === cA.anios[0].r, 'Año a año: una columna por plan y por referencia, una fila por año')
  ok(JSON.stringify(K.elegidosIniciales([{ id: 1 }, { id: 2 }, { id: 3 }], [3, 9], [1])) === '[3]' && JSON.stringify(K.elegidosIniciales([{ id: 1 }, { id: 2 }, { id: 3 }], [9], [2, 1])) === '[2,1]' && JSON.stringify(K.elegidosIniciales(Array.from({ length: 6 }, (_, i) => ({ id: i + 1 })), null, [])) === '[1,2,3,4]', 'los elegidos al entrar: los recordados que existen; si no, los abiertos; si no, los 4 primeros')
  ok(JSON.stringify(K.alterna([1, 2], 2)) === '[1]' && JSON.stringify(K.alterna([1], 1)) === '[1]' && JSON.stringify(K.alterna([1, 2, 3, 4], 5)) === '[1,2,3,4]' && JSON.stringify(K.alterna([1], 3)) === '[1,3]', 'fichas: quitar (nunca el último), poner (como mucho 4)')

  // ── 3 · El VL de QQQ y SPY en la respuesta no cambia ninguna cifra de la pestaña ──
  const sinVl = Pa.cifrasPlan(conResp(pA, dA, true), pA), conVl = Pa.cifrasPlan(rA, pA), sinVlB = Pa.cifrasPlan(conResp(pB, datosMano(fs), true), pB), conVlB = Pa.cifrasPlan(rB, pB)
  // §315: el VL de QQQ y SPY solo añade sus caídas (curva.caidas.qqq/spy, para dibujar); lo demás, idéntico
  // §346: y su rentabilidad de cada año (columnas Buy&Hold de «Año a año»)
  const sinCaidasRef = (c) => JSON.stringify({ ...c, curva: { ...c.curva, caidas: { ...c.curva.caidas, qqq: null, spy: null } }, anios: c.anios.map(x => ({ ...x, bh: { ...x.bh, qqq: null, spy: null } })) })
  ok(sinCaidasRef(sinVl) === sinCaidasRef(conVl) && sinCaidasRef(sinVlB) === sinCaidasRef(conVlB) && !sinVl.curva.caidas.spy && conVl.curva.caidas.spy?.length === conVl.curva.fechas.length, 'cifrasPlan: idéntico con y sin el VL de QQQ y SPY, salvo sus caídas para el gráfico y su año a año (regla de oro: ninguna cifra cambia)')

  // ── 4 · Montada dentro del paso 3 ──
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client')), h = React.createElement
  const BPlan = require(R + '/components/BuilderPlan.js').default
  const filas = [{ id: 1, nombre: 'Plan A', huella: 'h', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-02T10:00:00Z', plan: pA },
    { id: 2, nombre: 'Plan B', huella: 'h', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-03T10:00:00Z', plan: pB },
    { id: 3, nombre: 'Plan C', huella: 'h', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-04T10:00:00Z', plan: pC }]
  // §335: la pantalla pide cada plan abierto como CARTERA (formato 2): se reconoce por su dinero y su periodo (A, B y C son distintos en eso).
  const kp = (p) => JSON.stringify([p.dinero, p.periodo])
  const resp = new Map([[kp(pA), rA], [kp(pB), rB], [kp(pC), conResp(pC, datosMano(fs2))]])
  const pedidos = []
  const calcula = async (p) => { pedidos.push(JSON.stringify(p)); await D.espera(5); const r = resp.get(kp(p)); if (!r) throw new Error('plan desconocido'); return r }
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => [], text: async () => '[]' })
  const monta = (o = {}) => D.monta(h(BPlan, { estrategias: [ESTR], deps: { ctx: null, calcula }, tema: o.tema || 'oscuro', inicial: { planes: filas, orden: ['g1', 'g2'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400, comparando: true, compararElegidos: [1, 2], ...o.inicial } }), RDC)
  const listo = async (ms) => { await D.espera(ms); await D.hasta(() => !m.raiz.textContent.includes('Calculando')) }   // §335
  let m = monta(); await listo(80)
  const q = (k, val) => m.raiz.conAtributo(k, val)
  ok(q('data-comparar').length === 1 && q('data-columna', 'izquierda').length === 0, 'al comparar, se ve la comparación en lugar del plan')
  ok(q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '1,2', 'una tarjeta por plan elegido (A y B)')
  ok(q('data-valor', 'final').every(n => n.getAttribute('data-comparable') === 'no' && n.textContent.startsWith('⚠')) && q('data-valor', 'twr').every(n => n.getAttribute('data-comparable') === 'si'), '«Tienes al final» con ⚠ (dinero distinto); el CAGR se compara')
  // §137: sin franja amarilla; el aviso, en el tooltip del ⚠ de cada cifra que toca.
  ok(q('data-avisos-comparar').length === 0 && q('data-valor', 'final').every(n => (n.getAttribute('title') || '').startsWith('⚠ No meten el mismo dinero («Plan A»')) && q('data-valor', 'twr').every(n => !n.getAttribute('title')) && q('data-valor', 't1').every(n => !n.getAttribute('title')), '§137: sin franja arriba; «No meten el mismo dinero», en el tooltip del ⚠ del final (el CAGR y los tramos, sin ⚠)')
  ok(q('data-mejor', 'si').every(n => ['twr', 'tir', 'caida', 't1', 't2'].includes(n.getAttribute('data-valor'))) && q('data-mejor', 'si').length >= 1, 'la ★, solo en filas que se comparan')
  ok(q('data-ref-fila', 'QQQ').length === 2 && q('data-ref-fila', 'SPY').length === 2 && q('data-puntos', 'QQQ')[0].textContent.startsWith('('), 'QQQ y SPY en cada tarjeta, con los puntos que les saca')
  { const fq = q('data-ref-fila', 'QQQ')[0], t = fq.getAttribute('title') || ''
    ok(fq.textContent.startsWith('CAGR Buy&Hold QQQ') && t.includes('MISMO dinero') && t.includes('Su CAGR') && t.includes(q('data-puntos', 'QQQ')[0].textContent.slice(1, -1)), '§137: «CAGR Buy&Hold QQQ», con sus cuentas en el tooltip (y los mismos puntos que se ven)') }
  ok(q('data-prueba-plan', 'sinPrueba').length === 2 && q('data-prueba-plan', 'sinPrueba')[0].textContent === 'Estrategia: sin prueba del paso 2', 'la línea de la prueba del paso 2 de cada plan')
  ok(q('data-modo', 'crec')[0]?.getAttribute('aria-pressed') === 'true' && q('data-linea').length === 4, 'el gráfico: «Crecimiento de 100 €» (dinero distinto), 2 planes + QQQ + SPY')
  ok(q('data-anio').length > 0 && q('data-tabla', 'anios-comparar').length === 1, '«Año a año»')
  // §135: al comparar, sin la cabecera de pasos ni las pestañas de planes; «Ocultar ▲» pliega las tarjetas a una línea y agranda el gráfico.
  ok(q('data-ruta').length === 0 && q('data-planes').length === 0, '§135: al comparar, sin la cabecera de pasos ni las pestañas de planes')
  const altoGraf = () => Number(q('data-grafico', 'comparar')[0]?.getAttribute('height'))
  const finTarjetas = q('data-valor', 'final').map(n => n.textContent).join('|'), cagrTarjetas = q('data-valor', 'twr').map(n => n.textContent).join('|')
  ok(altoGraf() === 330 && q('data-resumen-planes').length === 0, '§135: de entrada, tarjetas abiertas y gráfico de 330 px')
  D.pulsa(q('data-boton', 'plegar')[0]); await D.espera(10)
  ok(q('data-tarjeta-plan').length === 0 && q('data-linea-plan').map(n => n.getAttribute('data-linea-plan')).join() === '1,2' && altoGraf() === 470, '§135: «Ocultar ▲»: una línea por plan y el gráfico de 470 px')
  ok(q('data-valor', 'final').map(n => n.textContent).join('|') === finTarjetas && q('data-valor', 'twr').map(n => n.textContent).join('|') === cagrTarjetas, '§135: plegado, las mismas cifras (con su ⚠ y su ★) que en las tarjetas')
  ok(q('data-puntos', 'QQQ').length === 2 && q('data-puntos', 'SPY').length === 2 && q('data-abrir-plan').length === 2 && q('data-boton', 'plegar')[0].textContent.startsWith('Mostrar'), '§135: plegado, puntos frente a QQQ y SPY, «Abrir» y «Mostrar todas las cifras ▼»')
  D.pulsa(q('data-boton', 'plegar')[0]); await D.espera(10)
  ok(q('data-tarjeta-plan').length === 2 && q('data-resumen-planes').length === 0 && altoGraf() === 330, '§135: «Mostrar todas las cifras ▼» vuelve a las tarjetas')
  D.pulsa(q('data-elige-ref', 'SPY')[0]); await D.espera(10)
  ok(q('data-ref-fila', 'SPY').length === 0 && q('data-linea').length === 3, 'quitar SPY: fuera de las tarjetas y del gráfico')
  D.pulsa(q('data-modo', 'eur')[0]); await D.espera(10)
  ok(q('data-linea').length === 2 && q('data-nota-grafico')[0].textContent.startsWith('⚠'), '«Tu dinero en €» con dinero distinto: sin QQQ y con el aviso')
  D.pulsa(q('data-elige-plan', '3')[0]); await listo(80)
  ok(q('data-tarjeta-plan').length === 3 && (q('data-valor', 'twr')[0].getAttribute('title') || '').startsWith('⚠ No tienen el mismo periodo') && q('data-valor', 'twr').every(n => n.getAttribute('data-comparable') === 'no'), 'añadir C (otro periodo): 3 tarjetas, aviso del periodo y el CAGR ya no se compara')
  const nPedidos = pedidos.length
  D.pulsa(q('data-elige-plan', '3')[0]); await D.espera(20); D.pulsa(q('data-elige-plan', '3')[0]); await D.espera(40)
  ok(pedidos.length === nPedidos, `quitar y volver a poner C no repite el cálculo (${pedidos.length} pedidos)`)
  D.pulsa(q('data-elige-plan', '1')[0]); D.pulsa(q('data-elige-plan', '2')[0]); await D.espera(10)
  ok(q('data-tarjeta-plan').length === 1, 'nunca se queda sin ninguno: quitar A y B deja C')
  D.pulsa(q('data-boton', 'volver-plan')[0]); await D.espera(30)
  ok(q('data-comparar').length === 0 && q('data-columna', 'izquierda').length === 1, '«← Volver al plan»: vuelve el plan abierto')
  ok(q('data-ruta').length > 0 && q('data-planes').length === 1, '§135: al volver, la cabecera de pasos y las pestañas de planes vuelven')
  const b = q('data-boton', 'comparar')[0]
  ok(b && !b.hasAttribute('disabled'), 'el botón «Comparar planes», activo (3 planes guardados)')
  D.pulsa(b); await listo(40)
  ok(q('data-comparar').length === 1 && q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '3', 'y vuelve a la comparación con lo elegido')
  D.pulsa(q('data-abrir-plan', '3')[0]); await D.espera(60)
  // §335: el plan abierto (A, hecho a mano) se abre como cartera y comparado con lo guardado también abierto como cartera: NO cuenta como
  // cambiado, así que «Abrir» abre sin preguntar (antes preguntaba).
  ok(!m.raiz.textContent.includes('Tienes cambios sin guardar'), '§335: «Abrir» sin cambios en la pestaña abierta: no pregunta')
  ok(q('data-comparar').length === 0 && q('data-pestana', 'g3').length === 1 && q('data-pestana', 'g3')[0].getAttribute('aria-selected') === 'true', '«Abrir»: el plan en su pestaña')
  m.quita(); await D.espera(5)
  m = monta({ tema: 'claro' }); await listo(60)
  const raiz = q('data-comparar')[0]
  ok(raiz.getAttribute('data-tema') === 'claro' && String(raiz.getAttribute('style') || '').includes('--sc-fondo') || raiz.getAttribute('data-tema') === 'claro', 'el tono claro llega a la comparación (data-tema="claro")')
  m.quita(); await D.espera(5)

  // ── 5 · §169: ids como texto y COPIAS SIN GUARDAR (el plan de ahora con otra estrategia) ──
  ok(K.mismoId(4, '4') && !K.mismoId(4, 'v-4') && !K.mismoId(null, 'null'), '§169: los ids se comparan como texto (4 = «4»; 4 ≠ «v-4»)')
  ok(JSON.stringify(K.elegidosIniciales([{ id: 1 }, { id: 'v-y' }], ['1', 'v-y'], [])) === '[1,"v-y"]' && JSON.stringify(K.elegidosIniciales([{ id: 1 }, { id: 2 }], ['v-y'], [2])) === '[2]', '§169: elegidos con números y copias; cada id tal como es (1 sigue siendo número); una copia que ya no existe se salta')
  ok(JSON.stringify(K.alterna([1, 'v-y'], 'v-y')) === '[1]' && JSON.stringify(K.alterna([1], 'v-y')) === '[1,"v-y"]' && JSON.stringify(K.alterna(['1'], 1)) === '["1"]' && JSON.stringify(K.paraRecordar([1, 'v-y', 6])) === '[1,6]', '§169: fichas con copias; lo recordado en el navegador, sin las copias')
  const ESTR2 = { id: 'y', name: 'EMA3', definition: EMA, params: { ema: 3 } }, aA = Pa.ajustesDe(pA)
  { const c = K.copiaConEstrategia(aA, ESTR2, 'Plan A'), base = Pa.planDe(aA, ESTR), sin = (p) => JSON.stringify({ ...p, piezas: p.piezas.map(x => ({ ...x, estrategia: null })) })
    ok(c.id === 'v-y' && c.nombre === 'Plan A · con EMA3' && c.copia === true && c.plan.piezas[0].estrategia.id === 'y', '§169: la copia: id «v-y», nombre «Plan A · con EMA3», con la estrategia EMA3')
    ok(sin(c.plan) === sin(base), '§169: la copia solo cambia la estrategia (dinero, periodo, valor, ocioso, impuestos y comisión, iguales)')
    ok(K.copiasDe(aA, ['y', 'zz'], [ESTR, ESTR2], 'Plan A').map(x => x.id).join() === 'v-y', '§169: una estrategia que ya no existe no da copia') }
  // Montada: el plan A abierto, comparado con dos copias suyas: con su MISMA estrategia (EMA2) y con EMA3. A mano: la copia con EMA2
  // es el plan A tal cual → 10.694,29 € (compra a 105, vende a 114, 19 % de impuestos sobre 857,14 €).
  const calcula2 = async (p) => { pedidos.push(JSON.stringify(p)); await D.espera(5); return conResp(p, datosMano(fs)) }   // §335: cada uno, con su estrategia
  m = D.monta(h(BPlan, { estrategias: [ESTR, ESTR2], deps: { ctx: null, calcula: calcula2 }, tema: 'oscuro', inicial: { planes: filas, orden: ['g1', 'g2'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400, comparando: true, compararElegidos: [1, 'v-x', 'v-y'], compararCopias: ['x', 'y'] } }), RDC)
  await listo(120)
  ok(q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '1,v-x,v-y', '§169: tarjetas del plan A guardado y de sus dos copias')
  ok(q('data-elige-plan').map(n => n.getAttribute('data-elige-plan')).join() === '1,2,3,v-x,v-y' && q('data-elige-plan', 'v-y')[0].textContent.includes('Plan A · con EMA3'), '§169: las copias, detrás de los planes guardados en las fichas, con su nombre')
  ok(q('data-copia-sin-guardar').length === 2 && q('data-abrir-plan').map(n => n.getAttribute('data-abrir-plan')).join() === '1' && q('data-duplicar-plan').length === 1, '§169: en las copias, «sin guardar» en lugar de «Abrir» y «⧉»')
  { const fin = (id) => q('data-tarjeta-plan', id)[0]?.conAtributo('data-valor', 'final')[0]?.textContent || ''
    const esperado = Pa.cifrasPlan(conResp(Pa.planDe(aA, ESTR), datosMano(fs)), Pa.planDe(aA, ESTR)).seis.final
    ok(cerca(esperado, FIN_PLAN) && fin('v-x') === fin('1') && fin('v-x').includes('10.694'), `§169: la copia con su misma estrategia acaba como el plan A, 10.694,29 € (${fin('v-x')} / ${fin('1')})`)
    ok(fin('v-y').length > 0 && !fin('v-y').includes('Calculando') && q('data-estado-plan').length === 0, `§169: la copia con EMA3 se calcula (${fin('v-y')})`) }
  D.pulsa(q('data-elige-plan', 'v-y')[0]); await D.espera(10)
  ok(q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '1,v-x', '§169: quitar una copia de las fichas')
  D.pulsa(q('data-elige-plan', 'v-y')[0]); await D.espera(10)
  ok(q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '1,v-x,v-y', '§169: y volver a ponerla')
  m.quita(); await D.espera(5)

  // ── 6 · §170: el botón «Comparar con otras estrategias ▾» del plan ──
  ok(K.MAX_COPIAS === 3, '§170: hasta 3 copias (con la base, 4 planes)')
  ok(JSON.stringify(K.eleccionCopias({ idGuardado: 7, hayCambios: false, ids: ['y', 'z'] })) === JSON.stringify({ copias: ['y', 'z'], conAhora: false, elegidos: [7, 'v-y', 'v-z'], vista: 'tabla' }), '§170: plan guardado sin cambios: la base es el plan guardado (7) + una copia por estrategia')
  ok(JSON.stringify(K.eleccionCopias({ idGuardado: 7, hayCambios: true, ids: ['y'] })) === JSON.stringify({ copias: ['y'], conAhora: true, elegidos: ['v-ahora', 'v-y'], vista: 'tabla' }) && K.eleccionCopias({ idGuardado: null, ids: ['y', 'a', 'b', 'c'] }).elegidos.join() === 'v-ahora,v-y,v-a,v-b', '§170: con cambios sin guardar o plan nuevo, la base es «tal como está»; como mucho 3 copias')
  ok(K.copiaDeAhora(pA, 'Plan A').nombre === 'Plan A · tal como está' && K.copiaDeAhora(pA, 'Plan A').plan === pA && K.copiaDeAhora(null, 'x') === null, '§170: «Plan A · tal como está» lleva el plan de la pantalla tal cual')
  { const otra = (id, ema) => ({ id, name: `EMA${ema}`, definition: EMA, params: { ema } })
    const ESTRS = [ESTR, ESTR2, otra('w', 4), otra('u', 5), otra('t', 6)]
    m = D.monta(h(BPlan, { estrategias: ESTRS, deps: { ctx: null, calcula: calcula2 }, tema: 'oscuro', inicial: { planes: filas, orden: ['g1', 'g2'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400 } }), RDC)
    await D.espera(80)
    const bE = q('data-boton', 'comparar-estrategias')[0]
    ok(bE && !bE.hasAttribute('disabled') && bE.textContent === 'Comparar con otras estrategias ▾' && q('data-menu', 'comparar-estrategias').length === 0, '§170: el botón, junto a «Comparar planes», con el menú cerrado')
    D.pulsa(bE); await D.espera(10)
    const opciones = () => q('data-estrategia-comparar').map(n => n.getAttribute('data-estrategia-comparar')).join()
    ok(q('data-menu', 'comparar-estrategias').length === 1 && opciones() === 'y,w,u,t', `§170: el menú, con tus estrategias de tarjetas MENOS la del plan, por nombre (${opciones()})`)
    ok(q('data-boton', 'comparar-marcadas')[0].hasAttribute('disabled') && q('data-boton', 'comparar-marcadas')[0].textContent === 'Comparar (0)', '§170: sin marcar ninguna, «Comparar (0)» apagado')
    // §175: cada fila es un botón con role=checkbox y la casilla dibujada delante del nombre.
    const casilla = (id) => q('data-estrategia-comparar', id)[0]
    const marca = async (id) => { D.pulsa(casilla(id)); await D.espera(10) }
    ok(casilla('y').getAttribute('role') === 'checkbox' && casilla('y').getAttribute('aria-checked') === 'false' && casilla('y').childNodes[0]?.getAttribute?.('aria-hidden') === 'true' && casilla('y').textContent === 'EMA3', '§175: la fila: casilla dibujada a la izquierda y el nombre detrás')
    ok(q('data-cuantas-marcadas')[0]?.textContent === '0 seleccionadas' && q('data-buscar', 'estrategias').length === 1, '§175: «0 seleccionadas» y buscador siempre')
    await marca('y'); await marca('w'); await marca('u')
    ok(q('data-boton', 'comparar-marcadas')[0].textContent === 'Comparar (3)' && casilla('t').hasAttribute('disabled'), '§170: con 3 marcadas, la cuarta no se puede marcar')
    await marca('u'); await marca('w')
    ok(q('data-boton', 'comparar-marcadas')[0].textContent === 'Comparar (1)' && !casilla('t').hasAttribute('disabled'), '§170: desmarcar libera sitio')
    ok(q('data-cuantas-marcadas')[0]?.textContent === '1 seleccionada' && opciones() === 'y,w,u,t' && casilla('y').getAttribute('aria-checked') === 'true', '§175: «1 seleccionada»; al marcar, las filas no saltan')
    await marca('t'); D.pulsa(q('data-boton', 'comparar-estrategias')[0]); await D.espera(10); D.pulsa(q('data-boton', 'comparar-estrategias')[0]); await D.espera(10)
    ok(opciones() === 'y,t,w,u', `§175: al volver a abrir, las marcadas arriba (${opciones()})`)
    D.escribe(q('data-buscar', 'estrategias')[0], 'xyz'); await D.espera(10)
    ok(opciones() === '' && q('data-lista-estrategias')[0].textContent.includes('Ninguna estrategia con «xyz»'), '§175: sin ninguna que coincida, lo dice')
    D.escribe(q('data-buscar', 'estrategias')[0], 'éma5'); await D.espera(10)
    ok(opciones() === 'u', `§175: el buscador no distingue mayúsculas ni acentos (${opciones()})`)
    D.escribe(q('data-buscar', 'estrategias')[0], ''); await D.espera(10); await marca('t')
    D.pulsa(q('data-boton', 'comparar-marcadas')[0]); await listo(120)
    // §172: se entra en la vista «Tabla»; aquí se miran las tarjetas.
    ok(q('data-vista', 'tabla')[0]?.getAttribute('aria-pressed') === 'true' && q('data-fila-tabla').map(n => n.getAttribute('data-fila-tabla')).join() === '1,v-y,bh', `§172: desde el plan, se entra en la vista «Tabla» (filas ${q('data-fila-tabla').map(n => n.getAttribute('data-fila-tabla')).join()})`)
    D.pulsa(q('data-vista', 'tarjetas')[0]); await D.espera(20)
    // §335: el plan A abierto, como cartera, ya no cuenta como cambiado → la base es el plan A guardado (1).
    ok(q('data-comparar').length === 1 && q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '1,v-y', `§170: «Comparar (1)»: a comparar, la base (el plan guardado, sin cambios) + la copia con EMA3 (${q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join()})`)
    const fin = (id) => q('data-tarjeta-plan', id)[0]?.conAtributo('data-valor', 'final')[0]?.textContent || ''
    ok(fin('1').includes('10.694'), `§170: el plan A acaba en 10.694,29 € (${fin('1')})`)
    ok(q('data-copia-sin-guardar').length === 1, '§170: la copia, «sin guardar»')
    D.pulsa(q('data-boton', 'volver-plan')[0]); await D.espera(30)
    ok(q('data-comparar').length === 0 && q('data-columna', 'izquierda').length === 1, '§170: «← Volver al plan»')
    D.pulsa(q('data-boton', 'comparar')[0]); await listo(60)
    ok(q('data-elige-plan').map(n => n.getAttribute('data-elige-plan')).join() === '1,2,3' && q('data-copia-sin-guardar').length === 0, '§170: al volver a «Comparar planes», las copias ya no están (solo los guardados)')
    ok(!(localStorage.getItem(K.CLAVE_COMPARAR) || '').includes('v-'), '§170: en el navegador no se recuerda ninguna copia')
    m.quita(); await D.espera(5) }

  // ── 7 · §171: los costes se comparan por lo que significan ──
  { const c1 = { comisionPct: 0, comisionMinEur: 0.37, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, c2 = { comisionMinEur: 0.37, comisionPct: 0, horquillaPct: { QQQ: 0 } }
    ok(K.diferencias([fila(1, 'A', planMano(fs, { costes: c1 })), fila(2, 'B', planMano(fs, { costes: c2 }))]).costes, '§171: 0,37 € fijos guardados de dos formas (con y sin horquillas a 0): mismos costes, sin ⚠')
    ok(!K.diferencias([fila(1, 'A', planMano(fs, { costes: c1 })), fila(2, 'B', planMano(fs, { costes: { ...c1, comisionMinEur: 0.185 } }))]).costes && !K.diferencias([fila(1, 'A', planMano(fs, { costes: null })), fila(2, 'B', planMano(fs, { costes: c1 }))]).costes, '§171: 0,37 € frente a 0,185 €, o sin comisión frente a 0,37 €: costes distintos, con ⚠')
    ok(K.diferencias([fila(1, 'A', planMano(fs, { costes: null })), fila(2, 'B', planMano(fs, { costes: { comisionPct: 0, comisionMinEur: 0, horquillaPct: {} } }))]).costes && !K.diferencias([fila(1, 'A', pA), fila(2, 'B', planMano(fs, { impuestos: { regimen: 'ninguno', reglaDosMeses: true } }))]).costes, '§171: sin costes guardado como null o a ceros: iguales; impuestos distintos: con ⚠') }

  // ── 8 · §172: la vista «Tabla» ──
  // A mano (plan A, datosMano): 10.000 € compran a 105 y venden a 114: final 10.694,29 € → ganancia +694,29 €; 1 operación, ganadora (100 %);
  // sin pérdidas, Profit Factor «—». Buy&Hold de TEST con las mismas reglas: compra a 100 el primer día y vende a 114 (14 % − impuestos).
  { const ft = K.filaTabla(rA, pA)
    ok(ft && cerca(ft.cifras.ganancia, FIN_PLAN - 10000, 1e-9) && ft.cifras.operaciones === 1 && ft.cifras.ganadoras === 1 && ft.cifras.pf === null, `§172: la fila del plan A: ganancia +694,29 €, 1 operación, 100 % ganadoras, PF «—» (ganancia ${ft?.cifras.ganancia})`)
    ok(ft.cifras.cagr === cA.valores.twr && ft.cifras.caidaPct === cA.valores.caida, '§172: el CAGR y la peor caída de la tabla = los de la tarjeta del mismo plan')
    ok(ft.unValor && ft.valores.length === 1 && ft.valores[0].simbolo === 'TEST' && cerca(ft.valores[0].ganancia + ft.aportado, 10000 * 114 / 105, 1e-9), '§172: su valor, TEST, aportó lo ganado antes de impuestos: 10.000 × 114 / 105 − 10.000 = 857,14 €')
    const bh = K.bhTabla([{ plan: pA, respuesta: rA, aportado: ft.aportado }]), bhRef = rA.evaluacion.referencias.find(x => x.id === 'ACTIVO').medidas
    ok(bh && bh.nombre === 'Buy&Hold TEST' && cerca(bh.ganancia, bhRef.valorNeto - 10000, 1e-12) && bh.enValores === 1 && bh.tiempo === 1, `§172: «Buy&Hold TEST» con las reglas del plan (ganancia ${bh && bh.ganancia.toFixed(2)} €)`)
    ok(K.bhTabla([{ plan: pA, respuesta: rA, aportado: 10000 }, { plan: pB, respuesta: rB, aportado: 10000 }]) === null, '§172: con dinero distinto en los planes, sin fila Buy&Hold (cada uno tendría el suyo)')
    ok(JSON.stringify(K.mejoresTabla([{ cagr: 0.1, ganancia: 5 }, { cagr: 0.2, ganancia: 9 }], { dinero: false, periodo: true })) === JSON.stringify({ cagr: 0.2 }), '§172: la ★ solo en lo que se compara (dinero distinto: sin ★ en la ganancia)') }
  m = D.monta(h(BPlan, { estrategias: [ESTR, ESTR2], deps: { ctx: null, calcula: calcula2 }, tema: 'oscuro', inicial: { planes: filas, orden: ['g1', 'g2'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400, comparando: true, compararElegidos: [1, 2], compararVista: 'tabla' } }), RDC)
  await listo(120)
  ok(q('data-fila-tabla').map(n => n.getAttribute('data-fila-tabla')).join() === '1,2' && q('data-tarjeta-plan').length === 0, '§172: «Tabla»: una fila por plan; sin fila Buy&Hold (A y B no meten el mismo dinero)')
  ok(q('data-columna-tabla').map(n => n.textContent).join('|') === 'Operaciones|CAGR|Ganancia|Ganadoras|Profit Factor|Peor caída|Peor caída €|Dinero en valores|Tiempo invertido', '§172: las columnas del boceto')
  { const celdaDe = (id, k) => q('data-fila-tabla', String(id))[0]?.conAtributo('data-celda-tabla', k)[0]
    ok(celdaDe(1, 'ganancia')?.textContent.startsWith('⚠') && (celdaDe(1, 'ganancia')?.getAttribute('title') || '').startsWith('⚠ No meten el mismo dinero') && !celdaDe(1, 'cagr')?.textContent.startsWith('⚠'), '§172: dinero distinto: ⚠ en la ganancia (con su aviso), no en el CAGR')
    ok(celdaDe(1, 'ganancia')?.textContent.includes('694') && celdaDe(1, 'operaciones')?.textContent === '1', `§172: plan A en la tabla: +694 € y 1 operación (${celdaDe(1, 'ganancia')?.textContent})`) }
  ok(q('data-abre-valores').length === 0 && q('data-boton', 'expandir-todo').length === 0, '§172: con un valor por plan, sin ▸ ni «Expandir todo»')
  ok(Number(q('data-grafico', 'comparar')[0]?.getAttribute('height')) === 470, '§172: con la tabla, el gráfico de 470 px')
  D.pulsa(q('data-vista', 'tarjetas')[0]); await D.espera(20)
  ok(q('data-tarjeta-plan').length === 2 && q('data-fila-tabla').length === 0 && q('data-boton', 'plegar').length === 1, '§172: «Tarjetas»: vuelven las tarjetas y «Ocultar ▲»')
  m.quita(); await D.espera(5)

  // ── 9 · §173: «Guardar como plan» en una copia ──
  ok(K.nombreParaGuardar({ id: 'v-y', plan: K.copiaConEstrategia(Pa.ajustesDe(pA), ESTR2, 'Plan A').plan }, 'Plan A') === 'Plan A · EMA3' && K.nombreParaGuardar({ id: 'v-ahora', plan: pA }, 'Plan A') === 'Plan A (copia)', '§173: el nombre propuesto: «Plan A · EMA3»; el plan tal como está, «Plan A (copia)»')
  ok(JSON.stringify(K.trasGuardarCopia({ elegidos: [1, 'v-y', 'v-w'], copias: ['y', 'w'], conAhora: false }, 'v-y', 99)) === JSON.stringify({ elegidos: [1, 99, 'v-w'], copias: ['w'], conAhora: false })
    && JSON.stringify(K.trasGuardarCopia({ elegidos: ['v-ahora', 'v-y'], copias: ['y'], conAhora: true }, 'v-ahora', 98)) === JSON.stringify({ elegidos: [98, 'v-y'], copias: ['y'], conAhora: false }), '§173: tras guardar, el plan guardado ocupa el sitio de la copia y la copia se olvida')
  ok(K.AYUDA_TABLA.includes('ANTES de comisiones e impuestos'), '§173: el «?» de la tabla dice que la ganancia de cada valor es antes de comisiones e impuestos')
  { const posts = []
    const filaNueva = (b) => ({ id: 99, nombre: b.nombre, plan: b.plan, huella: b.huella, created_at: '2026-11-18T10:00:00Z', updated_at: '2026-11-18T10:00:00Z' })
    const fetchFalso = async (u, o = {}) => { const s = String(u), mt = o.method || 'GET'
      if (s.includes('planes_inversion') && mt === 'POST') { const b = JSON.parse(o.body); posts.push(b); return { ok: true, status: 201, json: async () => [filaNueva(b)], text: async () => JSON.stringify([filaNueva(b)]) } }
      if (s.includes('planes_inversion')) return { ok: true, status: 200, json: async () => filas, text: async () => JSON.stringify(filas) }
      return { ok: true, status: 200, json: async () => [], text: async () => '[]' } }
    const ctxF = { url: 'https://falso.invalid', headers: {}, fetch: fetchFalso }
    m = D.monta(h(BPlan, { estrategias: [ESTR, ESTR2], deps: { ctx: ctxF, calcula: calcula2 }, tema: 'oscuro', inicial: { planes: filas, orden: ['g1', 'g2'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400, comparando: true, compararElegidos: [1, 'v-y'], compararCopias: ['y'], compararVista: 'tarjetas' } }), RDC)
    await listo(150)
    ok(q('data-guardar-copia', 'v-y').length === 1 && q('data-guardar-copia', '1').length === 0, '§173: «Guardar como plan» solo en la copia')
    D.pulsa(q('data-guardar-copia', 'v-y')[0]); await D.espera(20)
    const caja = q('data-pregunta', 'nombre-plan')[0] || m.raiz
    const entrada = caja.conAtributo('aria-label', 'Nombre del plan')[0]
    ok(m.raiz.textContent.includes('Guardar «Plan A · con EMA3» como plan nuevo') && entrada?.value === 'Plan A · EMA3', `§173: pide el nombre, con «Plan A · EMA3» propuesto (${entrada?.value})`)
    D.pulsa(q('data-boton', 'confirmar-nombre')[0]); await listo(150)
    // §335: la copia = el plan A abierto como cartera, con EMA3 en su pieza de estrategia.
    const Cp = require(R + '/lib/builder/carteraPantalla.js'), aC = Cp.ajustesDeCartera(pA).a, p1c = aC.cartera.piezas.find(x => x.tipo === 'estrategia')
    const copiaPlan = Cp.planDeCartera({ ...aC, cartera: { ...aC.cartera, piezas: aC.cartera.piezas.map(x => x.id === p1c.id ? { ...x, estId: 'y', foto: null } : x) } }, null, (id) => [ESTR, ESTR2].find(e => e.id === id) || null)
    ok(posts.length === 1 && posts[0].nombre === 'Plan A · EMA3' && JSON.stringify({ ...posts[0].plan, nombre: undefined }) === JSON.stringify({ ...copiaPlan, nombre: undefined }), '§173: se guarda UN plan nuevo, con ese nombre y el plan de la copia tal cual')
    ok(q('data-comparar').length === 1 && q('data-tarjeta-plan').map(n => n.getAttribute('data-tarjeta-plan')).join() === '1,99' && q('data-copia-sin-guardar').length === 0, '§173: se sigue comparando; en el sitio de la copia, el plan guardado (99), sin «sin guardar»')
    ok(q('data-abrir-plan', '99').length === 1 && q('data-elige-plan', '99')[0]?.textContent.includes('Plan A · EMA3'), '§173: el plan guardado, con «Abrir» y en las fichas con su nombre')
    D.pulsa(q('data-boton', 'volver-plan')[0]); await D.espera(40)
    ok(q('data-pestana', 'g99').length === 1 && q('data-pestana', 'g1')[0]?.getAttribute('aria-selected') === 'true', '§173: tiene su pestaña y el plan abierto sigue siendo el A')
    m.quita(); await D.espera(5) }

  // ── 10 · §175: el selector de UNA estrategia del bloque ──
  { const otra = (id, ema, extra = {}) => ({ id, name: `EMA${ema}`, definition: EMA, params: { ema, ...extra } })
    const COD = { id: 'c1', name: 'Una de código', code: 'x', definition: null }
    const ESTRS = [ESTR, otra('w', 4), otra('s', 6, { intervalo: 'semanal' }), COD]
    m = D.monta(h(BPlan, { estrategias: ESTRS, deps: { ctx: null, calcula: calcula2 }, tema: 'oscuro', inicial: { planes: filas, orden: ['g1'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400 } }), RDC)
    await D.espera(80); D.pulsa(q('data-fila-pieza')[0]); await D.espera(20)   // §335: la pieza de la estrategia, abierta
    const bS = q('data-boton', 'elige-estrategia')[0]
    ok(bS && bS.getAttribute('aria-label') === 'Estrategia' && bS.textContent.startsWith('EMA2') && q('data-menu', 'elige-estrategia').length === 0, `§175: el bloque enseña la elegida en un botón (${bS?.textContent})`)
    D.pulsa(bS); await D.espera(10)
    const filasS = () => q('data-elige-estrategia').map(n => n.getAttribute('data-elige-estrategia')).join()
    ok(filasS() === 'x,w,s' && q('data-elige-estrategia', 'x')[0].getAttribute('role') === 'radio' && q('data-elige-estrategia', 'x')[0].getAttribute('aria-checked') === 'true', `§175: la elegida arriba, sin las de código (${filasS()})`)
    ok(!q('data-elige-estrategia', 's')[0].hasAttribute('disabled') && q('data-elige-estrategia', 's')[0].textContent.includes('semanal'), '§175: la semanal se puede elegir y lo dice')
    ok(q('data-menu', 'elige-estrategia')[0].conAtributo('data-codigo').length === 1, '§175: al final, en gris, cuántas de código hay')
    D.pulsa(q('data-elige-estrategia', 'w')[0]); await D.espera(40)
    ok(q('data-menu', 'elige-estrategia').length === 0 && q('data-boton', 'elige-estrategia')[0].textContent.startsWith('EMA4') && (q('data-nombre-pieza')[0]?.textContent || '').includes('EMA4'), `§175: al elegir otra, se cierra y la pieza pasa a EMA4 (${q('data-nombre-pieza')[0]?.textContent})`)
    m.quita(); await D.espera(5) }

  // ── 11 · §316: cambiar el nombre de un plan (✎ y doble clic en su pestaña) ──
  { const patches = []
    const fetchFalso = async (u, o = {}) => { const s = String(u), mt = o.method || 'GET'
      if (s.includes('planes_inversion') && mt === 'PATCH') { const b = JSON.parse(o.body), id = Number(/id=eq\.(\d+)/.exec(s)[1]); patches.push({ id, ...b }); const r = { ...filas.find(x => x.id === id), nombre: b.nombre, plan: b.plan, huella: b.huella }; return { ok: true, status: 200, json: async () => [r], text: async () => JSON.stringify([r]) } }
      return { ok: true, status: 200, json: async () => [], text: async () => '[]' } }
    const ctxF = { url: 'https://falso.invalid', headers: {}, fetch: fetchFalso }
    m = D.monta(h(BPlan, { estrategias: [ESTR, ESTR2], deps: { ctx: ctxF, calcula: calcula2 }, tema: 'oscuro', inicial: { planes: filas, orden: ['g1', 'g2'], pestana: 'g1', simbolos: ['TEST'], pruebas: [], anchoPestanas: 1400 } }), RDC)
    await listo(120)
    const nB = filas.find(x => x.id === 2)?.nombre, nA = filas.find(x => x.id === 1)?.nombre
    ok(q('data-renombrar', 'g1').length === 1 && q('data-renombrar', 'g2').length === 1, '§316: cada pestaña lleva su ✎')
    D.pulsa(q('data-renombrar', 'g2')[0]); await D.espera(20)
    const caja = q('data-pregunta', 'nombre-plan')[0] || m.raiz, entrada = caja.conAtributo('aria-label', 'Nombre del plan')[0]
    ok(m.raiz.textContent.includes(`Cambiar el nombre de «${nB}»`) && entrada?.value === nB, `§316: pide el nombre nuevo, con el de ahora («${entrada?.value}»)`)
    D.escribe(entrada, '  Plan   B renombrado '); await D.espera(10)
    D.pulsa(q('data-boton', 'confirmar-nombre')[0]); await D.espera(120)
    ok(patches.length === 1 && patches[0].id === 2 && patches[0].nombre === 'Plan B renombrado' && JSON.stringify({ ...patches[0].plan, nombre: undefined }) === JSON.stringify({ ...filas.find(x => x.id === 2).plan, nombre: undefined }), '§316: guarda en la base solo el nombre (limpio); el plan, tal cual')
    ok(q('data-pestana', 'g2')[0]?.textContent.includes('Plan B renombrado') && q('data-pregunta', 'nombre-plan').length === 0 && q('data-pestana', 'g1')[0]?.getAttribute('aria-selected') === 'true', '§316: la pestaña lleva el nombre nuevo, se cierra la ventana y el plan abierto sigue siendo el primero')
    D.propsDe(q('data-pestana', 'g1')[0]).onDoubleClick?.({}); await D.espera(20)
    ok(m.raiz.textContent.includes(`Cambiar el nombre de «${nA}»`), '§316: el doble clic en el nombre también lo pide')
    m.quita(); await D.espera(5) }

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
