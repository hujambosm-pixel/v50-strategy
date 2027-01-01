// scripts/comprobaciones/valores-unico.js — Backtesting › Comparar: el desplegable único «Valores» (§442; components/backtesting/
// PanelValores.js), montado con estado sobre el DOM mínimo: elegir una lista, quitar uno, sumar otra, pasar a mano, una vista, y
// reconocer la lista cuando los valores vienen de fuera. Uso: node scripts/comprobaciones/valores-unico.js
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const { prepara, registra, RAIZ: R } = require('./cargador')
let mal = 0; const ok = (b, t) => { if (!b) mal++; console.log((b ? 'OK   ' : 'MAL  ') + t) }
;(async () => {
  await prepara(); registra(R); const dom = require('./domFalso'); dom.pon()
  const React = require('react'), cliente = require('react-dom/client'), PV = require(R + '/components/backtesting/PanelValores.js')
  const W = [['AAPL', [1]], ['MSFT', [1, 2]], ['NVDA', [2]], ['TSLA', []]].map(([symbol, list_ids]) => ({ symbol, name: symbol, list_ids })), L = [{ id: 1, name: 'Grandes' }, { id: 2, name: 'Chips' }, { id: 3, name: 'Vacía' }]
  const ops = PV.opcionesValores(W, L, [{ id: 7, nombre: 'Buenas' }])
  ok(ops[0].valor === 'manual' && ops.filter(o => /Tus listas/.test(o.grupo)).map(o => o.texto + ' ' + o.nota).join() === 'Grandes 2 valores,Chips 2 valores' && ops.some(o => o.valor === 'vista:7' && /cada semana/.test(o.grupo)) && ops.filter(o => o.grupo === 'Nasdaq-100 y S&P 500').length === 8, 'los cuatro grupos, sin las listas vacías')
  let st, pon
  const Prueba = () => {
    const [u, setU] = React.useState('manual'), [l, setL] = React.useState(''), [s, setS] = React.useState([]), [b, setB] = React.useState(''), [f, setF] = React.useState(false)
    st = { u, l, s }; pon = { setU, setL, setS }
    return React.createElement(PV.default, { mcUniverso: u, setMcUniverso: setU, mcListFilter: l, setMcListFilter: setL, mcSelected: s, setMcSelected: setS, mcSearch: b, setMcSearch: setB, mcOnlyFavs: f, setMcOnlyFavs: setF, mcUniversoDatos: {}, setMcUniversoDatos() {}, rankingData: {}, watchlist: W, wlLists: L, vistas: [{ id: 7, nombre: 'Buenas' }] })
  }
  const m = dom.monta(React.createElement(Prueba), cliente), doc = global.document; await dom.espera(150)
  const atr = (n, k) => n.getAttribute?.(k), boton = (d) => m.raiz.busca(n => atr(n, 'data-desplegable') === d).busca(n => n.nodeName === 'BUTTON')
  const elige = async (d, v) => { dom.pulsa(boton(d)); await dom.espera(150); const o = doc.body.busca(n => atr(n, 'data-opcion') === v); if (!o) throw new Error('no está ' + v); dom.pulsa(o); await dom.espera(150) }
  const dice = () => boton('universo').textContent.replace('▾', '')
  ok(dice() === 'Elige…' && !m.raiz.busca(n => n.nodeName === 'SELECT'), 'sin nada: «Elige…», y ya no hay un segundo desplegable de listas')
  { const sel = m.raiz.busca(n => /^0 seleccionados$/.test(n.textContent || '') && n.nodeName === 'DIV').parentNode.parentNode; ok(sel.style.minHeight === 380 || sel.style.minHeight === '380px', `§495: la lista de valores nunca se queda sin alto (${sel.style.minHeight})`) }
  await elige('universo', 'lista:Grandes'); ok(dice() === 'Grandes' && st.s.join() === 'AAPL,MSFT', 'una lista: marca sus valores')
  pon.setS(['AAPL']); await dom.espera(150); ok(dice() === 'Grandes · 1 de 2', `quitas uno: «${dice()}»`)
  await elige('suma-lista', 'lista:Chips'); ok(dice() === 'A mano' && st.s.join() === 'AAPL,MSFT,NVDA' && st.l === null, '«＋ Lista» suma y pasa a mano')
  await elige('universo', 'vista:7'); ok(st.u === 'vista:7' && /Buenas/.test(dice()), 'una vista del screener')
  await elige('universo', 'manual'); ok(st.u === 'manual' && st.s.length === 3 && dice() === 'A mano', 'a mano: conserva lo marcado')
  pon.setL(''); pon.setS(['NVDA', 'MSFT']); await dom.espera(200); ok(st.l === 'Chips' && dice() === 'Chips', 'valores puestos desde «Mejores combinaciones»: reconoce la lista')
  m.quita(); console.log(mal ? `valores-unico: ${mal} FALLOS` : 'valores-unico: todo bien'); process.exit(mal ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
