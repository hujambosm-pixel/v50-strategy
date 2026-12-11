// scripts/comprobaciones/screener-aguanta.js — docs/screener.md §40: el filtro «Aguanta la corrección» del screener. Cuentas a mano
// con velas inventadas: el último máximo del SPY (picoMercado), el cierre del valor ese día (tecnicoDe con fechaRef), la cifra en puntos
// (aguantaDe, conTecnico), el filtro con su segunda casilla («si el SPY cae al menos X %»), la vista que la guarda y las fotos (no va).
//
// SPY: 260 velas a 100, salvo la 150 y la 200 a 120 (empate: manda la más reciente, la 200) y la última (259) a 110,4.
//   Caída del SPY: 110,4 ÷ 120 − 1 = −8 %.
// A: 50 el día 200, 49 hoy → −2 % → −2 − (−8) = +6 puntos (aguanta). B: 50 → 45 → −10 % → −2 puntos. C: sin vela el día 200 → sin dato.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, e = 1e-9) => a != null && Math.abs(a - b) <= e

;(async () => {
  await C0.prepara(); C0.registra(R)
  const T = require(R + '/lib/screener/tecnico.js'), F = require(R + '/lib/screener/filtros.js'), D = require(R + '/lib/screener/datos.js')
  const V = require(R + '/lib/screener/vista.js'), EF = require(R + '/lib/screener/enFecha.js'), O = require(R + '/lib/screener/opciones.js')
  const dia = (i) => new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10)
  const serie = (puntos, quitar = []) => Array.from({ length: 260 }, (_, i) => ({ date: dia(i), open: 100, high: 101, low: 99, close: puntos[i] ?? 100, volume: 1000 }))
    .filter((_, i) => !quitar.includes(i))

  // ── 1 · El último máximo del SPY ──
  const spyV = serie({ 150: 120, 200: 120, 259: 110.4 })
  const p = T.picoMercado(spyV)
  ok(p && p.fecha === dia(200) && p.cierre === 120, `máximo del SPY: el cierre más alto de las últimas 252 velas; con empate, el más reciente (${JSON.stringify(p)})`)
  ok(T.picoMercado(serie({ 5: 200, 259: 110 })).fecha !== dia(5), 'un máximo de hace más de 252 velas no cuenta')
  ok(T.picoMercado([]) === null, 'sin velas: null')
  const spy = T.tecnicoDe(spyV, { pico: true })
  ok(spy.pico && spy.pico.fecha === dia(200) && !('refFecha' in spy), 'el técnico del SPY lleva su máximo (pico)')

  // ── 2 · El cierre del valor ese día ──
  const sin = T.tecnicoDe(serie({ 200: 50, 259: 49 }))
  ok(!('refFecha' in sin) && !('cierreRef' in sin) && !('pico' in sin), 'sin opciones, las mismas claves de siempre')
  const tA = T.tecnicoDe(serie({ 200: 50, 259: 49 }), { fechaRef: p.fecha })
  const tB = T.tecnicoDe(serie({ 200: 50, 259: 45 }), { fechaRef: p.fecha })
  const tC = T.tecnicoDe(serie({ 259: 49 }, [200]), { fechaRef: p.fecha })
  ok(tA.refFecha === dia(200) && tA.cierreRef === 50, `A: cierre del día del máximo del SPY = 50 (${tA.cierreRef})`)
  ok(!('refFecha' in tC), 'C, sin vela ese día: no se guarda nada')

  // ── 3 · La cifra ──
  const a = T.aguantaDe(tA, spy)
  ok(cerca(a.caidaSpy, -8) && cerca(a.caidaValor, -2) && cerca(a.aguanta, 6), `A: SPY −8 %, valor −2 % → +6 puntos (${a.aguanta})`)
  ok(cerca(T.aguantaDe(tB, spy).aguanta, -2), 'B: −10 − (−8) = −2 puntos')
  ok(T.aguantaDe(tC, spy) === null, 'C: sin dato')
  ok(T.aguantaDe({ ...tA, fecha: dia(258) }, spy) === null, 'el valor con precios de otro día que el SPY: sin dato')
  ok(T.aguantaDe({ ...tA, refFecha: dia(150) }, spy) === null, 'medido desde otro máximo del SPY (el SPY ha marcado uno nuevo): sin dato')
  ok(T.aguantaDe(tA, { ...spy, pico: null }) === null, 'sin el máximo del SPY: sin dato')
  // §381: la caché del SPY ya tiene la vela del día siguiente (260, a 105) y el valor se midió hasta el 259: se usa el SPY hasta el 259.
  const spyV2 = [...spyV, { date: dia(260), open: 105, high: 106, low: 104, close: 105, volume: 1000 }]
  const spy2 = T.tecnicoDe(spyV2, { pico: true })
  ok(T.aguantaDe(tA, spy2) === null, 'sin la historia del SPY, un día de desfase deja sin dato (lo de antes)')
  spy2.hasta = T.tecnicoHasta(spyV2)
  ok(Object.keys(spy2.hasta).length === T.DIAS_HASTA && !spy2.hasta[dia(260)] && spy2.hasta[dia(259)].pico.fecha === dia(200), `tecnicoHasta: los ${T.DIAS_HASTA} días anteriores a la última vela, con su máximo`)
  const a2 = T.aguantaDe(tA, spy2)
  ok(a2 && cerca(a2.caidaSpy, -8) && cerca(a2.aguanta, 6), `con un día de desfase: el SPY hasta el día del valor (−8 %) → +6 puntos (${a2 && a2.aguanta})`)
  ok(T.aguantaDe({ ...tA, fecha: dia(100) }, spy2) === null, 'un valor de hace más de 30 días: sigue sin dato')

  // ── 4 · El filtro en una vista ──
  const f = F.FILTRO.aguanta
  ok(f && f.piso === 'T' && f.op === '≥' && f.valor === 0 && f.unidad === 'puntos' && f.extra?.clave === 'minCaida' && f.extra.defecto === 3 && F.RECOMENDADO.aguanta && O.FIJAS.aguanta,
    'filtro del piso Técnico, ≥ 0 puntos, segunda casilla «si el SPY cae al menos 3 %», con «Recomendado» y sus cifras')
  const emp = (s, t) => ({ simbolo: s, sector: 'Tecnología', en_sp500: true, m: {}, piezas: {}, tecnico: t })
  const lista = D.conTecnico([emp('A', tA), emp('B', tB), emp('C', tC)], { SPY: spy })
  ok(cerca(lista[0].t.aguanta, 6) && cerca(lista[1].t.aguanta, -2) && lista[2].t.aguanta === null, 'conTecnico pone la cifra en e.t.aguanta')
  const vista = V.vistaNueva({ on: ['aguanta'], sectoresFuera: [] })
  ok(vista.filtros.aguanta.minCaida === 3, 'una vista nueva lleva el 3 % de la segunda casilla')
  let r = F.evaluaVista(lista, vista)
  ok(r.f2.map(x => x.simbolo).join() === 'A' && r.cuantos.aguanta === 2, `≥ 0 con el SPY −8 %: pasa A; quita 2 (B por debajo, C sin dato) (${r.f2.map(x => x.simbolo).join()})`)
  r = F.evaluaVista(lista, { ...vista, filtros: { ...vista.filtros, aguanta: { ...vista.filtros.aguanta, minCaida: 10 } } })
  ok(r.f2.length === 0, 'con «si el SPY cae al menos 10 %» (cae solo un 8 %): no hay corrección, no pasa ninguno')
  r = F.evaluaVista(lista, { ...vista, filtros: { ...vista.filtros, aguanta: { ...vista.filtros.aguanta, minCaida: 8 } } })
  ok(r.f2.map(x => x.simbolo).join() === 'A', 'con 8 %: el SPY cae justo un 8 % → sí cuenta')
  const enMax = T.tecnicoDe(serie({ 259: 130 }), { pico: true })   // el SPY en su máximo hoy
  const tM = T.tecnicoDe(serie({ 259: 49 }), { fechaRef: enMax.pico.fecha })
  const lm = D.conTecnico([emp('M', tM)], { SPY: enMax })
  ok(cerca(lm[0].t.aguanta, 0) && F.evaluaVista(lm, vista).f2.length === 0, 'con el SPY en su máximo (cae 0 %): 0 puntos y no pasa con el 3 %')
  ok(F.evaluaVista(lm, { ...vista, filtros: { ...vista.filtros, aguanta: { ...vista.filtros.aguanta, minCaida: 0 } } }).f2.length === 1, 'con 0 %: pasa (0 ≥ 0)')
  ok(f.titulo(lista[0]).includes('el valor -2,0 %, el SPY -8,0 %') && f.titulo(lista[2]).includes('Actualizar precios'), `tooltip: «${f.titulo(lista[0])}»`)
  ok(f.formula(lista[0]).includes('= 6,0 puntos'), `fórmula: «${f.formula(lista[0])}»`)

  // §379: el desplegable con palabras (y la cifra a mano también).
  const tx = O.opcionesDe(f).map(o => o.texto).join(' | ')
  ok(tx === 'Mejor, o hasta 5 puntos peor | Mejor que el SPY | 3 puntos o más mejor que el SPY | 5 puntos o más mejor que el SPY | 10 puntos o más mejor que el SPY | Peor que el SPY', `desplegable con palabras: ${tx}`)
  ok(O.textoAguanta('≤', -5) === '5 puntos o más peor que el SPY' && O.textoAguanta('≤', 5) === 'Peor, o hasta 5 puntos mejor' && O.textoAguanta('≥', 1) === '1 punto o más mejor que el SPY' && O.textoAguanta('≥', 2.5) === '2,5 puntos o más mejor que el SPY', 'las demás cifras (≤ −5, ≤ 5, 1 punto, 2,5)')
  ok(O.textoCondicion(F.FILTRO.sector, '≥', 3) === '≥ 3 puntos', 'los demás filtros en puntos, como siempre')

  // ── 5 · La vista guardada ──
  const apagada = V.vistaNueva({ sectoresFuera: [] }), vieja = JSON.parse(JSON.stringify(apagada)); delete vieja.filtros.aguanta
  ok(V.normalizaVista(vieja).filtros.aguanta.minCaida === 3 && V.textoVista(vieja) === V.textoVista(apagada), 'una vista vieja (sin el filtro) toma el 3 % y no cuenta como cambio sin guardar')
  const con5 = { ...vista, filtros: { ...vista.filtros, aguanta: { ...vista.filtros.aguanta, on: true, minCaida: 5 } } }
  ok(V.normalizaVista(JSON.parse(JSON.stringify(con5))).filtros.aguanta.minCaida === 5, 'se guarda el 5 % que pongas')
  ok(V.normalizaVista({ ...con5, filtros: { aguanta: { on: true, minCaida: '' } } }).filtros.aguanta.minCaida === 3
    && V.normalizaVista({ ...con5, filtros: { aguanta: { on: true, minCaida: -2 } } }).filtros.aguanta.minCaida === 3, 'vacía o negativa: el 3 % de por defecto')
  ok(!('minCaida' in V.vistaNueva().filtros.roce), 'los demás filtros no llevan segunda casilla')

  // ── 6 · Las fotos (el pasado): no va (solo hoy) ──
  ok(!EF.CAMPOS_FOTO.includes('aguanta'), 'las fotos no guardan «Aguanta la corrección»')
  ok(EF.evaluaFoto({ campos: EF.CAMPOS_FOTO, datos: {} }, [], { ...vista, filtros: { ...vista.filtros, aguanta: { ...vista.filtros.aguanta, on: true } } }).noSeAplican.includes('aguanta'), 'en el Replay / plan con una vista: «no se aplica»')

  // ── 7 · La pantalla montada: la segunda casilla se ve, se cambia y vuelve al 3 % si se deja vacía ──
  {
    const DF = require('./domFalso'); DF.pon()
    const React = require('react'), { renderToString } = require('react-dom/server'), RDC = require('react-dom/client')
    const P = require(R + '/components/ScreenerPanel.js').default, { pestanaDe } = require(R + '/components/ScreenerPanel.js')
    const vOn = { ...vista, filtros: { ...vista.filtros, aguanta: { ...vista.filtros.aguanta, on: true } } }
    const emps = lista.map(e => ({ ...e, nombre: e.simbolo, sectorFuente: 'GICS', en_ndx: false, en_listas: false }))
    const ini = { empresas: emps, refs: { SPY: spy }, vistas: [pestanaDe({ id: 1, nombre: 'Prueba', vista: vOn })], piso: 'T' }
    const h = renderToString(React.createElement(P, { inicial: ini })).split('<!-- -->').join('')
    ok(h.includes('data-extra-filtro="aguanta"') && h.includes('… si el SPY cae al menos'), 'la segunda casilla se ve en la rejilla')
    const hO = renderToString(React.createElement(P, { inicial: { ...ini, panelOculto: true } })).split('<!-- -->').join('')
    ok(hO.includes('(si el SPY cae ≥ 3 %)'), 'con los filtros ocultos, la línea de encendidos dice «(si el SPY cae ≥ 3 %)»')
    const m = DF.monta(React.createElement(P, { inicial: ini }), RDC); await DF.espera(30)
    const uno = (k, v) => m.raiz.conAtributo(k, v)[0]
    DF.escribe(uno('data-extra-filtro', 'aguanta'), '10'); await DF.espera(10)
    ok(m.raiz.conAtributo('data-punto-cambios').length === 1 && uno('data-extra-filtro', 'aguanta').value === '10', 'poner 10: cambio sin guardar')
    ok(uno('data-embudo-n', 2)?.textContent === '0', `con 10 % (el SPY cae un 8 %) no pasa ninguno (${uno('data-embudo-n', 2)?.textContent})`)
    DF.escribe(uno('data-extra-filtro', 'aguanta'), ''); await DF.espera(10)
    DF.propsDe(uno('data-extra-filtro', 'aguanta')).onBlur?.(); await DF.espera(10)
    ok(uno('data-extra-filtro', 'aguanta').value === '3' && !m.raiz.conAtributo('data-punto-cambios').length, 'vacía y al salir de la casilla: vuelve al 3 % (sin cambios)')
    m.quita()
  }

  console.log(fallos ? `screener-aguanta: ${fallos} fallo(s)` : 'screener-aguanta: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
