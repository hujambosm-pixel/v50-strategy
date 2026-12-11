// scripts/comprobaciones/indicadores-ventana.js — la ventana «📈 Indicadores» del gráfico (lib/indicadoresVentana.js y
// components/VentanaIndicadores.js, docs/builder.md §212). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)

;(async () => {
  D.pon()
  const OV = {}
  window.addEventListener = (t, f) => { (OV[t] ||= []).push(f) }
  window.removeEventListener = (t, f) => { OV[t] = (OV[t] || []).filter(x => x !== f) }
  await C0.prepara(); C0.registra(R)
  const V = require(R + '/lib/indicadoresVentana.js'), I = require(R + '/lib/indicadores.js')

  // ── Lo puro ──
  ok(igual(V.listaIndicadores(), I.TIPOS_DISPONIBLES), `«Todos»: los ${I.TIPOS_DISPONIBLES.length} del catálogo (${I.TIPOS_DISPONIBLES.join(', ')})`)
  ok(igual(V.listaIndicadores('precio'), ['medias', 'bollinger', 'nivelesCaida', 'supertrend', 'patrones']), '«Sobre el precio»: medias, Bollinger, niveles de caída (§304), SuperTrend (§370) y Patrones (§384)')
  ok(igual(V.listaIndicadores('todos', 'caida'), ['nivelesCaida']) && igual(V.listaIndicadores('todos', 'drawdown'), ['nivelesCaida']), '«caída» o «drawdown» → niveles de caída desde el máximo')
  ok(igual(V.listaIndicadores('panel'), ['rsi', 'macd', 'volumen']), '«En panel aparte»: RSI, MACD y volumen')
  ok(igual(V.listaIndicadores('todos', 'EMA'), ['medias']) && igual(V.listaIndicadores('todos', 'movil'), ['medias']) && igual(V.listaIndicadores('todos', 'Móvil'), ['medias']), 'buscar «EMA», «movil» o «Móvil» (sin mayúsculas ni acentos): medias')
  ok(igual(V.listaIndicadores('todos', 'bandas'), ['bollinger']) && igual(V.listaIndicadores('todos', 'oscilador'), ['rsi', 'macd']), '«bandas» → Bollinger; «oscilador» → RSI y MACD')
  ok(igual(V.listaIndicadores('todos', 'media rsi'), []), 'todas las palabras tienen que estar («media rsi»: ninguno)')
  ok(igual(V.listaIndicadores('favoritos', '', ['rsi', 'nada']), ['rsi']) && igual(V.listaIndicadores('favoritos'), []), 'favoritos: solo los marcados')

  // ── El montaje ──
  const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
  const VI = require(R + '/components/VentanaIndicadores.js').default
  const anadidos = []; let cerrada = 0
  const enGrafico = [I.nuevoIndicador('medias', 0)]
  localStorage.removeItem('indicadores.favoritos')
  const m = D.monta(React.createElement(VI, { enGrafico, onAnadir: t => anadidos.push(t), onCerrar: () => { cerrada++ } }), RDC); await D.espera(30)
  const filas = () => m.raiz.todos(n => n.hasAttribute('data-indicador')).map(n => n.getAttribute('data-indicador'))
  ok(igual(filas(), I.TIPOS_DISPONIBLES), 'al abrir: la lista entera')
  ok(/En el gráfico:.*Medias · EMA 20/.test(m.raiz.busca(n => n.hasAttribute('data-en-grafico')).textContent), 'abajo dice lo que ya hay en el gráfico con sus números («Medias · EMA 20», §305)')
  ok(!m.raiz.busca(n => n.hasAttribute('data-quita')), 'sin onQuitar ni onConfigurar, sin ⚙ ni ✕')
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-indicador') === 'rsi')); await D.espera(10)
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-indicador') === 'macd')); await D.espera(10)
  ok(igual(anadidos, ['rsi', 'macd']) && cerrada === 0, 'un clic añade (RSI y MACD) y la ventana sigue abierta')
  D.escribe(m.raiz.busca(n => n.nodeName === 'INPUT'), 'bandas'); await D.espera(20)
  ok(igual(filas(), ['bollinger']), 'buscar «bandas»: Bollinger')
  D.pulsa(m.raiz.busca(n => n.hasAttribute('data-limpia'))); await D.espera(20)
  ok(filas().length === I.TIPOS_DISPONIBLES.length, 'la ✕ limpia la búsqueda')
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-grupo') === 'panel')); await D.espera(20)
  ok(igual(filas(), ['rsi', 'macd', 'volumen']), 'grupo «En panel aparte»')
  const e = { stopPropagation() {} }
  D.propsDe(m.raiz.busca(n => n.getAttribute('data-fav') === 'volumen')).onClick(e); await D.espera(20)
  ok(igual(JSON.parse(localStorage.getItem('indicadores.favoritos')), ['volumen']) && anadidos.length === 2, '☆ marca Volumen como favorito (se guarda en el navegador) sin añadirlo')
  D.pulsa(m.raiz.busca(n => n.getAttribute('data-grupo') === 'favoritos')); await D.espera(20)
  ok(igual(filas(), ['volumen']), 'grupo «Favoritos»: Volumen')
  for (const f of OV.keydown || []) f({ key: 'Escape', stopPropagation() {} })
  ok(cerrada === 1, 'Esc cierra la ventana')
  m.quita()

  // ── §305: ⚙ y ✕ de cada indicador puesto ──
  const conf = [], quit = [], dos = [I.nuevoIndicador('medias', 0), I.nuevoIndicador('rsi', 1)]
  const m2 = D.monta(React.createElement(VI, { enGrafico: dos, onAnadir: () => {}, onCerrar: () => {}, onConfigurar: i => conf.push(i.tipo), onQuitar: i => quit.push(i.tipo) }), RDC); await D.espera(30)
  const puestos = m2.raiz.todos(n => n.hasAttribute('data-puesto')).map(n => n.textContent)
  ok(puestos.length === 2 && /Medias · EMA 20⚙✕/.test(puestos[0]) && /RSI 14⚙✕/.test(puestos[1]), `cada uno con su nombre, ⚙ y ✕ (${puestos.join(' | ')})`)
  D.pulsa(m2.raiz.busca(n => n.getAttribute('data-configura') === dos[1].id)); await D.espera(10)
  D.pulsa(m2.raiz.busca(n => n.getAttribute('data-quita') === dos[0].id)); await D.espera(10)
  ok(igual(conf, ['rsi']) && igual(quit, ['medias']), '⚙ configura el RSI y ✕ quita las medias')
  m2.quita()

  // ── §304: niveles de caída desde el máximo (a mano) ──
  const NC = require(R + '/lib/nivelesCaida.js')
  const vv = [[100, 100], [120, 110], [115, 112], [90, 95], [130, 125]].map(([h, c], i) => ({ date: `2024-01-0${i + 1}`, high: h, close: c }))
  const n3 = NC.nivelesCaida(vv, { paso: 10, niveles: 3 })
  const r2 = a => a.map(x => x == null ? null : Math.round(x * 100) / 100)
  ok(n3.length === 3 && igual(r2(n3[0].valores), [90, 108, 108, 108, 117]) && igual(r2(n3[1].valores), [80, 96, 96, 96, 104]) && igual(r2(n3[2].valores), [70, 84, 84, 84, 91]), 'máximo de la vela 120 → −10 % 108, −20 % 96, −30 % 84; con máximo nuevo 130 → 117, 104, 91')
  ok(igual(r2(NC.nivelesCaida(vv, { paso: 10, niveles: 1, conMaximoVela: false })[0].valores), [90, 99, 100.8, 100.8, 112.5]), 'con el cierre: 110 → 99; 112 → 100,80; 125 → 112,50')
  ok(igual(r2(NC.nivelesCaida(vv, { paso: 10, niveles: 1, velas: 2 })[0].valores), [90, 108, 108, 103.5, 117]), 'de las últimas 2 velas: en la 4.ª, máx(115, 90) = 115 → 103,50')
  ok(NC.nivelesCaida(vv, { paso: 40, niveles: 5 }).length === 2 && NC.rotuloNivel(12.5) === '−12,5 %', 'un nivel de −100 % o más no se dibuja; rótulo «−12,5 %»')
  const SR = require(R + '/lib/replay/senales.js')
  const def = { version: 1, paso1: { filas: [{ mov: 'cae', pct: 10, desde: 'maxHist', quien: 'SPY', escalones: true }, { mov: 'cae', pct: 5, desde: 'maxHist', quien: 'QQQ' }] }, veces: 'cada', empieza: 'nunca' }
  const sp = SR.seriesNivelesPasos(def, vv, 'SPY')
  ok(sp.length === 4 && igual(sp.map(s => s.etiqueta), ['−10 %', '−20 %', '−30 %', '−40 %']) && r2(sp[0].valores)[4] === 117, 'Replay con «Condición con pasos» «SPY cae 10 % … y luego cada 10 % más»: 4 niveles en SPY con su % (la fila de QQQ no sale en SPY)')
  const g = SR.graficoSenal({ tipo: 'pasos', def }, vv, 'SPY')
  ok(g && g.series.filter(s => s.etiqueta).length === 4, 'el gráfico del Replay los recibe')
  const GP = require(R + '/lib/graficoPaneles.js')
  ok(GP.planDeclarado(vv.map(x => ({ ...x, open: x.close, low: x.close })), g).precio[0].etiqueta === '−10 %', 'y llegan al gráfico con su rótulo en el eje')

  // ── La leyenda del gráfico ya no tiene «+ Indicador» ──
  const RDS = require(R + '/node_modules/react-dom/server'), CC = require(R + '/components/CandleChart.js').default
  const h = RDS.renderToString(React.createElement(CC, { data: [{ date: '2024-01-02', open: 1, high: 2, low: 0.5, close: 1.5 }], onIndicadores: () => {}, indicadoresUsuario: [] }))
  ok(!h.includes('+ Indicador') && !h.includes('Añadir indicador'), 'la leyenda del gráfico ya no tiene «+ Indicador» (lo hace la ventana)')

  // ── §370: el SuperTrend en la ventana ──
  const nst = I.nuevoIndicador('supertrend', 0)
  ok(nst && nst.periodo === 10 && nst.multiplicador === 3 && I.validaIndicador(nst) === null && I.rotuloIndicador(nst) === 'SuperTrend 10, 3', 'SuperTrend: nace 10 velas × 3 ATR, válido, «SuperTrend 10, 3»')
  ok(V.listaIndicadores('todos', 'super').join() === 'supertrend' && V.listaIndicadores('precio').includes('supertrend') && V.listaIndicadores('todos', 'atr').includes('supertrend'), 'se encuentra buscando «super» o «atr» y va «sobre el precio»')
  ok(I.validaIndicador({ ...nst, multiplicador: 0 }) !== null, 'un multiplicador 0 no vale')
  const vst = Array.from({ length: 40 }, (_, k) => { const c = k < 20 ? 100 + k : 120 - 2 * (k - 20); return { date: '2024-01-' + String(k + 1).padStart(2, '0'), open: c, high: c + 1, low: c - 1, close: c } })
  const hst = RDS.renderToString(React.createElement(CC, { data: vst, indicadoresUsuario: [nst] }))
  ok(typeof hst === 'string' && hst.length > 0, 'el gráfico se pinta con el SuperTrend puesto')

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
