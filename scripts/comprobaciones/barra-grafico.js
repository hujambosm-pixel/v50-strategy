// scripts/comprobaciones/barra-grafico.js — la barra de arriba del gráfico con color y la fila de velas (components/BarraGrafico.js,
// docs/builder.md §395; boceto bocetos/velas-por-defecto.html, «La mezcla», estilo «Con color»). Las corre comunes.sh. Termina en 0
// si todo da lo esperado.
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const React = require(R + '/node_modules/react'), RDS = require(R + '/node_modules/react-dom/server')
  const B = require(R + '/components/BarraGrafico.js')
  const html = (p) => RDS.renderToString(React.createElement(B.FilaVelas, p))
  const cuenta = (h, re) => (h.match(re) || []).length

  // Las 6 temporalidades, en este orden; solo D y W se pueden pulsar.
  const h1 = html({ valor: 'diario', porDefecto: 'diario', nombre: 'Cruce de medias 50/200' })
  ok(/15m[\s\S]*1h[\s\S]*4h[\s\S]*>D<?[\s\S]*>W<?[\s\S]*>M/.test(h1.replace(/<!-- -->/g, '')), 'la fila lleva 15m 1h 4h D W M, en ese orden')
  ok(cuenta(h1, /disabled=""/g) === 4 && /title="15 minutos: llegará más adelante"/.test(h1), '15m, 1h, 4h y M, apagadas con «llegará más adelante»; D y W se pueden pulsar')
  // ★ en la de por defecto; la elegida en azul («suya») si es la suya.
  ok(cuenta(h1, /data-por-defecto=""/g) === 1 && /data-velas="diario"[^>]*data-elegida="suya"[^>]*data-por-defecto=""/.test(h1), 'la estrategia diaria en diarias: ★ en D y D en azul («suya»)')
  // Semanal por defecto vista en diarias: D en ámbar («otra») y ★ en W.
  const h2 = html({ valor: 'diario', porDefecto: 'semanal', nombre: 'Sigue la tendencia' })
  ok(/data-velas="diario"[^>]*data-elegida="otra"/.test(h2) && /data-velas="semanal"[^>]*data-por-defecto=""/.test(h2), 'una semanal vista en diarias: D en ámbar («otra») y la ★ en W')
  ok(/va por defecto con semanales: aquí se calcula con otras velas/.test(h2), 'su ayuda dice que va con otras velas')
  // Sin velas por defecto: sin ★ y la elegida en azul.
  const h3 = html({ valor: 'semanal', porDefecto: null, nombre: 'Rupturas de 20 velas' })
  ok(cuenta(h3, /data-por-defecto=""/g) === 0 && /data-velas="semanal"[^>]*data-elegida="suya"/.test(h3) && /no tiene velas por defecto/.test(h3), 'sin velas por defecto: sin ★ y la elegida en azul')
  ok(B.claseVelas('semanal', 'diario') === 'otra' && B.claseVelas('diario', 'diario') === 'suya' && B.claseVelas('diario', null) === 'suya', 'claseVelas: otra / suya / sin por defecto = suya')

  // Pulsar: llama con las velas nuevas; pulsar la elegida o una apagada no hace nada (montaje sin DOM: el onClick a mano).
  { const llamadas = []
    const el = B.FilaVelas({ valor: 'diario', porDefecto: 'semanal', onCambia: v => llamadas.push(v) })
    const botones = el.props.children
    const de = (k) => botones.find(b => b.props['data-velas'] === k)
    de('semanal').props.onClick(); de('diario').props.onClick(); de('4h').props.onClick()
    ok(JSON.stringify(llamadas) === '["semanal"]', `pulsar W cambia a semanales; D (la elegida) y 4h (apagada) no hacen nada (${JSON.stringify(llamadas)})`) }
  // §413: soloVer = las que solo se ven (gráfico grande). Encendidas, en gris azulado («ver»), sin ★ ni ámbar; las demás filas, igual.
  { const llamadas = []
    const el = B.FilaVelas({ valor: '1h', porDefecto: 'diario', soloVer: Object.keys(B.SOLO_VER), onCambia: v => llamadas.push(v) })
    const de = (k) => el.props.children.find(b => b.props['data-velas'] === k)
    ok(!de('15m').props.disabled && !de('4h').props.disabled && !de('mensual').props.disabled && de('1h').props['data-elegida'] === 'ver', `con soloVer: 15m, 4h y M encendidas y 1h elegida en «ver» (${de('1h').props['data-elegida']})`)
    ok(/la estrategia aún no se calcula con ellas/.test(de('4h').props.title), 'su ayuda dice que la estrategia aún no se calcula con ellas')
    de('4h').props.onClick(); de('1h').props.onClick(); de('diario').props.onClick()
    ok(JSON.stringify(llamadas) === '["4h","diario"]', `pulsar 4h y D llama; 1h (la elegida) no (${JSON.stringify(llamadas)})`)
    const sin = B.FilaVelas({ valor: 'diario', porDefecto: 'diario', onCambia() {} })
    ok(sin.props.children.find(b => b.props['data-velas'] === '1h').props.disabled === true, 'sin soloVer (alertas, screener, señales): 1h sigue apagada') }

  // Los botones con color y lo que lleva la barra de la app.
  const bi = RDS.renderToString(React.createElement(B.BotonBarra, { tipo: 'ind', onClick() {} }, 'Indicadores'))
  ok(/Indicadores/.test(bi) && /#c9a7ff/.test(bi), '«Indicadores» en morado')
  const idx = require('fs').readFileSync(R + '/pages/index.js', 'utf8')
  ok(idx.split('{!replay&&<FilaVelas valor={ivRep} enReplay={false} porDefecto={velasBarra.porDefecto} nombre={velasBarra.nombre} onCambia={cambiaVelasBarra} soloVer={listaSoloVer}/>').length - 1 === 2 && /porDefecto:velasBarra\.porDefecto,onElige:cambiaVelasBarra/.test(idx) && /const velasBarra=replay\?\{porDefecto:_estrSenal\?velasPorDefecto\(_estrSenal\):null/.test(idx), 'las dos barras de arriba llevan la fila de velas; la ★, la de la estrategia activa (§479: en el Replay la fila va en su cabecera, con la ★ de la estrategia de la señal)')
  ok(/const listaSoloVer=Object\.keys\(SOLO_VER\)/.test(idx) && /const ivRep=velasVer\|\|estrategiaIntervalo/.test(idx) && /syncRef:null\}:\{\}/.test(idx), 'también en el Replay (§416); con horas, el gráfico no se enlaza con los de días')
  ok(idx.split('<BotonBarra tipo="ind"').length - 1 === 2 && idx.split('<BotonBarra tipo="ale"').length - 1 === 2 && !idx.includes('📈 Indicadores\n'), 'y «Indicadores» y «Alerta» con color (fuera «📈 Indicadores»)')
  ok(!idx.includes('{/* Timeframe activo (D/W) — clic alterna'), 'fuera el distintivo D/W de la derecha (ahora es la fila de velas)')
  // §396: la estrategia activa, botón con buscador a la izquierda de «Indicadores» (no en el Replay); fuera de la cabecera y sin repetirse.
  ok(idx.split('{!replay&&<DesplegableBuscador tipo="est" data="estrategia-activa"').length - 1 === 2 && idx.indexOf('data="estrategia-activa"') < idx.indexOf('<BotonBarra tipo="ind"'), 'las dos barras llevan el botón de la estrategia activa, a la izquierda de «Indicadores», y no sale en el Replay')
  ok(!idx.includes('title="Estrategia activa. Haz clic para cambiar de estrategia"') && !idx.includes("<span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{stratName}</span>"), 'fuera el selector de la cabecera y la copia del nombre en la barra')
  ok(!idx.includes('externalLegendRef={chartLegendRef}') && !idx.includes("height:'calc(100vh - 64px)'"), 'las cifras de la vela, dentro del gráfico; y el gráfico a todo el alto (ya no asoma «EQUITY»)')
  ok(!idx.includes('calcular con') && idx.split(' onIndicadores={()=>setVentanaInd(true)} ver={replayVer}').length === 1 && /intervalo:ivSenal\} \}catch/.test(idx), 'en el Replay: fuera «calcular con» y «Indicadores» de su barra; la estrategia de la señal, con las velas del gráfico')
  const cc = require('fs').readFileSync(R + '/components/CandleChart.js', 'utf8')
  ok(/leg\.style\.display=leg\.innerHTML\?'block':'none'/.test(cc), 'la cajita de las cifras de la vela solo se ve con el ratón sobre una vela')
  // El desplegable con buscador: sin mayúsculas ni acentos, todas las palabras.
  const ops = [{ valor: 1, texto: '23 EMA20 breakouts', grupo: 'De tarjetas' }, { valor: 2, texto: 'Línea bajista + EMA10', grupo: 'De tarjetas' }, { valor: 3, texto: '27 Impulse MCAD', grupo: 'De código' }]
  ok(JSON.stringify(B.filtraOpciones(ops, 'linea').map(o => o.valor)) === '[2]' && JSON.stringify(B.filtraOpciones(ops, 'EMA').map(o => o.valor)) === '[1,2]' && JSON.stringify(B.filtraOpciones(ops, 'codigo').map(o => o.valor)) === '[3]' && B.filtraOpciones(ops, '').length === 3,
    'el buscador del desplegable: sin acentos ni mayúsculas («linea» → «Línea…»), también por grupo, y vacío = todas')
  const hb = RDS.renderToString(React.createElement(B.DesplegableBuscador, { opciones: ops, elegida: 1, etiqueta: '23 EMA20 breakouts', tipo: 'est', data: 'x' }))
  ok(/23 EMA20 breakouts/.test(hb) && /data-boton-desplegable="x"/.test(hb) && !/data-lista-desplegable/.test(hb), 'el botón dice la estrategia activa; la lista solo sale al pulsarlo')
  // §397: pantalla de 930 px. Botón arriba (bottom 58) → la lista debajo, 380 de alto. Botón en la barra del Replay (top 872, bottom 894):
  // debajo quedan 930 − 894 − 8 = 28 px y arriba 872 − 8 = 864 → se abre hacia ARRIBA, pegada al botón: bottom = 930 − 872 + 4 = 62.
  const s1 = B.sitioLista({ top: 36, bottom: 58, left: 535 }, 1900, 930), s2 = B.sitioLista({ top: 872, bottom: 894, left: 693 }, 1900, 930)
  ok(s1.top === 62 && s1.bottom === undefined && s1.alto === 380 && s2.bottom === 62 && s2.top === undefined && s2.alto === 380 && B.sitioLista({ top: 10, bottom: 30, left: 1800 }, 1900, 930).left === 1552,
    'la lista se abre debajo si cabe y hacia arriba si no (la señal del Replay, abajo del todo); nunca se sale por la derecha')

  // §397: «Sin velas por defecto» = params.sinVelas; para calcular sigue siendo diaria (ninguna cifra cambia).
  const CS = require(R + '/lib/condicionesSimulacion.js')
  const sd = { params: { intervalo: 'diario' } }, ss = { params: JSON.stringify({ intervalo: 'semanal' }) }, sn = { params: { intervalo: 'diario', sinVelas: true } }
  ok(CS.velasPorDefecto(sd) === 'diario' && CS.velasPorDefecto(ss) === 'semanal' && CS.velasPorDefecto(sn) === null && CS.temporalidadDeEstrategia(sn) === 'diario' && CS.velasPorDefecto({}) === 'diario',
    'velas por defecto: diaria, semanal, o ninguna (y sin ellas se sigue calculando en diarias)')
  const tp = B.textoPastillaVelas
  ok(tp(null, 'semanal').texto === 'Semanales' && tp(null, 'semanal').clase === 'suya' && tp('diario', 'semanal').texto === 'Diarias · la suya: semanales' && tp('diario', 'semanal').clase === 'otra'
    && tp(null, null).texto === 'Sin velas por defecto' && tp('diario', null).texto === 'Diarias · sin velas por defecto' && tp('diario', null).clase === 'ninguna',
    'la pastilla: gris con las suyas, ámbar con otras («Diarias · la suya: semanales»), punteada sin velas por defecto')
  ok(/data-pastilla-velas="ninguna"/.test(RDS.renderToString(React.createElement(B.PastillaVelas, { porDefecto: null }))), 'la pastilla sin velas por defecto se pinta con su clase')
  const hn = html({ valor: 'diario', porDefecto: null, nombre: 'X' })
  ok(cuenta(hn, /data-por-defecto=""/g) === 0 && /data-velas="diario"[^>]*data-elegida="suya"/.test(hn), 'sin velas por defecto: ninguna ★ y la elegida en azul')
  const ed = require('fs').readFileSync(R + '/components/BuilderEditor.js', 'utf8'), pa = require('fs').readFileSync(R + '/components/BuilderPanel.js', 'utf8')
  ok(/<SelectorVelasDefecto valor=\{valores\.sinVelas === true \? null : intervalo\}/.test(ed) && /intervalo: 'diario', sinVelas: true/.test(ed) && !/aria-label="Velas"/.test(ed), 'el creador elige las velas por defecto con la fila del gráfico + «Sin velas por defecto» (guarda sinVelas y calcula en diarias)')
  { const hs = RDS.renderToString(React.createElement(B.SelectorVelasDefecto, { valor: 'semanal' })), hn2 = RDS.renderToString(React.createElement(B.SelectorVelasDefecto, { valor: null }))
    ok(/data-velas="semanal"[^>]*data-elegida="suya"/.test(hs) && /data-sin-velas="no"/.test(hs) && cuenta(hs, /data-por-defecto=""/g) === 0 && !/data-elegida/.test(hn2) && /data-sin-velas="si"/.test(hn2) && cuenta(hs, /disabled=""/g) === 4,
      'el selector del creador: 6 velas (4 aún apagadas) sin ★; «Sin velas por defecto» se enciende cuando no tiene') }
  ok(/var\(--bd-texto, #d1d4dc\)/.test(html({ valor: 'diario' })) && /var\(--bd-texto/.test(RDS.renderToString(React.createElement(B.PastillaVelas, { porDefecto: 'diario' }))), 'fila y pastilla siguen el tono del Builder (se leen en el claro)')
  ok(/\['Velas', AYUDA_MI_TRABAJO\.velas\]/.test(pa) && /<PastillaVelas porDefecto=\{velasPorDefecto\(f\.estrategia\)\}\/>/.test(pa), 'la lista de Estrategias tiene la columna «Velas» con la pastilla')
  ok(/if\(_v\) setEstrategiaIntervalo\(_v\)/.test(idx), 'al elegir una estrategia sin velas por defecto, el gráfico se queda con las suyas')
  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
