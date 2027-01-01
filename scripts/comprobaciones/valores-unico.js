// scripts/comprobaciones/valores-unico.js — Backtesting › Comparar: el botón único «Valores» (§496; components/backtesting/
// PanelValores.js), montado con estado sobre el DOM mínimo: listas, valores sueltos y vistas con un solo buscador, y
// reconocer la lista cuando los valores vienen de fuera. Uso: node scripts/comprobaciones/valores-unico.js
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const { prepara, registra, RAIZ: R } = require('./cargador')
let mal = 0; const ok = (b, t) => { if (!b) mal++; console.log((b ? 'OK   ' : 'MAL  ') + t) }
;(async () => {
  await prepara(); registra(R); const dom = require('./domFalso'); dom.pon()
  const React = require('react'), cliente = require('react-dom/client'), PV = require(R + '/components/backtesting/PanelValores.js')
  const W = [['AAPL', [1]], ['MSFT', [1, 2]], ['NVDA', [2]], ['TSLA', []]].map(([symbol, list_ids]) => ({ symbol, name: symbol, list_ids, favorite: symbol === 'NVDA' })), L = [{ id: 1, name: 'Grandes' }, { id: 2, name: 'Chips' }, { id: 3, name: 'Vacía' }]
  const VIS = [{ id: 7, nombre: 'Buenas' }], ops = PV.opcionesCambian(VIS)
  ok(ops[0].valor === 'vista:7' && ops.filter(o => /Nasdaq-100/.test(o.grupo)).length === 8, 'las que cambian con el tiempo: las vistas y los 8 índices')
  let st, pon
  const Prueba = () => {
    const [u, setU] = React.useState('manual'), [s, setS] = React.useState([]), [b, setB] = React.useState(''), [f, setF] = React.useState(false)
    st = { u, s, b, f }; pon = { setU, setS }
    return React.createElement(PV.default, { mcUniverso: u, setMcUniverso: setU, mcSelected: s, setMcSelected: setS, mcSearch: b, setMcSearch: setB, mcOnlyFavs: f, setMcOnlyFavs: setF, mcUniversoDatos: {}, setMcUniversoDatos() {}, watchlist: W, wlLists: L, vistas: VIS })
  }
  const m = dom.monta(React.createElement(Prueba), cliente), doc = global.document; await dom.espera(100)
  const con = (k, v) => doc.body.conAtributo(k, v)[0], filas = (k) => doc.body.conAtributo(k).map(n => n.getAttribute(k))
  const pulsa = async (k, v) => { const n = con(k, v); if (!n) throw new Error('no está ' + k + ' ' + v); dom.pulsa(n); await dom.espera(60) }
  const escribe = async (x) => { dom.propsDe(con('data-busca-valores')).onChange({ target: { value: x } }); await dom.espera(60) }
  const dice = () => con('data-texto-valores').textContent, estado = (k, v) => con(k, v).getAttribute('aria-checked')
  ok(dice() === 'elige…' && !con('data-panel-valores') && doc.body.conAtributo('data-boton-valores').length === 1 && !m.raiz.busca(n => n.nodeName === 'SELECT'), 'sin nada: un solo botón, cerrado, «elige…»')
  await pulsa('data-boton-valores')
  ok(filas('data-fila-lista').join() === 'Grandes,Chips' && filas('data-fila-valor').length === 4 && filas('data-fila-cambia').length === 9, 'abierto: listas (sin la vacía), valores y las que cambian')
  { const t = con('data-lista-valores').textContent; ok(t.indexOf('Tus listas') < t.indexOf('Vistas del screener') && t.indexOf('Vistas del screener') < t.indexOf('Nasdaq-100 y S&P') && t.indexOf('Nasdaq-100 y S&P') < t.indexOf('Valores sueltos'), '§497: los valores sueltos, abajo del todo') }
  await pulsa('data-fila-lista', 'Grandes'); ok(dice() === 'Grandes' && con('data-numero-valores').textContent === '2' && st.s.join() === 'AAPL,MSFT' && estado('data-fila-lista', 'Grandes') === 'true' && estado('data-fila-lista', 'Chips') === 'mixed', 'una lista marca sus valores; la otra, a medias')
  await pulsa('data-fila-lista', 'Chips'); ok(st.s.join() === 'AAPL,MSFT,NVDA' && dice() === 'AAPL, MSFT, NVDA', 'otra lista se suma, sin repetir')
  await pulsa('data-fila-valor', 'TSLA'); ok(dice() === 'AAPL, MSFT, NVDA y 1 más', 'un valor suelto se suma'); ok(con('data-numero-valores').textContent === '4' && /^Valores \(4\): /.test(con('data-boton-valores').textContent), `§497: dice cuántos hay: «${con('data-boton-valores').textContent}»`)
  await pulsa('data-fila-lista', 'Grandes'); ok(st.s.join() === 'NVDA,TSLA', 'quitar una lista quita sus valores')
  await escribe('CHÍPS'); ok(filas('data-fila-lista').join() === 'Chips' && !filas('data-fila-valor').length, 'el buscador encuentra listas, sin acentos ni mayúsculas')
  await escribe('tsl'); ok(filas('data-fila-valor').join() === 'TSLA' && !filas('data-fila-lista').length, '… y valores')
  await escribe('buenas'); ok(filas('data-fila-cambia').join() === 'vista:7', '… y vistas')
  await pulsa('data-fila-cambia', 'vista:7'); ok(st.u === 'vista:7' && /Buenas/.test(dice()) && st.s.length === 2, 'una vista va sola y guarda lo marcado')
  await pulsa('data-fila-cambia', 'vista:7'); ok(st.u === 'manual' && st.s.join() === 'NVDA,TSLA', 'al quitarla vuelve lo marcado')
  await pulsa('data-fila-cambia', 'vista:7'); await escribe(''); await pulsa('data-fila-valor', 'AAPL'); ok(st.u === 'manual' && st.s.join() === 'AAPL', 'con una vista puesta, marcar un valor la quita y empieza solo con él')
  await escribe('a'); const ven = filas('data-fila-valor'); await pulsa('data-marca-vistos'); ok(ven.length > 1 && ven.every(s => st.s.includes(s)) && st.s[0] === 'AAPL' && new Set(st.s).size === st.s.length, '«Marcar los que se ven» añade, sin repetir')
  await pulsa('data-quita-todo'); ok(!st.s.length && dice() === 'elige…', '«Quitar todo»')
  await pulsa('data-solo-favoritos'); ok(filas('data-fila-valor').join() === 'NVDA' && !filas('data-fila-lista').length, '★: solo tus favoritos')
  await pulsa('data-fuera-valores'); ok(!con('data-panel-valores'), 'tocar fuera lo cierra')
  await pulsa('data-boton-valores'); ok(st.b === '' && !st.f && filas('data-fila-valor').length === 4, 'al volver a abrir, sin búsqueda ni ★')
  pon.setS(['NVDA', 'MSFT']); await dom.espera(60); ok(dice() === 'Chips', 'valores puestos desde «Mejores combinaciones»: reconoce la lista')
  pon.setS(['RARO']); await dom.espera(60); ok(estado('data-fila-valor', 'RARO') === 'true', 'un marcado que no está en la Watchlist también se ve')
  m.quita(); await dom.espera(20)
  // §497: «Estrategias», con la misma forma
  const PE = require(R + '/components/backtesting/PanelEstrategias.js').default, E = [{ id: 'a', name: 'Cruce de medias 50/200' }, { id: 'b', name: 'Máximo de 20 velas' }, { id: 'c', name: '' }]; let se
  const PruebaE = () => { const [s, setS] = React.useState(['a']); se = s; return React.createElement(PE, { currentStratId: 'b', mcStratSelected: s, setMcStratSelected: setS, strategies: E, strLoading: false }) }
  const me = dom.monta(React.createElement(PruebaE), cliente); await dom.espera(80)
  const diceE = () => con('data-boton-estrategias').textContent
  ok(/^Estrategias \(1\): Cruce de medias 50\/200/.test(diceE()), `«${diceE()}»`)
  await pulsa('data-boton-estrategias'); ok(filas('data-fila-estrategia').join() === 'a,b,c' && !con('data-fila-multicartera'), 'abierto: todas; sin Multicartera con una sola')
  dom.propsDe(con('data-busca-estrategias')).onChange({ target: { value: 'maximo' } }); await dom.espera(60); ok(filas('data-fila-estrategia').join() === 'b', 'busca sin acentos')
  await pulsa('data-fila-estrategia', 'b'); ok(se.join() === 'a,b' && /\(2\)/.test(diceE()) && !!con('data-fila-multicartera'), 'suma otra; aparece Multicartera')
  await pulsa('data-fila-multicartera'); ok(se.join() === 'a,b,__portfolio__' && /\(2\)/.test(diceE()) && /Multicartera/.test(diceE()), 'Multicartera: no cuenta como estrategia')
  await pulsa('data-quita-estrategias'); ok(!se.length && /^Estrategias: elige…/.test(diceE()), '«Quitar todo»')
  const { deMasAMenos } = require(R + '/components/BacktestCharts.js'), cs = [['23', 2471345], ['23.6', 14600850], ['23.7', 7557274], ['B&H', 415714], ['sin dato', null]].map(([name, v]) => ({ name, s: { v } }))
  ok(deMasAMenos(cs, { seriesData: new Map(cs.filter(c => c.s.v != null).map(c => [c.s, { value: c.s.v }])) }).map(c => c.name).join() === '23.6,23.7,23,B&H,sin dato', '§498: la etiqueta del gráfico, de más a menos dinero')
  me.quita(); console.log(mal ? `valores-unico: ${mal} FALLOS` : 'valores-unico: todo bien'); process.exit(mal ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
