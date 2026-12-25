// scripts/comprobaciones/indicadores-estrategia.js — el gráfico grande dibuja solo los indicadores de la estrategia (docs/builder.md §444).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  await C0.prepara(); C0.registra(R)
  const G = require(R + '/lib/indicadoresGrafico.js'), P = require(R + '/lib/graficoPaneles.js'), In = require(R + '/lib/condiciones/indicadores.js')
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  let p = 100; const velas = Array.from({ length: 200 }, (_, k) => { p *= 1 + (rnd() - 0.5) * 0.04; return { date: new Date(Date.UTC(2020, 0, 1 + k)).toISOString().slice(0, 10), open: p, high: p * 1.01, low: p * 0.99, close: p } })
  const def = (senal, stops = []) => ({ tipo: 'editor', motor: 1, formato: 1, nombre: 'x', entrada: { orden: { tipo: 'apertura' }, senal }, stops, salidas: [], parametros: { version: 1, lista: [], restricciones: [] } })
  const macd = def({ c: 'macdPendiente', p: { rapida: 12, lenta: 26, lado: 'encima' } }), I = 60, N = 140, periodo = velas.slice(I)
  const a = G.completaGrafico(null, macd, velas, {}, I, N), plan = P.planDeclarado(periodo, a)
  ok(plan.paneles.length === 1 && plan.paneles[0].series.length === 3, `una estrategia de MACD, sin nada declarado: un panel con histograma, línea y señal (${plan.paneles[0]?.nombres.join(' · ')})`)
  const m = In.macd(velas, 12, 26, 9).linea, linea = plan.paneles[0].series.find(x => /^MACD \(12, 26, 9\)$/.test(x.nombre)).puntos
  ok(linea.length === N && linea[0].time === velas[I].date && linea[0].value === m[I] && linea.at(-1).value === m.at(-1), 'cada valor en su vela, y desde la primera (con las velas de antes del periodo)')
  const propio = { version: 1, series: [{ clave: 'ema20', nombre: 'EMA20', panel: 'precio', valores: periodo.map(v => v.close) }], eventos: [{ k: 1 }], ordenes: [2], motivosPosibles: { salida: ['stop'] } }
  const b = G.completaGrafico(propio, macd, velas, {}, I, N)
  ok(b.series[0] === propio.series[0] && b.series.length === 4 && b.eventos === propio.eventos && b.motivosPosibles === propio.motivosPosibles, 'lo que ya declaraba el motor se queda igual, y delante')
  ok(G.completaGrafico(b, macd, velas, {}, I, N).series.length === 4, 'nada se dibuja dos veces')
  ok(G.completaGrafico(propio, def({ c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } }), velas, {}, I, N) === propio && G.completaGrafico(propio, undefined, velas, {}, I, N) === propio, 'sin nada que añadir, el mismo gráfico')
  const paneles = (d) => P.planDeclarado(periodo, G.completaGrafico(null, d, velas, {}, I, N))
  const bol = paneles(def({ c: 'bollingerBanda', p: { banda: 'inferior', periodo: 20, desviaciones: 2, lado: 'debajo' } }))
  ok(bol.precio.length === 2 && !bol.paneles.length, 'Bollinger: las dos bandas, sobre el precio')
  const rsi = paneles(def({ c: 'rsiNivel', p: { periodo: 14, umbral: 30, lado: 'debajo' } }))
  ok(rsi.paneles.length === 1 && rsi.paneles[0].niveles[0].valor === 30, 'RSI: su panel, con la raya de su nivel')
  const lin = paneles(def({ c: 'rompeLineaBajista', p: { izquierda: 2, derecha: 2, velas: 120, siSube: 'unir' } }, [{ id: 'e', tipo: 'emaMinimo', periodo: 10, motivo: 'stop' }]))
  ok(lin.precio.map(x => x.nombre).join() === 'EMA10,Línea bajista' && lin.precio[1].tramos && lin.precio[1].puntos.length > 10, `la EMA de un stop y la línea de tendencia bajista (${lin.precio.map(x => x.nombre).join(' y ')})`)
  console.log(fallos ? `indicadores-estrategia: ${fallos} FALLOS` : 'indicadores-estrategia: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
