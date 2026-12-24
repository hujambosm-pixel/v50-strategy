// scripts/comprobaciones/tono.js — el tono claro de toda la app (docs/builder.md §435). Lo corre comunes.sh. Termina en 0 si todo da lo esperado.
const C0 = require('./cargador'), R = C0.RAIZ, fs = require('fs'), path = require('path'), D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const K = require(R + '/lib/tono/color.js'), I = require(R + '/lib/tono/index.js'), { conTono } = require(R + '/lib/tono/props.js'), G = require(R + '/lib/tono/graficos.js')
  // Todos los colores escritos en las pantallas
  const js = (d) => fs.readdirSync(path.join(R, d)).filter(f => f.endsWith('.js') && !/^(Watchlist|Strategy)Manager/.test(f)).map(f => path.join(R, d, f)), textos = [...js('components'), ...js('components/backtesting'), path.join(R, 'pages/index.js')].map(f => fs.readFileSync(f, 'utf8'))
  const usados = [...new Set(textos.flatMap(t => t.match(/#[0-9a-fA-F]{6}\b|rgba?\([\d., ]+\)/g) || []).map(c => c.toLowerCase()))]
  const sinVar = (s) => { let y; do { y = s; s = s.replace(/var\(--k-[a-z0-9_-]+, (#[0-9a-fA-F]{3,8}|rgba?\([^()]*\))\)/g, '$1') } while (s !== y); return s }
  ok(usados.length > 300 && usados.every(c => K.lee(I.tinta(c)) && sinVar(I.T('1px solid ' + c)) === '1px solid ' + c), `en oscuro, los ${usados.length} colores de la app valen lo mismo que antes`)
  ok(new Set(usados.map(c => I.T(c).match(/--k-[a-z0-9_-]+/)[0])).size === new Set(usados.map(c => c.replace(/\s/g, ''))).size, 'cada color tiene su propia variable')
  ok(I.T('var(--bd-fondo, #0f1419)') === 'var(--bd-fondo, #0f1419)' && I.T('url(#abc)') === 'url(#abc)' && I.T('sin color') === 'sin color' && I.THtml('#102 <b style="color:#00d4ff">') === '#102 <b style="color:var(--k-00d4ff, #00d4ff)">', 'no toca otras variables, url(#…) ni «#102» de un texto')
  // La pareja clara
  const opacos = usados.map(c => [c, K.lee(c)]).filter(([, v]) => v[3] === 1), letra = opacos.filter(([, v]) => K.aOklch(v).L >= 0.6), fondo = opacos.filter(([, v]) => K.aOklch(v).L < 0.25)
  const flojas = letra.filter(([c]) => K.contraste(K.aClaro(c), '#dedad1') < 3.9)
  ok(letra.length > 80 && !flojas.length, `las ${letra.length} letras y líneas claras pasan a oscuras y se leen sobre papel${flojas.length ? ': ' + flojas.map(x => x[0] + '→' + K.aClaro(x[0])).join(' ') : ''}`)
  ok(fondo.length > 30 && fondo.every(([c]) => K.contraste(K.aClaro(c), '#33302b') > 6.5), `los ${fondo.length} fondos oscuros pasan a papel`)
  const tono = (c) => K.aOklch(K.lee(K.aClaro(c))).h
  ok(tono('#00e5a0') > 120 && tono('#00e5a0') < 175 && (tono('#ff4d6d') < 45 || tono('#ff4d6d') > 340), 'lo verde sigue verde y lo rojo, rojo')
  ok(K.aClaro('rgba(0,0,0,0.6)') === 'rgba(0,0,0,0.27)' && K.lee(K.aClaro('rgba(0,212,255,0.1)'))[3] > 0.12, 'las sombras siguen negras, más suaves; los velos de color, algo más fuertes')
  // Los elementos de React
  const st = { color: '#e2eaf5', padding: 3 }, p = { style: st, fill: '#ff4d6d', id: 'a' }, q = conTono('div', p)
  ok(q !== p && st.color === '#e2eaf5' && q.style.color === 'var(--k-e2eaf5, #e2eaf5)' && q.style.padding === 3 && q.fill === 'var(--k-ff4d6d, #ff4d6d)' && q.id === 'a', 'cambia style y fill sin tocar el original')
  const n = { style: { '--sc-fondo': '#d6d2c8', color: 'var(--text)' }, title: '#fff' }; ok(conTono('div', n) === n, 'sin colores que cambiar, los mismos props; las variables de otro tono no se convierten dos veces')
  ok(conTono('button', { style: { background: '#00d4ff', color: '#7a9bc0' } }).style.color === 'var(--k-letra-clara, #7a9bc0)' && conTono('button', { style: { background: '#00d4ff', color: '#080c14' } }).style.color === 'var(--k-080c14, #080c14)', 'la letra de un botón se lee sobre su color')
  ok(conTono('style', { children: '.x{color:#ffd166}' }).children.includes('--k-ffd166') && conTono('style', { children: '[style^="color: rgb(1, 2, 3)"]{color:red}' }).children === '[style^="color: rgb(1, 2, 3)"]{color:red}', 'las hojas <style> también; los selectores por color, no')
  // Los gráficos en lienzo: en oscuro reciben EXACTAMENTE lo mismo
  const llega = [], serie = () => { const s = {}; for (const m of ['applyOptions', 'setData', 'update', 'setMarkers', 'removePriceLine']) s[m] = (x) => llega.push([m, x]); s.createPriceLine = (x) => { llega.push(['linea', x]); return { applyOptions: (y) => llega.push(['lineaOp', y]) } }; return s }
  const falso = { applyOptions: (x) => llega.push(['chart', x]), remove() {}, removeSeries() {}, addLineSeries: (x) => { llega.push(['serie', x]); return serie() } }, ch = G.graficoConTono(falso, { layout: { textColor: '#7a9bc0' } })
  const o = { color: '#00d4ff' }, datos = [{ time: 1, value: 2, color: '#ff4d6d' }], marcas = [{ time: 1, color: '#ffd166' }], s = ch.addLineSeries(o); s.setData(datos); s.setMarkers(marcas); s.createPriceLine(o)
  ok(llega[0][1] === o && llega[1][1] === datos && llega[2][1] === marcas && llega[3][1] === o, 'en oscuro, los gráficos reciben los mismos objetos')
  ok(G.junta({ a: { b: 1, c: 2 } }, { a: { c: 3 } }).a.b === 1 && G.junta({ a: { b: 1, c: 2 } }, { a: { c: 3 } }).a.c === 3, 'los ajustes de un gráfico se van juntando')
  // Nada se escapa: los componentes no ponen colores a mano sin pasar por el tono
  const escapes = textos.flatMap(t => (t.match(/\.style\.(?:background|color|borderColor|borderBottomColor) ?=(?! ?T\()[^;}\n]*(?:#[0-9a-f]{3,6}|rgba?\()[^;}\n]*/gi) || []).concat(/import\('lightweight-charts'\)/.test(t) && !/colorReal/.test(t) ? ['lightweight-charts sin cargaGraficos()'] : []))
  ok(!escapes.length, `ningún color puesto a mano sin T(…)${escapes.length ? ': ' + escapes.slice(0, 4).join(' | ') : ''}`)
  ok(JSON.parse(fs.readFileSync(path.join(R, 'jsconfig.json'), 'utf8')).compilerOptions.jsxImportSource === '@tono', 'jsconfig.json compila los componentes con el tono')
  console.log(fallos ? `tono: ${fallos} FALLOS` : 'tono: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
