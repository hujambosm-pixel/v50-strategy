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

  // Los botones con color y lo que lleva la barra de la app.
  const bi = RDS.renderToString(React.createElement(B.BotonBarra, { tipo: 'ind', onClick() {} }, 'Indicadores'))
  ok(/Indicadores/.test(bi) && /#c9a7ff/.test(bi), '«Indicadores» en morado')
  const idx = require('fs').readFileSync(R + '/pages/index.js', 'utf8')
  ok(idx.split('<FilaVelas valor={estrategiaIntervalo} porDefecto={temporalidadEstrategia}').length - 1 === 2, 'las dos barras de arriba (normal y pantalla completa) llevan la fila de velas con la ★ de la estrategia activa')
  ok(idx.split('<BotonBarra tipo="ind"').length - 1 === 2 && idx.split('<BotonBarra tipo="ale"').length - 1 === 2 && !idx.includes('📈 Indicadores\n'), 'y «Indicadores» y «Alerta» con color (fuera «📈 Indicadores»)')
  ok(!idx.includes('{/* Timeframe activo (D/W) — clic alterna'), 'fuera el distintivo D/W de la derecha (ahora es la fila de velas)')
  ok(/velas:\{ valor:senalReplay\.velas\|\|def, porDefecto:def/.test(idx), 'en el Replay, la estrategia de la señal lleva su fila de velas («calcular con»), con la ★ en las suyas')

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
