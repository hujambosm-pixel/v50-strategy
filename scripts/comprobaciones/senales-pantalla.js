// scripts/comprobaciones/senales-pantalla.js — §368: «Señales de la Watchlist», guardado y pantalla (lib/senales/guardadas.js y
// components/SenalesWatchlist.js), montados con el DOM falso. Las corre comunes.sh. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require('react'), RDC = require('react-dom/client')
  const G = require(R + '/lib/senales/guardadas.js'), SW = require(R + '/components/SenalesWatchlist.js')
  const sma = { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 200 } }
  const nueva = { id: 'n1', name: 'Sobre su SMA 200', type: 'senal', active: true, params: { nombre: 'x', color: '#ffd166', velas: 'diarias', parpadea: 2, listas: null, avisar: false, fuente: { filas: [{ quien: 'valor', velas: 'diarias', si: sma }] } } }
  const vieja = { id: 'v1', name: 'Cruce alcista EMA 10/11', type: 'ema_cross_up', active: true, params: { color: '#00e5a0', ma_fast: 10, ma_slow: 11, blinkCandles: 3 } }
  const sinEq = { id: 'v2', name: 'Pérdida 10%', type: 'price_below_ma', active: false, params: { ma_type: 'MAX', ma_period: 52 } }

  // 1) Las filas de la tabla «conditions» → señales (las viejas, convertidas al leer; sin tocar la base)
  const sN = G.senalDeFila(nueva), sV = G.senalDeFila(vieja)
  ok(sN.nombre === 'Sobre su SMA 200' && sN.id === 'n1' && sN.activa && !sN.vieja && sN.parpadea === 2, 'una señal guardada se lee con su nombre, id y parpadeo')
  ok(sV.vieja && sV.fuente.filas[0].si.c === 'mediaVsMedia' && sV.color === '#00e5a0' && sV.parpadea === 3, 'una condición vieja se lee ya convertida (EMA 10 encima de la EMA 11, su color y parpadeo)')
  ok(G.senalDeFila(sinEq) === null, 'la que no tiene equivalente («Pérdida 10%») no sale')
  const f = G.filaDeSenal(sV)
  ok(f.type === 'senal' && f.name === 'Cruce alcista EMA 10/11' && f.active === true && !('id' in f.params) && !('vieja' in f.params), 'al guardar una vieja, su fila pasa a «senal» con la señal en params')

  // 2) Lo que esperan los puntos de siempre
  const est = SW.comoEstado({ AAPL: { n1: { hace: 4, fecha: '2026-12-04' }, v1: null }, MSFT: { n1: { error: 'sin velas' } } })
  ok(est.AAPL.n1.active === true && est.AAPL.n1.bars === 4 && est.AAPL.v1.active === false && est.MSFT.n1.active === null, 'comoEstado: hace 4 → punto con 4; null → puntito gris; error → sin dato')
  ok(SW.comoCondiciones([sN])[0].params.blinkCandles === 2 && SW.comoCondiciones([sN])[0].params.color === '#ffd166', 'comoCondiciones: color y parpadeo de la señal')
  ok(SW.cuantosCumplen({ A: { n1: { hace: 0 } }, B: { n1: null }, C: { n1: { hace: 7 } } }, 'n1') === 2, 'cuántos valores la cumplen')

  // 3) El cálculo: de 10 en 10, en memoria (no se vuelve a pedir lo mismo) y respetando «en qué listas»
  const filas = [nueva, vieja, sinEq]
  const ctx = { url: 'https://arnes.invalid', headers: {}, fetch: async () => ({ ok: true, json: async () => filas }) }
  const pedidos = []
  const pide = async (ss, syms) => { pedidos.push(syms.slice()); return Object.fromEntries(syms.map((s, k) => [s, { n1: k % 2 ? null : { hace: k, fecha: 'f' }, v1: { hace: 1, fecha: 'g' } }])) }
  const SIMS = Array.from({ length: 12 }, (_, i) => 'S' + i)
  let ultimo = null
  const Prueba = (p) => { ultimo = SW.useSenalesWatchlist({ ctx, simbolos: p.simbolos, listaDe: (s) => (s === 'S0' ? ['7'] : ['3']), pide }); return null }
  const m = D.monta(React.createElement(Prueba, { simbolos: SIMS }), RDC)
  for (let k = 0; k < 100 && !(ultimo?.estados?.S11?.n1 !== undefined); k++) await D.espera(10)
  ok(ultimo.senales.length === 2 && pedidos.length === 2 && pedidos[0].length === 10 && pedidos[1].length === 2, `2 señales (la sin equivalente no); 12 valores pedidos en 2 tandas de 10 y 2 (${pedidos.map(p => p.length)})`)
  ok(ultimo.estados.S0.n1.hace === 0 && ultimo.estados.S1.n1 === null && ultimo.estados.S0.v1.hace === 1, 'los resultados llegan por valor y señal')
  ok(ultimo.progreso === null, 'al acabar, sin «⟳»')
  m.quita()
  pedidos.length = 0
  const m2 = D.monta(React.createElement(Prueba, { simbolos: SIMS.slice(0, 3) }), RDC)
  for (let k = 0; k < 50 && !ultimo?.senales?.length; k++) await D.espera(10)
  await D.espera(30)
  ok(pedidos.length === 0 && ultimo.estados.S2.n1.hace === 2, 'lo ya calculado no se vuelve a pedir (memoria)')
  m2.quita()
  SW.olvidaSenales()
  filas[0] = { ...nueva, params: { ...nueva.params, listas: ['7'] } }
  ultimo = null
  const m3 = D.monta(React.createElement(Prueba, { simbolos: ['S0', 'S1'] }), RDC)
  for (let k = 0; k < 100 && !(ultimo?.estados?.S0?.v1 && ultimo?.estados?.S1?.v1); k++) await D.espera(10)
  ok(ultimo.estados.S0.n1 !== undefined && ultimo.estados.S1.n1 === undefined && ultimo.estados.S1.v1, 'una señal «solo en la lista 7» sale en S0 (de esa lista) y no en S1')
  m3.quita()
  filas[0] = nueva

  // 4) Las pastillas
  let filtro = 'x', nuevaPedida = false, editada = null, ajustes = false
  const p = D.monta(React.createElement(SW.PastillasSenales, { senales: [sN, sV], estados: { A: { n1: { hace: 0 }, v1: null }, B: { n1: { hace: 3 }, v1: { hace: 1 } } }, filtro: null, onFiltro: (v) => { filtro = v }, onNueva: () => { nuevaPedida = true }, onEditar: (x) => { editada = x }, onAjustes: () => { ajustes = true } }), RDC)
  await D.espera(20)
  const pas = (id) => p.raiz.busca(n => n.getAttribute('data-pastilla') === id)
  ok(pas('n1').textContent.includes('Sobre su SMA 200 · 2') && pas('v1').textContent.includes('· 1'), 'una pastilla por señal con cuántos la cumplen (2 y 1)')
  D.pulsa(pas('n1')); D.pulsa(p.raiz.busca(n => n.hasAttribute('data-nueva-senal'))); await D.espera(10)
  ok(filtro === 'n1' && nuevaPedida, 'pulsar una pastilla filtra por ella; «＋ Señal» pide la ventana')
  filtro = 'x'; D.pulsa(p.raiz.busca(n => n.getAttribute('data-editar-pastilla') === 'v1')); D.pulsa(p.raiz.busca(n => n.hasAttribute('data-ajustes-senales'))); await D.espera(10)
  ok(editada?.id === 'v1' && filtro === 'x' && ajustes && p.raiz.textContent.startsWith('SEÑALES'), '§372: el ✎ de una pastilla abre esa señal (sin filtrar) y el ⚙ de «SEÑALES» pide la lista')
  p.quita()

  // 5) La ventana «Nueva señal»
  let guardada = null
  const estrategias = [{ id: 23, name: 'Sigue la tendencia', definition: { entrada: {} }, params: {} }, { id: 24, name: 'Cruce semanal', definition: { entrada: {} }, params: { intervalo: 'semanal' } }]
  const v = D.monta(React.createElement(SW.VentanaSenal, { ejemplo: 'MSFT', estrategias, listas: [{ id: 7, name: 'Tecnología' }], onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC)
  await D.espera(20)
  const q = (a, val) => v.raiz.busca(n => n.getAttribute(a) != null && (val == null || n.getAttribute(a) === String(val)))
  const guardar = () => q('data-guardar-senal')
  ok(D.propsDe(guardar()).disabled === true && q('data-errores-senal').textContent.includes('nombre'), 'vacía: no se puede guardar y dice qué falta')
  D.escribe(q('data-nombre-senal'), 'Mi señal'); await D.espera(10)
  ok(D.propsDe(guardar()).disabled === true && /condiciones/.test(q('data-errores-senal').textContent), 'con nombre pero sin condiciones: aún no')
  D.pulsa(q('data-tipo-senal', 'estrategia')); await D.espera(10)
  const caja = q('data-buscar', 'estrategia-senal')
  ok(!!caja && !v.raiz.busca(n => n.tagName === 'SELECT' && n.getAttribute('data-estrategia-senal') != null), '§399: la estrategia se elige con buscador (no con un desplegable largo)')
  D.propsDe(caja).onClick(); await D.espera(10)
  D.escribe(caja, 'semanal'); await D.espera(10)
  D.propsDe(caja).onKeyDown({ key: 'Enter', preventDefault() {} }); await D.espera(10)
  ok(q('data-fila', 'velas-senal') && q('data-velas', 'semanal').getAttribute('data-elegida') === 'suya' && q('data-velas', 'semanal').getAttribute('data-por-defecto') === '', '§399: con una estrategia semanal salen sus velas (W, con ★)')
  D.pulsa(q('data-velas', 'diario')); await D.espera(10)
  ok(q('data-velas', 'diario').getAttribute('data-elegida') === 'otra', '§399: y se pueden cambiar a diarias (D en ámbar: no son las suyas)')
  D.propsDe(caja).onClick(); await D.espera(10)
  D.escribe(caja, 'tendencia'); await D.espera(10)
  D.propsDe(caja).onKeyDown({ key: 'Enter', preventDefault() {} }); await D.espera(10)
  ok(q('data-velas', 'diario').getAttribute('data-elegida') === 'suya', '§399: al elegir otra estrategia (diaria) vuelven sus velas: D')
  D.propsDe(q('data-listas-senal')).onChange({ target: { value: '7' } }); await D.espera(10)
  D.pulsa(q('data-color-senal', '#ff7eb3')); await D.espera(10)
  ok(q('data-asi-se-lee-senal').textContent.includes('en la lista «Tecnología»') && q('data-asi-se-lee-senal').textContent.includes('«Sigue la tendencia»'), '«Así se lee» con la lista y la estrategia: ' + q('data-asi-se-lee-senal').textContent)
  // La estrategia inventada no tiene una definición válida: la validación lo dice y no deja guardar.
  ok(D.propsDe(guardar()).disabled === true && /estrategia/i.test(q('data-errores-senal').textContent), 'una estrategia que no es válida no se puede guardar: ' + q('data-errores-senal').textContent)
  v.quita()
  const v2 = D.monta(React.createElement(SW.VentanaSenal, { inicial: sN, ejemplo: 'MSFT', onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC)
  await D.espera(20)
  const q2 = (a) => v2.raiz.busca(n => n.getAttribute(a) != null)
  const opts = v2.raiz.todos(n => n.tagName === "OPTION")
  const textoOpts = (opts.length ? opts.map(o => o.textContent) : [v2.raiz.textContent]).join('|')
  ok(textoOpts.includes('Cada valor de la lista') && !/>MSFT</.test(textoOpts) && !opts.some(o => o.textContent === 'MSFT'), '§371: el desplegable dice «Cada valor de la lista», no el símbolo de ejemplo')
  D.pulsa(q2('data-guardar-senal')); await D.espera(20)
  ok(guardada && guardada.id === 'n1' && guardada.fuente.filas[0].quien === 'valor' && guardada.parpadea === 2, 'cambiar una señal guardada: se guarda con su id y «valor» en sus filas (no MSFT)')
  v2.quita()

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
