// scripts/comprobaciones/oportunidades-pantalla.js — §352: la pestaña «Oportunidades» del screener (components/ScreenerOportunidades.js
// dentro de components/ScreenerPanel.js), con empresas INVENTADAS y una petición falsa. No usa la red ni la base. Termina en 0 si todo va bien.
//
// Vista: ROCE ≥ 25 %. Pasan AAA, AAB, AAC y AAD; DDD no (ROCE 10): no se pide. La petición falsa da:
//   AAA: base que ROMPE hoy (entrada 108, stop 100, riesgo 7,41 %) y taza A PUNTO (orden 98, stop 92, riesgo 6,12 %);
//   AAB: base a punto (orden 50, stop 47,50, riesgo 5 %); AAC: base a punto con riesgo 0,8 % (OPA) → quitada; AAD: «sin velas».
// Se espera: «Han roto hoy (1)» con AAA; «A punto… (2)» con AAB (5 %) y luego AAA (6,12 %); «1 quitado…» que al pulsar enseña AAC con
// su motivo; «1 sin precios»; con lo calculado, no se vuelve a pedir. §353: sin «Sin validar»; las puntuaciones a mano; pasar el ratón por
// una fila enseña la vista previa con el gráfico anotado; pulsarla abre la ficha (entrada, stop, pastillas, comprobaciones, «Por qué sale»)
// y sus botones llaman a la alerta (en la entrada) y a la Watchlist; «Ver sus cifras ›» abre el cajón; ✕ la cierra.
const { preparaEsm } = require('../guardian/cargaEsm')
const D = require('./domFalso')
let fallos = 0, n = 0
const ok = (c, msg) => { n++; console.log(`${c ? 'OK  ' : 'MAL '} ${msg}`); if (!c) fallos++ }
const hasta = async (cond, max = 20000) => { const t0 = Date.now(); do { await D.espera(5); try { if (cond()) { await D.espera(5); return true } } catch (_) {} } while (Date.now() - t0 < max); return false }

;(async () => {
  D.pon()
  await preparaEsm()
  const React = require('react'), { renderToString } = require('react-dom/server'), RDC = require('react-dom/client')
  const P = require('../../components/ScreenerPanel').default
  const { pestanaDe } = require('../../components/ScreenerPanel')
  const { vistaNueva } = require('../../lib/screener/vista')
  const { textoDetalle, listasDe, anotaDe, cuantasVelas, porQueSale } = require('../../components/ScreenerOportunidades')
  const { puntuaciones } = require('../../lib/screener/puntuaciones')
  const { anadirAWatchlist } = require('../../lib/screener/lista')
  const emp = (simbolo, roce) => ({ simbolo, nombre: simbolo + ' Inc', sector: 'Tecnología', en_sp500: true, en_ndx: false, en_listas: false, precio: 10, piezas: {}, m: { roce } })
  const E = [emp('AAA', 30), emp('AAB', 40), emp('AAC', 26), emp('AAD', 50), emp('DDD', 10)]
  const v = vistaNueva({ on: ['roce'] })
  const caja = (n, techo, suelo) => ({ n, desde: '2026-11-20', hasta: '2026-12-04', techo, suelo })
  const R = {
    AAA: { ultima: '2026-12-07', oportunidades: [
      { setup: 'base', lista: 'rompe', entrada: 108, stop: 100, riesgo: 8 / 108, hueco: false, volRel: 1.2, vol: { ruptura: 1.2, sequia: 0.8, ud: 1.1 }, caja: caja(10, 108, 100), quitado: null },
      { setup: 'taza', lista: 'aPunto', entrada: 98, stop: 92, riesgo: 6 / 98, caja: caja(6, 98, 92), taza: { borde: 100, fondo: 68 }, quitado: null }] },
    AAB: { ultima: '2026-12-07', oportunidades: [{ setup: 'base', lista: 'aPunto', entrada: 50, stop: 47.5, riesgo: 0.05, caja: caja(12, 50, 47.5), vol: { ruptura: null, sequia: 0.7, ud: 1.3 }, quitado: null }] },
    AAC: { ultima: '2026-12-07', oportunidades: [{ setup: 'base', lista: 'aPunto', entrada: 50, stop: 49.6, riesgo: 0.008, caja: caja(20, 50, 49.6), quitado: 'riesgo' }] },
    AAD: { oportunidades: null, error: 'sin velas' },
  }
  const pedidas = []
  const falsa = async (simbolos) => { pedidas.push(simbolos); return { resultados: simbolos.map(s => ({ simbolo: s, ...R[s] })) } }

  // Textos de la columna «Detalle»
  ok(textoDetalle(R.AAA.oportunidades[0]) === 'caja de 10 velas' && textoDetalle(R.AAA.oportunidades[1]) === 'asa de 6 velas · taza −32 %'
    && textoDetalle({ setup: 'pivote', lista: 'rompe', hueco: 0.041, volRel: 3.2 }) === 'hueco +4,1 %', 'textos de «Detalle»: caja, asa y taza, hueco del pivote (el volumen va en su columna)')
  const L = listasDe(E.slice(0, 4), new Map(Object.entries(R)))
  ok(L.rompe.length === 1 && L.aPunto.map(x => x.simbolo).join() === 'AAB,AAA' && L.quitados.map(x => x.simbolo).join() === 'AAC' && L.sinPrecios.length === 1 && L.ultima === '2026-12-07', 'listasDe: 1 rompe, 2 a punto (por riesgo), 1 quitado, 1 sin precios')

  // §353/§354 · Puntuaciones a mano: ROCE 24 (80), ROE 30 (100), sin intereses (100), deuda neta negativa (100) → Calidad 95; ventas 5 años
  // +50 % (50) y crecimiento esperado 10 % (40) → Crecimiento 45; Momento 90; a un 5 % del máximo → Ruptura 80; volumen: ruptura ×1,5 (50),
  // caja ×0,9 (50), U/D 1,15 (50) → Volumen 50; riesgo 7,4 % → 100 − 9 × 5,4 = 51,4 → 51. Posición (95 + 45 + 90) ÷ 3 = 76,7 → 77;
  // Entrada (80 + 50 + 51,4 + 90) ÷ 4 = 67,85 → 68.
  const eP = { m: { roce: 24, roe: 30, sinIntereses: true, deudaNeta: -5, ventas5: 50, crecEsperado: 10 }, t: { frPct: 90, dist52: 5, rvol: 1.5 } }
  const pu = puntuaciones(eP, 0.074, { ruptura: 1.5, sequia: 0.9, ud: 1.15 })
  ok(pu.calidad === 95 && pu.crecimiento === 45 && pu.momento === 90 && pu.ruptura === 80 && pu.volumen === 50 && pu.riesgo === 51 && pu.posicion === 77 && pu.entrada === 68, `puntuaciones a mano (${JSON.stringify(pu, (k, v) => k === 'cuentas' ? undefined : v)})`)
  ok(pu.cuentas.riesgo === 'riesgo 7,4 % → 100 − 9 × (7,4 − 2) = 51' && pu.cuentas.calidad.startsWith('ROCE 24 % → 80') && pu.cuentas.volumen === 'el día de la ruptura ×1,5 → 50 · en la caja ×0,9 de lo normal → 50 · días que suben ÷ días que bajan ×1,2 → 50', `cuentas de las pastillas (${pu.cuentas.volumen})`)
  ok(puntuaciones(eP, 0.074).volumen === null && puntuaciones(eP, 0.074).entrada === 74, 'sin volumen: «—» y la entrada con las otras tres ((80 + 51,4 + 90) ÷ 3 = 73,8 → 74)')
  const pv = puntuaciones({ m: { roce: 24 }, t: {} }, 0.02)
  ok(pv.calidad === null && pv.crecimiento === null && pv.riesgo === 100 && pv.entrada === 100 && puntuaciones({ m: {}, t: {} }, 0.15).riesgo === 0, 'con un solo dato de calidad, «—»; riesgo 2 % = 100, 15 % = 0')
  const an = anotaDe(R.AAA.oportunidades[1])
  ok(an.cajas[0].techo === 98 && an.cajas[0].texto === 'Asa' && an.taza.borde === 100 && an.niveles.map(x => x.texto).join() === 'Orden 98,00,Stop 92,00', 'anotaciones de la taza: asa, «U» y rayas')
  ok(!anotaDe({ setup: 'pivote', lista: 'rompe', entrada: 109, stop: 103 }).cajas && anotaDe({ setup: 'pivote', lista: 'rompe', entrada: 109, stop: 103 }).niveles[0].texto === 'Entrada 109,00', 'pivote: solo las rayas')
  ok(porQueSale(R.AAA.oportunidades[0]).includes('Hoy ha superado una caja estrecha de 10 velas entre 100,00 y 108,00') && porQueSale(R.AAA.oportunidades[0]).endsWith('(108,00 − 100,00) ÷ 108,00 = 7,4 % de riesgo.'), '«Por qué sale» de la base, con la cuenta')
  const dia = (k) => new Date(Date.UTC(2026, 3, 1) + k * 864e5).toISOString().slice(0, 10)
  const VELAS = Array.from({ length: 300 }, (_, k) => ({ date: dia(k), open: 100, high: 101, low: 99, close: 100, volume: 1e6 }))
  ok(cuantasVelas(VELAS, { caja: { desde: dia(250) } }) === 126 && cuantasVelas(VELAS, { taza: { fechaBorde: dia(100) }, caja: { desde: dia(280) } }) === 225 && cuantasVelas(VELAS, { taza: { fechaBorde: dia(5) } }) === 260, 'velas de la ficha: 126 como poco, desde 25 antes del borde, 260 como mucho')
  // anadirAWatchlist con un fetch falso: si ya está, no se toca; si no, se añade al grupo «Screener».
  const llamadas = []
  const ff = (lista) => async (u, op = {}) => { llamadas.push([op.method || 'GET', u, op.body]); return { ok: true, status: 200, json: async () => op.method === 'POST' ? [{ id: 9 }] : lista } }
  const ya = await anadirAWatchlist({ url: 'U', headers: {}, fetch: ff([{ id: 3, symbol: 'AAA' }]) }, { simbolo: 'aaa', nombre: 'A' })
  const nuevo = await anadirAWatchlist({ url: 'U', headers: {}, fetch: ff([]) }, { simbolo: 'BBB', nombre: 'B Inc' })
  ok(ya.ya === true && nuevo.ya === false && nuevo.id === 9 && llamadas.filter(x => x[0] === 'POST').length === 1 && JSON.parse(llamadas.find(x => x[0] === 'POST')[2])[0].group_name === 'Screener', 'Watchlist: si ya está, no se toca; si no, se añade al grupo «Screener»')

  // Sin montar, con lo ya calculado: la pestaña y las tablas
  const h = renderToString(React.createElement(P, { inicial: { empresas: E, vistas: [pestanaDe({ id: 1, nombre: 'V', vista: v })], resultados: 'oportunidades', oportunidades: R } })).split('<!-- -->').join('')
  ok(h.includes('data-resultados="oportunidades"') && h.includes('data-oportunidades'), 'pestaña «Oportunidades» y su contenido')
  ok(h.includes('Han roto hoy (1)') && h.includes('A punto: pon la orden para mañana (2)'), 'títulos con su número')
  ok(h.includes('1 quitado · 1 posible OPA') && !h.includes('data-sin-validar') && !h.includes('Sin validar') && h.includes('1 sin precios'), 'línea de quitados y «1 sin precios»; ya no sale «Sin validar»')

  // Montada, con la petición falsa
  const alertas = [], wls = [], irA = []; let releidas = 0
  const velasAAA = Array.from({ length: 140 }, (_, k) => ({ date: new Date(Date.UTC(2026, 6, 1) + k * 864e5).toISOString().slice(0, 10), open: 95, high: 98, low: 92, close: 95, volume: 1e6 }))
  velasAAA[velasAAA.length - 1].close = 100
  const leeVelas = async (s) => s === 'AAA' ? velasAAA : []
  R.AAA.oportunidades[1].taza = { borde: 100, fondo: 68, fechaBorde: velasAAA[20].date, fechaFondo: velasAAA[60].date }
  R.AAA.oportunidades[1].caja = { n: 6, desde: velasAAA[130].date, hasta: velasAAA[139].date, techo: 98, suelo: 92 }
  const m = D.monta(React.createElement(P, { inicial: { empresas: E, vistas: [pestanaDe({ id: 1, nombre: 'V', vista: v })], resultados: 'oportunidades', leeVelas }, pideOportunidades: falsa,
    creaAlerta: async (o, ult) => { alertas.push([o, ult]); return {} }, anadeWatchlist: async (sy) => { wls.push(sy); return { ya: false } }, onListaGuardada: () => { releidas++ }, onIrAValor: (sy, pn) => irA.push(sy + ':' + pn) }), RDC)
  const uno = (k, x) => m.raiz.conAtributo(k, x)[0]
  await hasta(() => !m.raiz.conAtributo('data-opor-estado')[0]?.textContent.includes('Calculando') && m.raiz.conAtributo('data-fila', 'AAB').length > 0)
  ok(pedidas.length === 1 && pedidas[0].join() === 'AAA,AAB,AAC,AAD', `se piden solo los 4 que pasan la vista (${JSON.stringify(pedidas)})`)
  const rompe = uno('data-lista-opor', 'rompe'), aPunto = uno('data-lista-opor', 'aPunto')
  ok(rompe.conAtributo('data-fila').map(x => x.getAttribute('data-fila')).join() === 'AAA', '«Han roto hoy»: AAA')
  ok(aPunto.conAtributo('data-fila').map(x => x.getAttribute('data-fila')).join() === 'AAB,AAA', '«A punto»: AAB (5 %) y luego AAA (6,12 %)')
  const vAAA = rompe.conAtributo('data-celda', 'volumen')[0], vAAB = aPunto.conAtributo('data-celda', 'volumen')[0]
  ok(vAAA.textContent === '×1,2' && vAAA.getAttribute('title').includes('Días que suben ÷ días que bajan (50 sesiones): 1,10') && vAAB.textContent === 'caja ×0,7', `columna «Volumen»: ×1,2 en la ruptura y «caja ×0,7» a punto (${vAAA.textContent}, ${vAAB.textContent})`)
  // §360: filtros por patrón. Sin filtros: «Base ajustada 2 de 3» (AAC, OPA, se quita) y «⚙» sin número.
  ok(!uno('data-solo-volumen') && uno('data-patron-cuenta', 'base').textContent === '2 de 3' && uno('data-patron-filtros', 'base').textContent === '⚙' && !uno('data-panel-opor'), `fila de patrones: base «${uno('data-patron-cuenta', 'base')?.textContent}» «${uno('data-patron-filtros', 'base')?.textContent}» ${!!uno('data-panel-opor')}`)
  D.pulsa(uno('data-patron-filtros', 'base')); await hasta(() => uno('data-panel-opor', 'base'))
  ok(uno('data-panel-opor', 'base').conAtributo('data-filtro-opor').length === 6, 'el ⚙ de la base abre su panel con los 6 filtros')
  D.propsDe(uno('data-filtro-casilla', 'vol')).onChange({ target: { checked: true } }); await hasta(() => uno('data-patron-filtros', 'base').textContent === '⚙ 1')
  ok(uno('data-lista-opor', 'rompe').conAtributo('data-fila').length === 0 && uno('data-lista-opor', 'aPunto').conAtributo('data-fila').length === 2 && uno('data-patron-cuenta', 'base').textContent === '1 de 3', 'volumen al romper ≥ ×1,5: AAA (×1,2) sale de «Han roto hoy»; «A punto» no cambia')
  ok(uno('data-ver-quitados').textContent.startsWith('2 quitados · 1 posible OPA · 1 sin volumen al romper'), `línea de quitados: «${uno('data-ver-quitados').textContent}»`)
  D.pulsa(uno('data-ver-quitados')); await hasta(() => uno('data-quitados'))
  ok(uno('data-quitado', 'AAA')?.textContent.includes('volumen al romper ×1,2 (pides ×1,5 o más)'), 'AAA quitado con su motivo')
  D.pulsa(uno('data-ver-quitados')); await hasta(() => !uno('data-quitados'))
  D.propsDe(uno('data-filtro-valor', 'vol')).onChange({ target: { value: '1.1' } }); await hasta(() => uno('data-lista-opor', 'rompe').conAtributo('data-fila').length === 1)
  ok(uno('data-lista-opor', 'rompe').conAtributo('data-fila').length === 1, 'con ×1,1, AAA vuelve')
  D.pulsa(uno('data-filtros-recomendados')); await hasta(() => uno('data-patron-filtros', 'base').textContent === '⚙ 3')
  ok(uno('data-patron-filtros', 'base').textContent === '⚙ 3' && String(uno('data-filtro-valor', 'vol').value) === '1.5', `«Cargar los recomendados»: 3 filtros, volumen ×1,5 (${uno('data-patron-filtros', 'base').textContent} ${String(uno('data-filtro-valor', 'vol').value)})`)
  D.pulsa(uno('data-filtros-ninguno')); await hasta(() => uno('data-patron-filtros', 'base').textContent === '⚙' && uno('data-lista-opor', 'rompe').conAtributo('data-fila').length === 1)
  ok(uno('data-patron-cuenta', 'base').textContent === '2 de 3', '«Ninguno»: vuelve todo')
  // §383: pulsar el nombre de un patrón enseña solo ese; pulsar una cabecera ordena.
  const filasDe = (t) => uno('data-lista-opor', t).conAtributo('data-fila').map(x => x.getAttribute('data-fila')).join()
  D.pulsa(uno('data-ver-patron', 'pivote')); await hasta(() => uno('data-patron', 'pivote').getAttribute('data-ver') === '1')
  ok(filasDe('rompe') === '' && filasDe('aPunto') === '' && !!uno('data-ver-todos'), 'pulsar «Pivote episódico»: solo ese patrón (hoy ninguno) y sale «✕ Ver todos»')
  D.pulsa(uno('data-ver-patron', 'base')); await hasta(() => filasDe('aPunto') === 'AAB')
  ok(filasDe('rompe') === 'AAA' && filasDe('aPunto') === 'AAB', `añadir «Base ajustada»: solo las de la base (la de AAA «a punto» es una taza) (${filasDe('rompe')} · ${filasDe('aPunto')})`)
  D.pulsa(uno('data-ver-todos')); await hasta(() => !uno('data-ver-todos'))
  ok(uno('data-patron', 'pivote').getAttribute('data-ver') === '0' && filasDe('aPunto') === 'AAB,AAA', '«✕ Ver todos»: todos otra vez')
  D.pulsa(uno('data-lista-opor', 'aPunto').conAtributo('data-orden-opor', 'riesgo')[0]); await hasta(() => filasDe('aPunto') === 'AAA,AAB')
  ok(filasDe('aPunto') === 'AAA,AAB' && uno('data-orden-opor', 'riesgo').getAttribute('data-on') === 'baja', 'pulsar «Riesgo»: de más a menos (AAA 6,12 %, AAB 5 %) ▼')
  D.pulsa(uno('data-lista-opor', 'aPunto').conAtributo('data-orden-opor', 'riesgo')[0]); await hasta(() => uno('data-orden-opor', 'riesgo').getAttribute('data-on') === 'sube')
  ok(filasDe('aPunto') === 'AAB,AAA', 'otra vez: de menos a más ▲')
  D.pulsa(uno('data-lista-opor', 'aPunto').conAtributo('data-orden-opor', 'riesgo')[0]); await hasta(() => uno('data-orden-opor', 'riesgo').getAttribute('data-on') === '0')
  D.pulsa(uno('data-lista-opor', 'aPunto').conAtributo('data-orden-opor', 'valor')[0]); await hasta(() => filasDe('aPunto') === 'AAA,AAB')
  ok(filasDe('aPunto') === 'AAA,AAB', 'la tercera vuelve al orden de siempre; «Valor» ordena de la A a la Z')
  D.pulsa(uno('data-lista-opor', 'aPunto').conAtributo('data-orden-opor', 'valor')[0]); await hasta(() => filasDe('aPunto') === 'AAB,AAA')
  D.pulsa(uno('data-lista-opor', 'aPunto').conAtributo('data-orden-opor', 'valor')[0]); await hasta(() => uno('data-orden-opor', 'valor').getAttribute('data-on') === '0')
  D.pulsa(uno('data-patron-filtros', 'pivote')); await hasta(() => uno('data-panel-opor', 'pivote'))
  ok(uno('data-panel-opor', 'pivote').conAtributo('data-filtro-opor').length === 4 && !uno('data-filtro-opor', 'vol'), 'el pivote: 4 filtros, sin los de volumen')
  D.pulsa(uno('data-patron-filtros', 'pivote')); await hasta(() => !uno('data-panel-opor'))
  ok(rompe.conAtributo('data-celda', 'entrada')[0].textContent === '108,00' && rompe.conAtributo('data-celda', 'stop')[0].textContent === '100,00' && rompe.conAtributo('data-celda', 'riesgo')[0].textContent === '7,4 %', 'AAA: entrada 108,00, stop 100,00, riesgo 7,4 %')
  ok(uno('data-opor-estado').textContent.startsWith('Mirados 3 valores de la vista · última vela del 07/12/2026'), `estado: «${uno('data-opor-estado').textContent}»`)
  ok(!uno('data-quitados'), 'los quitados empiezan plegados')
  D.pulsa(uno('data-ver-quitados')); await hasta(() => uno('data-quitados'))
  ok(uno('data-quitado', 'AAC')?.textContent.includes('riesgo 0,8 %') && uno('data-quitado', 'AAC').textContent.includes('una OPA'), 'al pulsar: AAC con su riesgo y su motivo')
  // Vista previa, ficha y botones
  const filaAAA = aPunto.conAtributo('data-fila', 'AAA')[0]
  D.propsDe(filaAAA).onMouseEnter({ clientX: 100, clientY: 100 }); await hasta(() => uno('data-vista-previa', 'AAA')?.conAtributo('data-anota-taza').length)
  ok(!!uno('data-vista-previa', 'AAA')?.conAtributo('data-anota-taza')[0] && uno('data-vista-previa', 'AAA').conAtributo('data-anota-nivel').length === 2, 'al pasar el ratón: vista previa con la «U» de la taza y las rayas de orden y stop')
  D.propsDe(filaAAA).onMouseLeave(); await D.espera(20)
  ok(!uno('data-vista-previa'), 'al salir, se va')
  D.pulsa(filaAAA); await hasta(() => uno('data-ficha-opor', 'AAA'))
  const fi = uno('data-ficha-opor', 'AAA')
  ok(fi && fi.conAtributo('data-ficha-entrada')[0].textContent === '98,00' && fi.conAtributo('data-ficha-stop')[0].textContent === '92,00' && fi.conAtributo('data-pastilla').length === 8 && fi.conAtributo('data-comprobacion').length === 6 && fi.conAtributo('data-anota-caja').length === 1, 'pulsar: la ficha con orden 98,00, stop 92,00, 8 pastillas (con Volumen), 6 comprobaciones y el gráfico anotado')
  ok(fi.conAtributo('data-por-que')[0].textContent.includes('hace un asa de 6 velas entre 92,00 y 98,00'), '«Por qué sale» de la taza')
  D.pulsa(fi.conAtributo('data-boton-ficha', 'alerta')[0]); await hasta(() => uno('data-hecho-ficha')?.textContent.startsWith('✓'))
  ok(alertas.length === 1 && alertas[0][0].simbolo === 'AAA' && alertas[0][0].entrada === 98 && alertas[0][1] === 100 && uno('data-hecho-ficha').textContent === '✓ Alerta creada: avisa cuando toque 98,00', 'botón de alerta: en la entrada, con el último cierre')
  D.pulsa(fi.conAtributo('data-boton-ficha', 'watchlist')[0]); await hasta(() => uno('data-hecho-ficha')?.textContent.includes('Watchlist'))
  ok(wls.join() === 'AAA' && uno('data-hecho-ficha').textContent === '✓ AAA añadido a tu Watchlist (grupo «Screener»)' && releidas === 1, 'botón «＋ Watchlist» (y la app relee la Watchlist)')
  D.pulsa(fi.conAtributo('data-boton-ficha', 'grafico')[0]); await D.espera(10)
  ok(irA.join() === 'AAA:watchlist', '«Abrir en el gráfico» va al gráfico del valor')
  D.pulsa(uno('data-cierra-ficha')); await hasta(() => !uno('data-ficha-opor'))
  ok(!uno('data-ficha-opor'), '✕ Cerrar')
  D.pulsa(aPunto.conAtributo('data-fila', 'AAB')[0]); await hasta(() => uno('data-ficha-opor', 'AAB'))
  D.pulsa(uno('data-boton-ficha', 'detalle')); await hasta(() => uno('data-cajon', 'AAB'))
  ok(!!uno('data-cajon', 'AAB') && !uno('data-ficha-opor'), '«Ver sus cifras ›» cierra la ficha y abre el cajón del valor')
  // §355: «Miniaturas»
  ok(uno('data-modo', 'lista').getAttribute('data-on') === '1' && !uno('data-rejilla-opor'), 'empieza en «Lista»')
  D.pulsa(uno('data-modo', 'miniaturas')); await hasta(() => uno('data-rejilla-opor', 'aPunto')?.conAtributo('data-anota-taza').length)
  const rjR = uno('data-rejilla-opor', 'rompe'), rjA = uno('data-rejilla-opor', 'aPunto')
  ok(!uno('data-lista-opor') && rjR.conAtributo('data-mini').map(x => x.getAttribute('data-mini')).join() === 'AAA' && rjA.conAtributo('data-mini').map(x => x.getAttribute('data-mini')).join() === 'AAB,AAA', 'Miniaturas: sin tablas; AAA en «Han roto hoy» y AAB, AAA en «A punto», en el mismo orden')
  const miniAAA = rjA.conAtributo('data-mini', 'AAA')[0]
  ok(miniAAA.textContent.includes('Taza con asa') && miniAAA.textContent.includes('Orden 98,00') && miniAAA.textContent.includes('Stop 92,00') && miniAAA.conAtributo('data-anota-nivel').length === 2, 'cada miniatura: setup, orden, stop y el patrón dibujado')
  D.pulsa(miniAAA); await hasta(() => uno('data-ficha-opor', 'AAA'))
  ok(!!uno('data-ficha-opor', 'AAA'), 'pulsar una miniatura abre su ficha')
  D.pulsa(uno('data-cierra-ficha')); await hasta(() => !uno('data-ficha-opor'))
  D.pulsa(uno('data-modo', 'lista')); await hasta(() => uno('data-lista-opor', 'aPunto'))
  ok(!uno('data-rejilla-opor') && !!uno('data-lista-opor', 'rompe'), 'vuelve a «Lista»')
  D.pulsa(uno('data-resultados', 'filtros')); await D.espera(30)
  D.pulsa(uno('data-resultados', 'oportunidades')); await D.espera(600)
  ok(pedidas.length === 1, 'al volver a la pestaña no se pide otra vez')
  m.quita()

  console.log(`oportunidades-pantalla: ${fallos ? fallos + ' FALLOS de ' + n : 'todo bien (' + n + ')'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
