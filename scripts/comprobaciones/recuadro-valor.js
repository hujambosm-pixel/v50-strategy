// scripts/comprobaciones/recuadro-valor.js — el recuadro de la Watchlist (docs/builder.md §434). Lo corre comunes.sh. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'x'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, e = 0.01) => a != null && Math.abs(a - b) < e, duerme = (ms) => new Promise(r => setTimeout(r, ms))
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const L = require(R + '/lib/recuadroValor.js')
  const dia = (i) => new Date(Date.UTC(2025, 0, 1) + i * 86400000).toISOString().slice(0, 10)
  const plano = Array.from({ length: 300 }, (_, i) => ({ date: dia(i), close: i === 299 ? 110 : 100 }))
  const p = L.precioDe(plano)
  ok(p.puntos.length === 253 && cerca(p.variacion, 10) && p.entero && p.ultimo === 110, 'precio: 253 cierres, de 100 a 110 = +10 %')
  ok(cerca(p.puntos[252].m, 100 + 10 * 2 / 201) && p.puntos[151].m === null && cerca(p.puntos[152].m, 100), 'la EMA 200 se calcula con las velas de antes')
  ok(L.precioDe(plano.slice(0, 50)).entero === false && L.precioDe(plano.slice(0, 50)).puntos.every(q => q.m === null) && L.precioDe([]) === null, 'con poca historia: sin EMA y no dice «1 año»; sin precios, nada')
  const f = (concepto, periodo, fin, valor, unidad = 'USD') => ({ concepto, periodo, fin, valor: String(valor), unidad })
  const filas = [['2019-12-31', 50e9], ['2021-01-02', 100e9], ['2022-01-01', 120e9], ['2022-12-31', 130e9], ['2023-12-31', 140e9], ['2024-12-31', 146.41e9]].map(([d, v]) => f('ventas', 'FY', d, v))
  const v = L.cuentasDe([...filas, f('ventas', 'TTM', '2024-09-30', 1), f('ventas', 'TTM', '2025-09-30', 150e9)], 'ventas')
  ok(v.barras.map(b => b.t).join() === '2020,2021,2022,2023,2024,12 m' && v.barras[5].v === 150e9, 'ventas: 5 ejercicios (el que cierra el 01/01/2022 es 2021) y los 12 meses')
  ok(cerca(L.ritmoDe(v).pct, 10), 'de 100 a 146,41 en 4 años = +10 % al año (los 12 meses no cuentan)')
  ok(L.cuentasDe([...filas, f('ventas', 'TTM', '2024-12-31', 9)], 'ventas').barras.length === 5 && L.cuentasDe(filas, 'beneficio_neto') === null, 'sin 12 meses más nuevos no sale su barra; sin filas, nada')
  const b = (...xs) => ({ barras: xs.map((x, i) => ({ t: String(2020 + i), v: x })) })
  ok(L.ritmoDe(b(5, 3, -1)).texto === 'con pérdidas' && L.ritmoDe(b(-5, 3, 1)).texto === 'ya gana dinero' && L.ritmoDe(b(1, 2)) === null, 'con pérdidas no se inventa un porcentaje')
  const g = (fin, v, etiqueta) => ({ ...f('ventas', 'FY', fin, v), etiqueta })
  const du = L.cuentasDe([g('2022-12-31', 115, 'Revenues'), g('2023-12-31', 12, 'Contract'), g('2024-12-31', 61, 'Contract')], 'ventas'), cae = L.cuentasDe([g('2022-12-31', 115, 'R'), g('2023-12-31', 12, 'R'), g('2024-12-31', 61, 'R')], 'ventas')
  ok(du.dudosa && L.ritmoDe(du) === null && !cae.dudosa, 'si cambia el apartado y se hunde, avisa y no da el ritmo; una caída normal, no')
  const ficha = { moneda: 'USD', mercado: { precio: 87.31 }, analistas: { consenso: 'strong_buy', numAnalistas: 24, objetivoMedio: 220.45, objetivoMin: 85, objetivoMax: 375 } }
  const a = L.analistasDe(ficha)
  ok(a.consenso === 'Compra fuerte' && cerca(a.potencial, 152.49) && a.n === 24 && L.analistasDe({ mercado: { precio: 1 }, analistas: null }) === null, 'analistas: 220,45 sobre 87,31 = +152,5 %; un ETF, nada')
  // El componente
  const React = require('react'), { createRoot } = require('react-dom/client'), RV = require(R + '/components/RecuadroValor.js')
  const pedidos = [], mando = { current: null }
  const lee = { precio: async s => { pedidos.push('p' + s); return plano }, empresa: async s => { pedidos.push('c' + s); return { nombre: 'Nombre SA', filas: s === 'ZZ' ? [...filas, f('beneficio_neto', 'FY', '2023-12-31', -2e9), f('beneficio_neto', 'FY', '2024-12-31', 3e9)] : [] } }, analistas: async s => { pedidos.push('a' + s); if (s === 'MAL') throw new Error('x'); return s === 'ZZ' ? ficha : { analistas: null } } }
  const caja = document.createElement('div'); document.body.appendChild(caja); createRoot(caja).render(React.createElement(RV.default, { mando, lee, espera: 20 }))
  const hay = () => document.body.conAtributo('data-recuadro')[0], hasta = async (fn) => { for (let i = 0; i < 400 && !fn(); i++) await duerme(10); return fn() }
  await hasta(() => mando.current)
  mando.current.entra({ symbol: 'ZZ', name: 'Inventada' }, null); mando.current.sale(); await duerme(80)
  ok(!hay() && !pedidos.length, 'pasar de largo no abre nada ni pide datos')
  mando.current.entra({ symbol: 'ZZ', name: 'Inventada' }, null); await hasta(() => /24 analistas/.test(hay()?.textContent || '') && /al año/.test(hay().textContent))
  const t = hay()?.textContent || ''
  ok(/\+10 % en 1 año/.test(t) && /\+10 % al año/.test(t) && /miles de millones de \$/.test(t) && /Compra fuerte/.test(t) && /220,45 \$ \+152 %/.test(t) && /de 85,00 a 375,00/.test(t), 'el recuadro enseña precio, ventas, beneficio y analistas')
  ok(hay().conAtributo('data-barra').length === 7, 'una barra por ejercicio')
  mando.current.sale(); await hasta(() => !hay()); const n = pedidos.length
  mando.current.entra({ symbol: 'ZZ' }, null); await hasta(hay); ok(pedidos.length === n, 'la segunda vez sale de la memoria')
  mando.current.entra({ symbol: 'MAL' }, null); await hasta(() => hay()?.getAttribute('data-recuadro') === 'MAL' && /en 1 año/.test(hay().textContent))
  ok(!hay().conAtributo('data-recuadro-cuentas').length && !hay().conAtributo('data-recuadro-analistas').length, 'sin cuentas ni analistas, solo el precio')
  ok(/Nombre SA/.test(hay().textContent), 'si la lista solo tiene las siglas, pone el nombre de la empresa')
  const pag = require('fs').readFileSync(require('path').join(__dirname, '../../pages/index.js'), 'utf8')
  ok(/!replay&&<RecuadroValor mando=\{recuadro\}/.test(pag), 'no sale en el Replay: enseñaría el futuro')
  console.log(fallos ? `recuadro-valor: ${fallos} FALLOS` : 'recuadro-valor: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
