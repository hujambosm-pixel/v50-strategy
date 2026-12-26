// scripts/comprobaciones/para-hoy.js — «Para hoy» en la Watchlist (docs/builder.md §427). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, e = 0.01) => a != null && Math.abs(a - b) < e
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/paraHoy.js'), I = require(R + '/lib/editor/interprete.js')
  // Velas inventadas: 700 sesiones a 100 (máximo 101, mínimo 99) y luego lo que se pida. Días laborables; la última, un viernes si hace falta.
  const dias = (n, fin) => { const out = []; for (let x = Date.parse(fin + 'T00:00:00Z'); out.length < n; x -= 86400000) { const w = new Date(x).getUTCDay(); if (w && w < 6) out.unshift(new Date(x).toISOString().slice(0, 10)) } return out }
  const serie = (cola, fin = '2026-12-18', n0 = 700) => { const fs = dias(n0 + cola.length, fin), xs = [...Array(n0).fill([100, 101, 99, 100]), ...cola]; return fs.map((date, k) => ({ date, open: xs[k][0], high: xs[k][1], low: xs[k][2], close: xs[k][3], volume: 1000 })) }
  const sma = (lado) => ({ c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 5, lado } })
  const base = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', parametros: { version: 1, lista: [] } }
  // Como la «23»: orden en el máximo de la vela, que solo baja; sin stop al comprar; sale al perder el mínimo de la vela que cierra bajo la media.
  const V23 = { ...base, entrada: { orden: { tipo: 'stop', nivel: { campo: 'high', velas: 1 }, ajuste: 'soloBaja' }, senal: { c: 'cruza', de: sma('encima') }, cancelar: sma('debajo'), revisaSalidasEnLaVelaDeEntrada: false },
    stops: [{ id: 't', tipo: 'trailing', si: sma('debajo'), nivel: { campo: 'low', velas: 1 }, motivo: 'x', historial: 'siSube', fechaHistorial: 'vela' }], salidas: [] }
  const AP = { ...base, entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: sma('encima') } }, stops: [{ id: 'i', tipo: 'porcentaje', pct: 5, motivo: 'stop' }], salidas: [] }
  // 1 · Orden puesta: el 18/12 cierra a 104 (máximo 105) sobre su SMA 5 = (100×4 + 104) ÷ 5 = 100,8. Entra a 105; sale por la media; riesgo 4 %.
  const a = P.planDe({ def: V23, velas: serie([[100, 105, 100, 104]]) })
  ok(a?.estado === 'pendiente' && a.orden === 'toca' && a.entrada === 105 && cerca(a.salida, 100.8) && a.por === 'media' && a.media === 'SMA 5' && cerca(a.riesgo, 4) && a.senal === '2026-12-18', `orden a ${a?.entrada}, salida ${a?.salida} (${a?.media}), riesgo ${a?.riesgo?.toFixed(2)} %`)
  const b = P.planDe({ def: V23, velas: serie([[100, 105, 100, 104], [103, 103.5, 102, 103]]) })
  ok(b?.entrada === 103.5 && b.senal === '2026-12-17', 'la orden baja al máximo de la vela siguiente y recuerda el día de la señal')
  // 2 · Ya tocada: al día siguiente abre a 104 y sube a 106 → entró a 105 ese día. A las 3 sesiones, deja de salir.
  const mas = [[104, 106, 103.5, 105.5], [105, 107, 104.5, 106], [106, 108, 105, 107], [107, 109, 106, 108]]
  const c = P.planDe({ def: V23, velas: serie([[100, 105, 100, 104], mas[0]]) })
  ok(c?.estado === 'entro' && c.entrada === 105 && c.entro === '2026-12-18', `ya ha entrado: a ${c?.entrada} el ${c?.entro}`)
  ok(P.planDe({ def: V23, velas: serie([[100, 105, 100, 104], ...mas.slice(0, 3)]) })?.estado === 'entro' && P.planDe({ def: V23, velas: serie([[100, 105, 100, 104], ...mas]) }) === null, 'a las tres sesiones deja de salir')
  ok(P.planDe({ def: V23, velas: serie([]) }) === null && P.planDe({ def: V23, velas: serie([], '2026-12-18', 8) }).error === 'pocas velas', 'sin señal, nada; con pocas velas, lo dice')
  // …entró a 105 y al día siguiente cierra a 99, bajo su media: el stop pasa al mínimo de esa vela (98) → riesgo 6,67 %.
  const c3 = P.planDe({ def: V23, velas: serie([[100, 105, 100, 104], mas[0], [104, 104.5, 98, 99]]) })
  ok(c3?.estado === 'entro' && c3.salida === 98 && c3.por === 'stop' && cerca(c3.riesgo, 6.667), `si ya ha cerrado bajo su media, la salida es el mínimo de esa vela: ${c3?.salida}`)
  const VENDE = { ...V23, stops: [], salidas: [{ id: 's', tipo: 'condicion', si: sma('debajo'), precio: 'apertura', motivo: 'x' }] }
  ok(P.planDe({ def: VENDE, velas: serie([[100, 105, 100, 104], mas[0], [104, 104.5, 98, 99]]) }) === null, 'si la regla dice de vender a la próxima apertura, ya no sale')
  // 3 · A la apertura, con stop del 5 %: entra a la próxima apertura (se estima con el último cierre) y el stop sale del motor.
  const d = P.planDe({ def: AP, velas: serie([[100, 105, 100, 104]]) })
  ok(d?.orden === 'apertura' && d.entrada === 104 && cerca(d.salida, 98.8) && d.por === 'stop' && cerca(d.riesgo, 5), `a la apertura, ≈ ${d?.entrada}; stop ${d?.salida?.toFixed(2)}`)
  // …y es lo mismo que hace el motor cuando llega esa vela de verdad.
  const real = [...serie([[100, 105, 100, 104]]), { date: '2026-12-21', open: 104, high: 110, low: 103, close: 109, volume: 1 }], r = I.interpreta(V23, real, {}, {})
  ok(r.openPosition?.entryPrice === a.entrada && r.openPosition.entryDate === '2026-12-21', 'al día siguiente el motor compra a ese mismo precio')
  // 4 · Las órdenes siempre puestas (ruptura de 20 velas a 101): a un 1 % sí; con el cierre en 96 (5,2 %), no.
  const TOR = { ...base, entrada: { orden: { tipo: 'ruptura', nivel: { velas: 20 } } }, stops: [{ id: 'm', tipo: 'minimoMovil', n: 10, motivo: 'stop' }], salidas: [] }
  const e = P.planDe({ def: TOR, velas: serie([]) })
  ok(e?.estado === 'pendiente' && e.entrada === 101 && e.salida === 99 && e.por === 'stop' && P.planDe({ def: TOR, velas: serie([[100, 100.5, 95, 96]]) }) === null, 'una ruptura sale solo si el precio está cerca')
  // 5 · Semanales: la semana del 14/12 cierra sobre su media; el martes 22/12 toca la orden.
  const larga = serie([[100, 105, 100, 104]], '2026-12-18', 2500), s1 = P.planDe({ def: V23, velas: larga, intervalo: 'semanal' })
  ok(s1?.estado === 'pendiente' && s1.entrada === 105 && s1.semanal, 'semanal: orden en el máximo de la semana')
  const dia2 = (date, o, h, l, cl) => ({ date, open: o, high: h, low: l, close: cl, volume: 1 }), s2 = P.planDe({ def: V23, velas: [...larga, dia2('2026-12-21', 104, 104.5, 103, 104), dia2('2026-12-22', 104, 106, 104, 105.5)], intervalo: 'semanal' })
  ok(s2?.estado === 'entro' && s2.entro === '2026-12-22' && s2.entrada === 105, 'semanal: si esta semana ya la ha tocado, ha entrado ese día')
  // 6 · Historia: compra a 105 y último cierre 108 → +2,86 %, 1 operación.
  const h = P.historiaDe({ def: V23, velas: serie([[100, 105, 100, 104], ...mas]), desde: '2026-10-01' })
  ok(h.ops === 1 && cerca(h.r, (108 / 105 - 1) * 100), `la historia: ${h.r.toFixed(2)} % en ${h.ops} operación`)
  // §455 · Medidas a mano: compra a 100, cierres 110 y 99, vende a 90; fuera; compra a 50 y cierra a 60 → 0,9 × 1,2 = +8 %; peor caída, de 110 a 90 = 18,18 %.
  const me = P.medidasDe([{ entryDate: '2024-01-01', entryPrice: 100, exitDate: '2024-01-03', exitPrice: 90 }, { entryDate: '2024-01-05', entryPrice: 50, exitDate: null }], [['01', 110], ['02', 99], ['03', 88], ['04', 40], ['05', 55], ['06', 60]].map(([x, c]) => ({ date: '2024-01-' + x, close: c })), '2024-01-01')
  ok(cerca(me.r, 8) && cerca(me.caida, (1 - 90 / 110) * 100) && cerca(P.medidasDe([{ entryDate: '2022-01-01', entryPrice: 100, exitDate: null }], [{ date: '2022-01-01', close: 100 }, { date: '2024-01-01', close: 121 }], '2022-01-01').cagr, (Math.pow(1.21, 365.25 / 730) - 1) * 100), `CAGR y peor caída (${me.r.toFixed(2)} %, ${me.caida.toFixed(2)} %)`)
  const hs = P.historiaDe({ def: AP, velas: serie([], '2026-12-18', 900), intervalo: 'semanal', desde: '2025-01-01' })
  ok(hs && Number.isFinite(hs.r) && hs.caida >= 0, 'con semanales, cada operación en su día')
  ok(JSON.stringify(P.accionesPara({ entrada: 100, salida: 95 }, 100)) === '{"acciones":20,"importe":2000}' && P.accionesPara({ entrada: 100, salida: null }, 100) === null, 'para arriesgar 100 con 5 de distancia: 20 acciones')
  // 7 · Qué valores y en qué orden
  const emp = ['AAA', 'BBB', 'CCC'].map((simbolo, k) => ({ simbolo, nombre: simbolo + ' Inc', en_ndx: k < 2, en_sp500: true, sector: 'Tecnología', m: {}, t: { frPct: [10, 90, 50][k] } })), wl = [{ symbol: 'CCC', name: 'C', list_ids: ['a'] }]
  ok(P.valoresDeLista('ndx_todo', { empresas: emp }).join() === 'AAA,BBB' && P.valoresDeLista('lista:a', { watchlist: wl }).join() === 'CCC' && P.valoresDeLista('vista:9', { empresas: emp }) === null, 'los valores de cada lista')
  const co = [{ clave: 'e1|x', estrategiaId: 'e1', v: 1 }, { clave: 'e2|x', estrategiaId: 'e2', v: 2 }], pl = (estado) => ({ estado, entrada: 10, salida: 9, riesgo: 10 })
  const j = P.juntaParaHoy({ combinaciones: co, valores: { 'e1|x': ['AAA', 'BBB', 'CCC'], 'e2|x': ['AAA'] }, empresas: emp, ventaja: c2 => c2.v, resultados: { AAA: { planes: { e1: pl('pendiente'), e2: pl('pendiente') } }, BBB: { planes: { e1: pl('entro') } }, CCC: { planes: { e1: pl('pendiente') } } } })
  ok(j.map(x => x.simbolo).join() === 'CCC,AAA,BBB' && j[1].motivos.map(m => m.combinacion.estrategiaId).join() === 'e2,e1', 'primero las pendientes, por fuerza; dentro de un valor, la combinación mejor')
  // 8 · La pantalla
  const React = require('react'), { createRoot } = require('react-dom/client'), H = require(R + '/components/ParaHoy.js'), B = require(R + '/lib/buscador.js')
  const espera = async (g) => { for (let k = 0; k < 200; k++) { const x = g(); if (x) return x; await new Promise(r2 => setTimeout(r2, 25)) } return null }
  const est = [{ id: 'e1', name: 'Uno', definition: V23, params: { intervalo: 'semanal' } }, { id: 'e2', name: 'Dos', definition: AP, params: {} }]
  const comb = (id, lista, enHoy, mediana) => ({ clave: id + '|' + lista, estrategiaId: id, estrategia: id === 'e1' ? 'Uno' : 'Dos', listaId: lista, lista: 'Nasdaq', tipo: 'casi', enHoy, r: [12, 12, 12], sp: { r: [10, 10, 10] }, azar: { mediana: [0, 0, mediana], pct: [50, 50, 50] } })
  let combinaciones = [comb('e1', 'ndx_todo', true, 15), comb('e2', 'ndx_todo', false, 10)]; const pedidas = [], elegidos = [], alertas = [], usadas = []
  const lee = async () => ({ combinaciones, vistas: [], empresas: emp.map(x => ({ ...x, m: { roce: 31 } })), mercado: -2.5 })
  const plan = { estado: 'pendiente', orden: 'toca', senal: '2026-12-18', entrada: 100, entro: null, salida: 96, por: 'media', media: 'EMA 10', riesgo: 4, semanal: true }
  const pide = async (c2) => { pedidas.push(c2); return Object.fromEntries(c2.simbolos.map(s => [s, c2.historia ? { historia: [3, 5, 10].map(anios => ({ anios, desde: `${2026 - anios}-12-19`, mantener: { cagr: 10, caida: 30 }, estrategias: { e1: { cagr: 5 + anios, caida: 20, ops: 7 }, e2: { cagr: -5, caida: 40, ops: 3 } } })) } : s === 'BBB' ? { cierre: 98, fecha: '2026-12-18', planes: { e1: plan } } : { planes: { e1: null } }])) }
  function Caja({ activo }) { const h2 = H.useParaHoy({ activo, estrategias: est, watchlist: [], lee, pide }); return React.createElement('div', null, React.createElement(H.PanelParaHoy, { estado: h2, simbolo: 'BBB', onElegir: x => elegidos.push(x), onCombinaciones: () => elegidos.push('ir'), almacen: null }), React.createElement(H.FichaValor, { simbolo: 'BBB', estado: h2, estrategias: est, arriesgo: null, capital: 2000, onAlerta: x => alertas.push(x), activa: 'e2', onUsar: x => usadas.push(x.id), pide })) }
  const monta = async () => { const c2 = document.createElement('div'); document.body.appendChild(c2); createRoot(c2).render(React.createElement(Caja, { activo: true })); return c2 }
  const k1 = await monta(); await espera(() => k1.conAtributo('data-hoy')[0] && k1.conAtributo('data-motivo')[0])
  ok(k1.conAtributo('data-hoy').length === 1 && /BBB/.test(k1.textContent) && /riesgo 4,0 %/.test(k1.textContent) && /entra a 100,00/.test(k1.textContent) && /Pendientes: orden aún sin tocar/.test(k1.textContent), 'la lista: el valor, su riesgo y su entrada')
  ok(pedidas.length === 1 && pedidas[0].simbolos.join() === 'AAA,BBB' && pedidas[0].estrategias.length === 1, 'solo pregunta por las combinaciones encendidas y los valores de su lista')
  const tx = k1.textContent
  ok(/Entra si toca100,00/.test(tx) && /Sale bajo su EMA 10, ahora en96,00/.test(tx) && /no pone un stop al comprar/.test(tx) && /Falta la referencia · sin validar/.test(tx) && /Gana menos que comprar al azar en su lista \(−3,0/.test(tx) && /25 acciones, 2\.?500 en total/.test(tx) && /más que tu capital/.test(tx) && /Último cierre \(18\/12\)98,00/.test(tx) && /por debajo de su media de 200/.test(tx) && /ROCE31 %/.test(tx), 'la ficha: por qué, la operación, el aviso del azar, las acciones y la empresa')
  D.pulsa(k1.conAtributo('data-alerta-hoy')[0]); D.pulsa(k1.conAtributo('data-hoy')[0])
  ok(alertas[0] === 100 && elegidos[0]?.simbolo === 'BBB', '«Avisarme» manda el precio de entrada y pulsar la fila elige el valor')
  D.pulsa(k1.conAtributo('data-ver-historia')[0]); await espera(() => k1.conAtributo('data-historia-fila').length)
  const orden = () => k1.conAtributo('data-historia-fila').map(x => x.getAttribute('data-historia-fila')).join()
  ok(orden() === 'mantener,e1,e2' && /\+10,0 %/.test(k1.textContent) && /no dice cuál irá mejor/.test(k1.textContent) && k1.conAtributo('data-en-grafico').length === 1, `§455: la tabla, de mayor a menor CAGR, a 5 años (${orden()})`)
  D.pulsa(k1.conAtributo('data-anios', '10')[0]); await espera(() => /\+15,0 %/.test(k1.textContent)); D.pulsa(k1.conAtributo('data-usar-estrategia')[0])
  ok(orden() === 'e1,mantener,e2' && usadas.join() === 'e1' && pedidas.filter(x => x.historia).length === 1, 'a 10 años cambia el orden sin volver a pedir, y «Ver» pone la estrategia en el gráfico')
  ok(JSON.stringify(H.lineasDePlan(plan).map(l => [l.precio, l.texto])) === '[[100,"Entrada"],[96,"Salida"]]' && H.lineasDePlan(null) === null, 'las líneas del gráfico')
  combinaciones = [comb('e1', 'ndx_todo', false, 15)]; const k2 = await monta(); await espera(() => k2.conAtributo('data-hoy-sin-encender')[0])
  D.pulsa(k2.conAtributo('data-ir-combinaciones')[0]); ok(elegidos.includes('ir'), 'sin ninguna encendida, lo dice y lleva a «Mejores combinaciones»')
  combinaciones = [comb('e2', 'lista:zz', true, 10), comb('e2', 'ndx_todo', true, 10)]; const k3 = await monta(); await espera(() => k3.conAtributo('data-hoy-nada')[0])
  ok(/Hoy no hay nada/.test(k3.textContent) && /Ningún valor de 2/.test(k3.textContent), 'si no hay nada, lo dice')
  const API = require(R + '/pages/api/para-hoy.js')
  ok(API.erroresPeticion({ estrategias: est, simbolos: ['AAPL'] }).length === 0 && API.erroresPeticion({ estrategias: est, simbolos: ['A', 'B'], historia: true }).length === 1 && API.erroresPeticion({ estrategias: [{ id: 1, definition: {} }], simbolos: ['A'] }).length === 1 && API.erroresPeticion({ estrategias: est, simbolos: ["A' OR"] }).length === 1, 'la ruta rechaza lo que no vale')
  // §428: la Watchlist ya no enseña el ranking antiguo
  { const pag = require('fs').readFileSync(require('path').join(__dirname, '../../pages/index.js'), 'utf8')
    ok(!/scoreHistoricoTop|wlTooltip|wlShowRankBadge|metricsReminder|Score métricas \(activa\)/.test(pag), 'sin nota, medallas, recuadro ni aviso de métricas en la Watchlist')
    ok(/wlSortMode,setWlSortModeE\]=useState\('fuerza'\)/.test(pag) && ['variacion', 'fuerza', 'alfabetico'].every(v => pag.includes('<option value="' + v + '"')), 'la lista va por fuerza relativa y ofrece los tres órdenes')
    ok(/ahora-\(pedidos\[s\]\|\|0\)>=60000/.test(pag) && !/preciosPedidosRef\.current<60000/.test(pag), 'el minuto de espera de los precios va por valor: la lista de muestra no deja sin precio a la tuya') }
  console.log(fallos ? `para-hoy: ${fallos} FALLOS` : 'para-hoy: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
