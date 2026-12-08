// scripts/comprobaciones/oportunidades-pantalla.js — §352: la pestaña «Oportunidades» del screener (components/ScreenerOportunidades.js
// dentro de components/ScreenerPanel.js), con empresas INVENTADAS y una petición falsa. No usa la red ni la base. Termina en 0 si todo va bien.
//
// Vista: ROCE ≥ 25 %. Pasan AAA, AAB, AAC y AAD; DDD no (ROCE 10): no se pide. La petición falsa da:
//   AAA: base que ROMPE hoy (entrada 108, stop 100, riesgo 7,41 %) y taza A PUNTO (orden 98, stop 92, riesgo 6,12 %);
//   AAB: base a punto (orden 50, stop 47,50, riesgo 5 %); AAC: base a punto con riesgo 0,8 % (OPA) → quitada; AAD: «sin velas».
// Se espera: «Han roto hoy (1)» con AAA; «A punto… (2)» con AAB (5 %) y luego AAA (6,12 %); «1 quitado…» que al pulsar enseña AAC con
// su motivo; «1 sin precios»; «Sin validar»; pulsar una fila abre el cajón; con lo calculado, no se vuelve a pedir.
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
  const { textoDetalle, listasDe } = require('../../components/ScreenerOportunidades')
  const emp = (simbolo, roce) => ({ simbolo, nombre: simbolo + ' Inc', sector: 'Tecnología', en_sp500: true, en_ndx: false, en_listas: false, precio: 10, piezas: {}, m: { roce } })
  const E = [emp('AAA', 30), emp('AAB', 40), emp('AAC', 26), emp('AAD', 50), emp('DDD', 10)]
  const v = vistaNueva({ on: ['roce'] })
  const caja = (n, techo, suelo) => ({ n, desde: '2026-11-20', hasta: '2026-12-04', techo, suelo })
  const R = {
    AAA: { ultima: '2026-12-07', oportunidades: [
      { setup: 'base', lista: 'rompe', entrada: 108, stop: 100, riesgo: 8 / 108, hueco: false, volRel: 1.8, caja: caja(10, 108, 100), quitado: null },
      { setup: 'taza', lista: 'aPunto', entrada: 98, stop: 92, riesgo: 6 / 98, caja: caja(6, 98, 92), taza: { borde: 100, fondo: 68 }, quitado: null }] },
    AAB: { ultima: '2026-12-07', oportunidades: [{ setup: 'base', lista: 'aPunto', entrada: 50, stop: 47.5, riesgo: 0.05, caja: caja(12, 50, 47.5), quitado: null }] },
    AAC: { ultima: '2026-12-07', oportunidades: [{ setup: 'base', lista: 'aPunto', entrada: 50, stop: 49.6, riesgo: 0.008, caja: caja(20, 50, 49.6), quitado: 'riesgo' }] },
    AAD: { oportunidades: null, error: 'sin velas' },
  }
  const pedidas = []
  const falsa = async (simbolos) => { pedidas.push(simbolos); return { resultados: simbolos.map(s => ({ simbolo: s, ...R[s] })) } }

  // Textos de la columna «Detalle»
  ok(textoDetalle(R.AAA.oportunidades[0]) === 'caja de 10 velas · volumen ×1,8' && textoDetalle(R.AAA.oportunidades[1]) === 'asa de 6 velas · taza −32 %'
    && textoDetalle({ setup: 'pivote', lista: 'rompe', hueco: 0.041, volRel: 3.2 }) === 'hueco +4,1 % · volumen ×3,2', 'textos de «Detalle»: caja, asa y taza, hueco del pivote')
  const L = listasDe(E.slice(0, 4), new Map(Object.entries(R)))
  ok(L.rompe.length === 1 && L.aPunto.map(x => x.simbolo).join() === 'AAB,AAA' && L.quitados.map(x => x.simbolo).join() === 'AAC' && L.sinPrecios.length === 1 && L.ultima === '2026-12-07', 'listasDe: 1 rompe, 2 a punto (por riesgo), 1 quitado, 1 sin precios')

  // Sin montar, con lo ya calculado: la pestaña y las tablas
  const h = renderToString(React.createElement(P, { inicial: { empresas: E, vistas: [pestanaDe({ id: 1, nombre: 'V', vista: v })], resultados: 'oportunidades', oportunidades: R } })).split('<!-- -->').join('')
  ok(h.includes('data-resultados="oportunidades"') && h.includes('data-oportunidades'), 'pestaña «Oportunidades» y su contenido')
  ok(h.includes('Han roto hoy (1)') && h.includes('A punto: pon la orden para mañana (2)'), 'títulos con su número')
  ok(h.includes('1 quitado por riesgo de menos del 3 % (posible OPA)') && h.includes('data-sin-validar') && h.includes('1 sin precios'), 'línea de quitados, «Sin validar» y «1 sin precios»')

  // Montada, con la petición falsa
  const m = D.monta(React.createElement(P, { inicial: { empresas: E, vistas: [pestanaDe({ id: 1, nombre: 'V', vista: v })], resultados: 'oportunidades' }, pideOportunidades: falsa }), RDC)
  const uno = (k, x) => m.raiz.conAtributo(k, x)[0]
  await hasta(() => !m.raiz.conAtributo('data-opor-estado')[0]?.textContent.includes('Calculando') && m.raiz.conAtributo('data-fila', 'AAB').length > 0)
  ok(pedidas.length === 1 && pedidas[0].join() === 'AAA,AAB,AAC,AAD', `se piden solo los 4 que pasan la vista (${JSON.stringify(pedidas)})`)
  const rompe = uno('data-lista-opor', 'rompe'), aPunto = uno('data-lista-opor', 'aPunto')
  ok(rompe.conAtributo('data-fila').map(x => x.getAttribute('data-fila')).join() === 'AAA', '«Han roto hoy»: AAA')
  ok(aPunto.conAtributo('data-fila').map(x => x.getAttribute('data-fila')).join() === 'AAB,AAA', '«A punto»: AAB (5 %) y luego AAA (6,12 %)')
  ok(rompe.conAtributo('data-celda', 'entrada')[0].textContent === '108,00' && rompe.conAtributo('data-celda', 'stop')[0].textContent === '100,00' && rompe.conAtributo('data-celda', 'riesgo')[0].textContent === '7,4 %', 'AAA: entrada 108,00, stop 100,00, riesgo 7,4 %')
  ok(uno('data-opor-estado').textContent.startsWith('Mirados 3 valores de la vista · última vela del 07/12/2026'), `estado: «${uno('data-opor-estado').textContent}»`)
  ok(!uno('data-quitados'), 'los quitados empiezan plegados')
  D.pulsa(uno('data-ver-quitados')); await hasta(() => uno('data-quitados'))
  ok(uno('data-quitado', 'AAC')?.textContent.includes('riesgo 0,8 %') && uno('data-quitado', 'AAC').textContent.includes('OPA'), 'al pulsar: AAC con su riesgo y su motivo')
  D.pulsa(aPunto.conAtributo('data-fila', 'AAB')[0]); await hasta(() => uno('data-cajon', 'AAB'))
  ok(!!uno('data-cajon', 'AAB'), 'pulsar una fila abre el cajón del valor')
  D.pulsa(uno('data-resultados', 'filtros')); await D.espera(30)
  D.pulsa(uno('data-resultados', 'oportunidades')); await D.espera(600)
  ok(pedidas.length === 1, 'al volver a la pestaña no se pide otra vez')
  m.quita()

  console.log(`oportunidades-pantalla: ${fallos ? fallos + ' FALLOS de ' + n : 'todo bien (' + n + ')'}`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
