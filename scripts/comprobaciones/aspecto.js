// scripts/comprobaciones/aspecto.js — 🎨 «Cómo se ve en el gráfico» y la retirada de «Backtest de un valor» (docs/builder.md §448). Las corre comunes.sh.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso'), fs = require('fs')
let fallos = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const A = require(R + '/components/AspectoEstrategia.js'), React = require('react'), cliente = require('react-dom/client')
  const m = (v) => A.MARCAS.map(x => A.encendida(x, A.leeVisuals(v)) ? 1 : 0).join('')
  ok(m(null) === '1111001' && m('{"lines":false,"emaCrossUp":true}') === '0111101' && m('roto{') === '1111001', 'lo de siempre: todo menos los cruces; se respeta lo guardado, y algo ilegible cuenta como lo de siempre')
  const guardado = []; let cerrada = 0, falla = false
  const monta = (e) => D.monta(React.createElement(A.default, { estrategia: { id: 'e', name: 'Mía', color: '#112233', ...e }, onCerrar: () => cerrada++, onGuardar: async c => { if (falla) throw new Error('caída'); guardado.push(c) } }), cliente)
  const v = monta({}), at = (a, x) => v.raiz.conAtributo(a, x); await D.hasta(() => at('data-marca').length === 7)
  const cambia = (n, valor) => { const p = D.propsDe(n); p.onChange({ target: { value: valor }, currentTarget: n }) }
  ok(D.propsDe(at('data-guardar-aspecto')[0]).disabled === true, 'sin cambios, no hay nada que guardar')
  cambia(at('data-color', 'arrows')[0], '#ff0000'); await D.espera(40); cambia(at('data-forma', 'arrows')[0], 'circle'); await D.espera(40)
  falla = true; D.pulsa(at('data-guardar-aspecto')[0]); await D.hasta(() => /caída/.test(v.raiz.textContent)); ok(!cerrada && !guardado.length, 'si la base falla, lo dice y no se cierra')
  falla = false; D.pulsa(at('data-guardar-aspecto')[0]); await D.hasta(() => cerrada)
  ok(JSON.stringify(guardado) === JSON.stringify([{ visuals: '{"arrowsColor":"#ff0000","arrowsShape":"circle"}' }]), 'guarda solo lo que cambia: ni el color de la estrategia ni las demás marcas'); v.quita()
  const w = monta({ visuals: '{"lines":false}' }); await D.hasta(() => w.raiz.conAtributo('data-de-fabrica').length); cambia(w.raiz.conAtributo('data-color', 'estrategia')[0], '#445566'); await D.espera(40); D.pulsa(w.raiz.conAtributo('data-de-fabrica')[0]); await D.espera(40); D.pulsa(w.raiz.conAtributo('data-guardar-aspecto')[0]); await D.hasta(() => guardado.length === 2)
  ok(JSON.stringify(guardado[1]) === '{"color":"#445566","visuals":null}', '«El de siempre» quita los marcadores guardados; el color, aparte'); w.quita()
  // Las secciones retiradas
  const ix = fs.readFileSync(R + '/pages/index.js', 'utf8')
  ok(!/'config'/.test(ix) && !/StrategyManager|StrategyEditorPanel|StrategiesManager/.test(ix), 'sin restos de «Backtest de un valor» en la página')
  ok(!/'optimiza'|id:'editor'|sidePanel==='editor'|OptimizacionPanel|EditorPanel|pruebaParams/.test(ix) && !['components/OptimizacionPanel.js', 'components/EditorPanel.js', 'pages/api/optimiza.js', 'lib/optimizacion.js'].some(f => fs.existsSync(R + '/' + f)), '§450: ni de la Optimización antigua ni del Editor')
  ok(!/Editor clásico<|abreClasico/.test(fs.readFileSync(R + '/components/BuilderEditor.js', 'utf8')), '§450: el creador ya no enlaza al Editor clásico')
  console.log(fallos ? `aspecto: ${fallos} FALLOS` : 'aspecto: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
