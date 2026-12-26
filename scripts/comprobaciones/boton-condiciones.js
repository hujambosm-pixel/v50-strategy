// scripts/comprobaciones/boton-condiciones.js — el botón «⚙ 10 años · 10.000 €» de la barra del gráfico (§445; components/BotonCondiciones.js),
// montado con estado sobre el DOM mínimo, y «Sin estrategia». Uso: node scripts/comprobaciones/boton-condiciones.js
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const { prepara, registra, RAIZ: R } = require('./cargador')
let mal = 0; const ok = (b, t) => { if (!b) mal++; console.log((b ? 'OK   ' : 'MAL  ') + t) }
;(async () => {
  await prepara(); registra(R); const dom = require('./domFalso'); dom.pon()
  const React = require('react'), cliente = require('react-dom/client'), BC = require(R + '/components/BotonCondiciones.js'), F = require(R + '/lib/filtros.js')
  const c0 = { modo: 'years', years: 10, desde: '2016-01-01', hasta: '2025-12-31', capitalIni: 10000 }
  ok(BC.textoCondiciones(c0) === '10 años · 10.000 €' && BC.textoCondiciones({ ...c0, years: 1 }) === '1 año · 10.000 €', `años: «${BC.textoCondiciones(c0)}»`)
  ok(BC.textoCondiciones({ ...c0, modo: 'range' }) === '01/01/2016 – 31/12/2025 · 10.000 €', `fechas: «${BC.textoCondiciones({ ...c0, modo: 'range' })}»`)
  let st, pon
  const Prueba = () => {
    const [cap, setCap] = React.useState(10000), [y, setY] = React.useState(10), [modo, setModo] = React.useState('years'), [com, setCom] = React.useState({ compra: 0.36, venta: 0, porcentaje: 0 }), [fs, setFs] = React.useState([])
    st = { cap, y, modo, com, fs }; pon = { setFs }
    return React.createElement(BC.default, { filtros: fs, setFiltros: setFs, condiciones: { modo, setModo, years: y, setYears: setY, desde: '2016-01-01', setDesde() {}, hasta: '2025-12-31', setHasta() {}, capitalIni: cap, setCapitalIni: setCap, comisiones: com, setComisiones: setCom } })
  }
  const m = dom.monta(React.createElement(Prueba), cliente), body = global.document.body, atr = (n, k) => n.getAttribute?.(k); await dom.espera(100)
  const boton = () => m.raiz.busca(n => atr(n, 'data-boton-condiciones') != null), panel = () => body.busca(n => atr(n, 'data-panel-condiciones') != null)
  ok(/10 años · 10\.000 €$/.test(boton().textContent) && !panel(), 'cerrado: dice el periodo y el capital, y nada de filtros')
  dom.pulsa(boton()); await dom.espera(100)
  const t = panel().textContent
  ok(/Capital inicial/.test(t) && /Período/.test(t) && /Comisión compra/.test(t) && /Comisión por operación/.test(t) && /FILTROS DE MERCADO/.test(t) && /FILTROS DEL ACTIVO/.test(t), 'abierto: capital, periodo, comisiones y las dos clases de filtros')
  ok(!/Temporalidad/.test(t) && !/CONDICIONES SIMULACIÓN/.test(t), 'sin las velas (están en la barra) ni la cabecera de plegar')
  const inputs = []; const anda = (n) => { if (n.nodeName === 'INPUT') inputs.push(n); (n.childNodes || []).forEach(anda) }; anda(panel())
  dom.escribe(inputs[0], '25000'); await dom.espera(60); dom.escribe(inputs[1], '3'); await dom.espera(60)
  ok(st.cap === 25000 && st.y === 3 && /3 años · 25\.000 €$/.test(boton().textContent), `cambiar capital y años se ve en el botón («${boton().textContent}»)`)
  pon.setFs([{ ...F.nuevoFiltro(Object.keys(F.FILTROS_CATALOGO)[0], 'mercado'), activo: true }].filter(x => x.tipo)); await dom.espera(80)
  const n1 = F.cuentaActivos(st.fs, 'mercado')
  ok(n1 === 1 && / · 1 filtro$/.test(boton().textContent) && /solo se compra cuando lo permite/.test(boton().getAttribute('title')), `con un filtro encendido, el botón lo dice («${boton().textContent}»)`)
  pon.setFs(st.fs.map(f => ({ ...f, activo: false }))); await dom.espera(80); ok(!/filtro/.test(boton().textContent), 'apagado no cuenta')
  dom.pulsa(body.busca(n => atr(n, 'data-cierra-condiciones') != null)); await dom.espera(80); ok(!panel(), 'pulsar fuera lo cierra')
  const idx = require('fs').readFileSync(R + '/pages/index.js', 'utf8')
  ok(idx.split('{!replay&&<BotonCondiciones condiciones={condicionesGrafico}').length === 3, 'en las dos barras del gráfico (normal y a pantalla completa), no en el Replay')
  ok(/valor:'',texto:'Sin estrategia'/.test(idx) && idx.split('if(!id){ if(currentStratId) sinEstrategia(); return }').length === 3 && /const sinEstrategia=\(\)=>\{ stopStrategy\(\); guardaEstrategiaActiva\(null\) \}/.test(idx), '«Sin estrategia», la primera de la lista, y se recuerda')
  m.quita(); console.log(mal ? `boton-condiciones: ${mal} FALLOS` : 'boton-condiciones: todo bien'); process.exit(mal ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
