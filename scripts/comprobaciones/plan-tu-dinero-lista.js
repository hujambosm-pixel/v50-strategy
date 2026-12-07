// scripts/comprobaciones/plan-tu-dinero-lista.js — «Tu dinero» con «Una lista» (fase 6 de «el plan con lista», docs/builder.md §89).
// Las corre comunes.sh. Termina en 0 si todo va bien.
// 1 · Cuentas a mano con dos valores inventados (A y B): Capital compartido y Capital concentrado, con 1 € de comisión por orden.
// 1b · Fase 7 (§91), a mano: las aportaciones y el dinero de las ventas esperan en el ocioso hasta la siguiente compra; para comprar se
//      vende del ocioso solo lo que falta; lo que sobra con una orden de más del 1 % de coste se queda en liquidez.
// 1c · Fase 8 (§92), a mano: los impuestos con lista se pagan en julio con la liquidez, luego con el ocioso y, si no basta, vendiendo
//      a prorrata de los valores abiertos; FIFO y venta final con lo latente.
// 2 · Qué se puede calcular todavía (motivoListaNoCalculable) y qué se deja fuera (planListaCalculable).
// 3 · LA PRUEBA DE ORO: con la foto de precios de la lista Degiro (sin red), para muchas combinaciones de reparto, prioridad, puerta,
//     máximo de posiciones, comisión, periodo y filtros, el plan acaba con el MISMO dinero que «La cartera por dentro» (la curva
//     compuesta del Backtesting con la misma petición), al céntimo. Y §91: con comisión 0 y un ocioso de precio fijo, el plan con
//     aportaciones acaba con el mismo dinero que con el ocioso en liquidez (vender del ocioso lo justo no cambia nada).
// 4 · /api/plan entero (con la petición de la lista, que pasa a /api/multibacktest en el mismo proceso) y la pantalla del paso 3 montada:
//     «Tu dinero» con lista enseña el resultado, la línea de lo que todavía no cuenta y la comprobación con «La cartera por dentro».
//     QQQ y SPY no están en la foto: se usan las velas de AAPL y MSFT con su nombre (solo para las comparaciones de la tabla).
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-del-arnes'
const path = require('path')
const C0 = require('./cargador'), R = C0.RAIZ
const E = require('./entorno')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (x, y, tol = 1e-9) => Math.abs(x - y) < tol

;(async () => {
  await C0.prepara(); C0.registra(R)
  const Pl = require(R + '/lib/planes/plan.js'), Pa = require(R + '/lib/builder/planPantalla.js'), Li = require(R + '/lib/planes/lista.js')
  const PD = require(R + '/components/backtesting/PlanPorDentro.js')

  // ── 1 · A mano ──
  const F = ['2020-01-02', '2020-01-03', '2020-01-06', '2020-01-07']
  const activo = (symbol, abre, cierra, candidatos) => ({ symbol, fechas: F, abre, cierra, candidatos })
  const A = activo('A', [10, 10, 11, 12], [10, 11, 11.5, 12], [{ symbol: 'A', entryDate: F[1], entryPx: 10, exitDate: F[3], exitPx: 12, pasaPuerta: true }])
  const B = activo('B', [20, 20, 18, 18], [20, 19, 18, 18], [{ symbol: 'B', entryDate: F[1], entryPx: 20, exitDate: F[2], exitPx: 18, pasaPuerta: true }])
  const planA = (modo) => ({ tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 1000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
    piezas: [{ id: 'e', tipo: 'estrategia', donde: 'lista', lista: Li.mergeLista({ simbolos: ['A', 'B'], modo, maxPosiciones: 1 }), activo: 'A', ocioso: 'LIQUIDEZ', peso: 1, apalancamiento: 1, estrategia: { id: 'x', name: 'Inventada' } }],
    reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ninguno', reglaDosMeses: true },
    costes: { comisionPct: 0, comisionMinEur: 1, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, periodo: { desde: F[0], hasta: F[3] } })
  const datosA = (modo) => ({ fechas: F, qqq: F.map(() => null), etf: F.map(() => null), spy: F.map(() => null), lista: { opciones: { modo, n: 2, maxPosiciones: 1, prioridad: 'alfabetico' }, activos: [A, B] } })
  {
    // Compartido, n = 2: el día 2 entra A con mín(1.000/2, 1.000) = 500 € (1 € de comisión → 499 € / 10 = 49,9 acciones) y B con
    // mín((500 + 500)/2, 500) = 500 € (499 / 20 = 24,95). El día 3 sale B a 18: 24,95 × 18 = 449,10 − 1 = 448,10 €. El día 4 sale A a 12:
    // 49,9 × 12 = 598,80 − 1 = 597,80 €. Final: 448,10 + 597,80 = 1.045,90 €, 4 órdenes, 4 € de comisiones.
    const r = Pl.ejecutaPlan(planA('compartido'), datosA('compartido'))
    ok(cerca(r.valorNeto, 1045.9, 1e-9) && r.costes.ordenes === 4 && cerca(r.costes.pagados, 4), `compartido a mano: 1.045,90 € con 4 órdenes y 4 € de comisiones (${r.valorNeto}, ${r.costes.ordenes}, ${r.costes.pagados})`)
    ok(cerca(r.serie[1].patrimonio, 49.9 * 11 + 24.95 * 19), `día 2 al cierre: 49,9 × 11 + 24,95 × 19 = 1.022,95 € (${r.serie[1].patrimonio})`)
  }
  {
    // Concentrado, máx. 1: el día 2 entra solo A (alfabético) con mín(1.000, 1.000 / mín(1, 2)) = 1.000 € → 999 / 10 = 99,9 acciones; B no
    // cabe. El día 4: 99,9 × 12 = 1.198,80 − 1 = 1.197,80 €.
    const r = Pl.ejecutaPlan(planA('concentrado'), datosA('concentrado'))
    ok(cerca(r.valorNeto, 1197.8, 1e-9) && r.costes.ordenes === 2, `concentrado máx. 1 a mano: 1.197,80 € con 2 órdenes (${r.valorNeto}, ${r.costes.ordenes})`)
    const d = datosA('concentrado'); d.lista.activos = [A, { ...B, candidatos: [{ ...B.candidatos[0], symbol: 'B' }] }]
    d.lista.activos[0] = { ...A, candidatos: [{ ...A.candidatos[0], pasaPuerta: false }] }
    const r2 = Pl.ejecutaPlan(planA('concentrado'), d)
    // A no pasa la puerta: entra B con 1.000 € → 999 / 20 = 49,95; sale a 18: 899,10 − 1 = 898,10 €.
    ok(cerca(r2.valorNeto, 898.1, 1e-9), `con A fuera por la puerta, entra B: 898,10 € (${r2.valorNeto})`)
    const e = r.estrategias.e
    ok(e.lista === true && e.operaciones.length === 1 && e.operaciones[0].symbol === 'A' && e.dentro.length === 4 && e.dentro[0] === 0 && cerca(e.dentro[1], 1), `la pieza devuelve sus operaciones (1, de A) y la parte del dinero dentro cada día (${e.dentro.map(x => x.toFixed(3)).join(' · ')})`)
  }

  {
    // §282 · Slots iguales, n = 2: cada valor con su hucha de 500 €. A entra el día 1 a 10 con 500 € (499 / 10 = 49,9) y sale el día 2 a 12:
    // 49,9 × 12 − 1 = 597,80 € vuelven a SU hucha. B entra el día 2 a 20 con su hucha de 500 € (24,95). A vuelve a entrar el día 3 a 11 con
    // TODA su hucha, 597,80 € (596,80 / 11 = 54,2545…), y sale el día 4 a 12: 596,80 / 11 × 12 − 1 = 650,0545 €. B sale el día 4 a 18:
    // 24,95 × 18 − 1 = 448,10 €. Final 1.098,1545 €, 6 órdenes.
    const As = activo('A', [10, 12, 11, 12], [11, 12, 11.5, 12], [{ symbol: 'A', entryDate: F[0], entryPx: 10, exitDate: F[1], exitPx: 12, pasaPuerta: true }, { symbol: 'A', entryDate: F[2], entryPx: 11, exitDate: F[3], exitPx: 12, pasaPuerta: true }])
    const Bs = activo('B', [20, 20, 18, 18], [20, 19, 18, 18], [{ symbol: 'B', entryDate: F[1], entryPx: 20, exitDate: F[3], exitPx: 18, pasaPuerta: true }])
    const d = datosA('slots'); d.lista.activos = [As, Bs]
    const r = Pl.ejecutaPlan(planA('slots'), d)
    ok(cerca(r.valorNeto, 596.8 / 11 * 12 - 1 + 448.1, 1e-9) && r.costes.ordenes === 6, `§282 slots a mano: 1.098,15 € con 6 órdenes (${r.valorNeto}, ${r.costes.ordenes})`)
    ok(r.estrategias.e.operaciones.map(o => o.capital.toFixed(2)).join() === '500.00,500.00,597.80', `cada compra se lleva toda su hucha: 500 · 500 · 597,80 € (${r.estrategias.e.operaciones.map(o => o.capital).join(', ')})`)
  }

  // ── 1b · Aportaciones y ocioso (§91), a mano ──
  {
    const G = ['2020-01-30', '2020-01-31', '2020-02-03', '2020-02-04']
    const act = (symbol, abre, cierra, candidatos) => ({ symbol, fechas: G, abre, cierra, candidatos })
    const O = [50, 50, 55, 60], velasO = G.map((date, k) => ({ date, open: O[k], high: O[k], low: O[k], close: O[k], volume: 0 }))
    const plan7 = (modo, { ocioso = 'O', aporta = 0 } = {}) => ({ ...planA(modo), dinero: { capitalInicial: 1000, aportaciones: aporta ? { frecuencia: 'mensual', importe: aporta } : { frecuencia: 'ninguna' }, extraordinarias: [] },
      piezas: [{ ...planA(modo).piezas[0], ocioso }], periodo: { desde: G[0], hasta: G[3] } })
    const datos7 = (modo, activos) => ({ fechas: G, qqq: G.map(() => null), etf: G.map(() => null), spy: G.map(() => null), velas: { O: velasO }, lista: { opciones: { modo, n: 2, maxPosiciones: 1, prioridad: 'alfabetico' }, activos } })
    const A1 = act('A', [10, 10, 10, 12], [10, 10, 11, 12], [{ symbol: 'A', entryDate: G[2], entryPx: 10, exitDate: G[3], exitPx: 12, pasaPuerta: true }])
    // Concentrado máx. 1, 1.000 € + 300 €/mes, ocioso O, 1 € por orden. Día 1: los 1.000 € al ocioso al cierre: 999 / 50 = 19,98. Día 3:
    // entra A; libre = 19,98 × 55 = 1.098,90 € (todo el techo): se vende todo el ocioso (1.098,90 − 1 = 1.097,90 €) y se compra A con
    // 1.097,90 € → 1.096,90 / 10 = 109,69 acciones. Llegan los 300 € (cambio de mes) y al cierre van al ocioso: 299 / 55 = 5,436… Día 4
    // (el último): sale A a 12: 109,69 × 12 − 1 = 1.315,28 €; venta final del ocioso: 299 / 55 × 60 − 1 = 325,18 €. Final 1.640,46 €, 6 órdenes.
    const r = Pl.ejecutaPlan(plan7('concentrado', { aporta: 300 }), datos7('concentrado', [A1]))
    ok(cerca(r.valorNeto, 1315.28 + 299 / 55 * 60 - 1) && r.costes.ordenes === 6 && cerca(r.costes.pagados, 6) && r.aportado === 1300,
      `aportación al ocioso a mano: 1.640,46 € con 6 órdenes y 6 € de comisiones (${r.valorNeto}, ${r.costes.ordenes}, ${r.costes.pagados})`)
    ok(cerca(r.serie[2].patrimonio, 109.69 * 11 + 299) && cerca(r.serie[0].patrimonio, 999), `al cierre: día 1, 999 € en el ocioso; día 3, 109,69 × 11 + 5,436 × 55 = 1.505,59 € (${r.serie[2].patrimonio})`)
    ok(cerca(r.estrategias.e.dentro[2], 109.69 * 11 / (109.69 * 11 + 299)) && r.estrategias.e.dentro[0] === 0, `la franja no cuenta el ocioso como dentro (${r.estrategias.e.dentro.map(x => x.toFixed(3)).join(' · ')})`)
    // La misma con 50 € de aportación: 1 € de comisión es más del 1 % de 50 €: se quedan en liquidez. Final 1.315,28 + 50 = 1.365,28 €, 4 órdenes.
    const r2 = Pl.ejecutaPlan(plan7('concentrado', { aporta: 50 }), datos7('concentrado', [A1]))
    ok(cerca(r2.valorNeto, 1365.28) && r2.costes.ordenes === 4, `50 € no se mueven al ocioso (la orden costaría el 2 %): 1.365,28 € con 4 órdenes (${r2.valorNeto}, ${r2.costes.ordenes})`)
    // Con el ocioso en liquidez y 300 €/mes: A con 1.000 € → 999 / 10 = 99,9; 99,9 × 12 − 1 = 1.197,80 € + 300 € = 1.497,80 €, 2 órdenes.
    // §282: slots, 1.000 € + 300 €/mes, liquidez, n = 2 (A y B; B sin operaciones). Día 3: A entra con su hucha de 500 € (49,9) y luego
    // llegan los 300 €: 150 € a cada hucha. Día 4: A sale a 12: 49,9 × 12 − 1 = 597,80 €; B sigue con 650 € y A con 150 €. Final 1.397,80 €.
    const Bsin = act('B', [20, 20, 20, 20], [20, 20, 20, 20], [])
    const rs = Pl.ejecutaPlan(plan7('slots', { aporta: 300, ocioso: 'LIQUIDEZ' }), datos7('slots', [A1, Bsin]))
    ok(cerca(rs.valorNeto, 1397.8) && rs.costes.ordenes === 2 && cerca(rs.estrategias.e.operaciones[0].capital, 500), `§282 slots: la aportación va a partes iguales a las huchas; 1.397,80 € (${rs.valorNeto})`)
    const rs2 = Pl.ejecutaPlan(plan7('slots', { aporta: 300, ocioso: 'LIQUIDEZ' }), { ...datos7('slots', [{ ...A1, candidatos: [{ ...A1.candidatos[0], entryDate: G[3], exitDate: G[3], entryPx: 12, exitPx: 12 }] }, Bsin]) })
    ok(cerca(rs2.estrategias.e.operaciones[0].capital, 650), `§282 slots: una compra tras la aportación se lleva su hucha + 150 € = 650 € (${rs2.estrategias.e.operaciones[0]?.capital})`)
    const r3 = Pl.ejecutaPlan(plan7('concentrado', { aporta: 300, ocioso: 'LIQUIDEZ' }), datos7('concentrado', [A1]))
    ok(cerca(r3.valorNeto, 1497.8) && r3.costes.ordenes === 2, `con el ocioso en liquidez, la aportación espera en liquidez: 1.497,80 € (${r3.valorNeto})`)
    // Compartido n = 2, sin aportaciones. Día 1: 19,98 en el ocioso. Día 2: entra A; libre 999 €, mín(999 / 2, 999) = 499,50 €: se venden
    // 500,50 € del ocioso (10,01 a 50; 499,50 € tras el euro) y se compra A: 498,50 / 10 = 49,85. Quedan 9,97. Día 3: entra B; libre
    // 9,97 × 55 = 548,35 €, mín((548,35 + 499,50) / 2, 548,35) = 523,925 €: se venden 524,925 € (9,544… a 55) y B: 522,925 / 20 = 26,14625.
    // Día 4: A 49,85 × 12 − 1 = 597,20 €; B 26,14625 × 18 − 1 = 469,6325 €; ocioso (9,97 − 524,925 / 55) × 60 − 1. 8 órdenes.
    const A2 = act('A', [10, 10, 10, 12], [10, 10, 11, 12], [{ symbol: 'A', entryDate: G[1], entryPx: 10, exitDate: G[3], exitPx: 12, pasaPuerta: true }])
    const B2 = act('B', [20, 20, 20, 18], [20, 20, 19, 18], [{ symbol: 'B', entryDate: G[2], entryPx: 20, exitDate: G[3], exitPx: 18, pasaPuerta: true }])
    const r4 = Pl.ejecutaPlan(plan7('compartido'), datos7('compartido', [A2, B2]))
    const esp4 = 597.2 + 469.6325 + (9.97 - 524.925 / 55) * 60 - 1
    ok(cerca(r4.valorNeto, esp4) && r4.costes.ordenes === 8, `compartido vendiendo del ocioso solo lo que falta: ${esp4.toFixed(4)} € con 8 órdenes (${r4.valorNeto}, ${r4.costes.ordenes})`)
    ok(r4.estrategias.e.operaciones.map(o => o.capital.toFixed(3)).join() === '499.500,523.925', `capital de cada entrada: 499,50 € y 523,925 € (${r4.estrategias.e.operaciones.map(o => o.capital).join(', ')})`)
    ok(Pl.motivoListaNoCalculable(plan7('compartido', { ocioso: 'A' })) === Pl.AVISO_LISTA_OCIOSO_EN_LISTA, 'el ocioso no puede ser un valor de la lista, y lo dice')
    // §95: «Buy&Hold de la lista (a partes iguales)», a mano. 1.000 € el 30/1: 500 € a A (499 / 10 = 49,9) y 500 € a B (499 / 20 = 24,95).
    // El 3/2 llegan 300 €: 150 € a cada uno (14,9 de A y 7,45 de B). El 4/2, venta final: 64,8 × 12 + 32,4 × 18 − 2 = 1.358,80 €, 6 órdenes.
    const Bc = act('B', [20, 20, 20, 18], [20, 20, 19, 18], [])
    const Ev = require(R + '/lib/planes/evalua.js')
    const refBh = Ev.referenciasDe(plan7('compartido', { aporta: 300 })).find(x => x.id === 'ACTIVO')
    const rb = Pl.ejecutaPlan(refBh.plan, datos7('compartido', [A1, Bc]))
    ok(refBh.plan.piezas[0].tipo === 'cesta' && cerca(rb.valorNeto, 64.8 * 12 + 32.4 * 18 - 2) && rb.costes.ordenes === 6 && rb.aportado === 1300,
      `Buy&Hold de la lista a mano: 1.358,80 € con 6 órdenes (${rb.valorNeto}, ${rb.costes.ordenes})`)
  }

  // ── 1c · Impuestos (§92), a mano ──
  {
    const G = ['2020-12-30', '2020-12-31', '2021-01-04', '2021-06-30', '2021-07-01', '2021-07-02']
    const act = (symbol, abre, cierra, candidatos) => ({ symbol, fechas: G, abre, cierra, candidatos })
    const plan8 = (modo, ocioso) => ({ ...planA(modo), dinero: { capitalInicial: 1000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] }, impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true },
      costes: { comisionPct: 0, comisionMinEur: 0, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, piezas: [{ ...planA(modo).piezas[0], ocioso }], periodo: { desde: G[0], hasta: G[5] } })
    const datos8 = (modo, activos, O) => ({ fechas: G, qqq: G.map(() => null), etf: G.map(() => null), spy: G.map(() => null), lista: { opciones: { modo, n: 2, maxPosiciones: 1, prioridad: 'alfabetico' }, activos },
      velas: O ? { O: G.map((date, k) => ({ date, open: O[k], high: O[k], low: O[k], close: O[k], volume: 0 })) } : {} })
    // Con oro: A entra el 30/12 a 10 con 1.000 € (100 acciones) y sale el 31/12 a 20: 2.000 €, ganancia de 1.000 € en 2020. Al cierre, al
    // ocioso a 50: 40. El 1/7/2021 (abre a 60) se pagan 1.000 × 19 % = 190 € vendiendo 190 / 60 = 3,1667 del ocioso (ganancia 31,67 € en
    // 2021). Al final, 36,8333 × 60 = 2.210 €; en 2021, 31,67 + 36,8333 × 10 = 400 € de ganancia → 76 € más. Final 2.210 − 76 = 2.134 €.
    const A = act('A', [10, 10, 20, 20, 20, 20], [10, 20, 20, 20, 20, 20], [{ symbol: 'A', entryDate: G[0], entryPx: 10, exitDate: G[1], exitPx: 20, pasaPuerta: true }])
    const r = Pl.ejecutaPlan(plan8('concentrado', 'O'), datos8('concentrado', [A], [50, 50, 50, 50, 60, 60]))
    const pa = r.impuestos.porAnio
    ok(cerca(r.valorNeto, 2134, 1e-6) && cerca(pa[0].impuesto, 190) && pa[0].pagadoEl === G[4] && cerca(r.impuestos.final, 76, 1e-6) && cerca(r.impuestos.pagados, 266, 1e-6),
      `impuesto pagado con el ocioso: 190 € el 1/7/2021, 76 € al final, 2.134 € (${r.valorNeto}, ${pa.map(x => x.anio + ': ' + x.impuesto).join(' · ')})`)
    // Sin ocioso y sin liquidez: A como antes (2.000 €); B entra el 4/1 a 20 con los 2.000 € (100 acciones). El 1/7 (B abre a 19) hay que
    // pagar 190 €: se vende el 10 % de B (10 acciones × 19 = 190 €; pérdida de 10 € en 2021) y su capital baja a 1.800 €. El 2/7 sale B a 19:
    // 90 × 19 = 1.710 €; en 2021, −10 − 90 = −100 € (sin impuesto). Final 1.710 €.
    const B = act('B', [20, 20, 20, 20, 19, 19], [20, 20, 20, 20, 19, 19], [{ symbol: 'B', entryDate: G[2], entryPx: 20, exitDate: G[5], exitPx: 19, pasaPuerta: true }])
    const r2 = Pl.ejecutaPlan(plan8('concentrado', 'LIQUIDEZ'), datos8('concentrado', [A, B]))
    ok(cerca(r2.valorNeto, 1710, 1e-6) && cerca(r2.impuestos.pagados, 190, 1e-6) && cerca(r2.serie[4].patrimonio, 90 * 19, 1e-6),
      `impuesto pagado vendiendo el 10 % del valor abierto: 1.710 € (${r2.valorNeto}; al cierre del 1/7, ${r2.serie[4].patrimonio})`)
  }

  {
    // §282 · Slots, impuestos en proporción a cada hucha. Huchas de 500 €. A entra el 30/12 a 10 (50 acciones) y sale el 31/12 a 20: su
    // hucha, 1.000 € (ganancia de 500 € en 2020). B entra el 4/1 a 20 con 500 € (25 acciones). El 1/7/2021 (B abre a 20) se pagan
    // 500 × 19 % = 95 €: A vale 1.000 € y B 500 €, así que A paga 95 × 1.000 / 1.500 = 63,33 € de lo que espera y B 31,67 € vendiendo
    // 31,67 / 20 = 1,5833 acciones. El 2/7 sale B a 22: 23,4167 × 22 = 515,17 € (ganancia 2021: 23,4167 × 2 = 46,83 € → 8,90 € al final).
    // Final 936,67 + 515,17 − 8,90 = 1.442,94 €.
    const G = ['2020-12-30', '2020-12-31', '2021-01-04', '2021-06-30', '2021-07-01', '2021-07-02']
    const act = (symbol, abre, cierra, candidatos) => ({ symbol, fechas: G, abre, cierra, candidatos })
    const As = act('A', [10, 10, 20, 20, 20, 20], [10, 20, 20, 20, 20, 20], [{ symbol: 'A', entryDate: G[0], entryPx: 10, exitDate: G[1], exitPx: 20, pasaPuerta: true }])
    const Bs = act('B', [20, 20, 20, 20, 20, 22], [20, 20, 20, 20, 20, 22], [{ symbol: 'B', entryDate: G[2], entryPx: 20, exitDate: G[5], exitPx: 22, pasaPuerta: true }])
    const p = { ...planA('slots'), impuestos: { regimen: 'ES-ahorro', reglaDosMeses: true }, costes: { comisionPct: 0, comisionMinEur: 0, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } }, periodo: { desde: G[0], hasta: G[5] } }
    const r = Pl.ejecutaPlan(p, { fechas: G, qqq: G.map(() => null), etf: G.map(() => null), spy: G.map(() => null), lista: { opciones: { modo: 'slots', n: 2, prioridad: 'alfabetico' }, activos: [As, Bs] } })
    const quedanB = 25 - 95 * 500 / 1500 / 20, esp = 1000 - 95 * 1000 / 1500 + quedanB * 22 - quedanB * 2 * 0.19
    ok(cerca(r.valorNeto, esp, 1e-6) && cerca(r.impuestos.porAnio[0].impuesto, 95), `§282 slots: el impuesto de julio sale de cada hucha en proporción: ${esp.toFixed(4)} € (${r.valorNeto})`)
  }

  ok(Pa.parteOciosaLista([1, 0.5, 0]) === 0.5 && Pa.parteOciosaLista([]) === null, 'parteOciosaLista: (0 + 0,5 + 1) / 3 = 50 %')

  // ── 2 · Qué se calcula ──
  const est = E.FILAS.find(s => s.name === 'Prueba editor EMA20'); if (!est) throw new Error('falta «Prueba editor EMA20»')
  const SIMB = ['AAPL', 'AMZN', 'ASML', 'GOOGL', 'MA', 'META', 'MSFT', 'NFLX', 'NVDA', 'TSLA', 'UNH', 'V']
  const aBase = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, donde: 'lista', periodo: 'todo', capital: 10000, lista: Li.mergeLista({ simbolos: SIMB, modo: 'compartido' }) }
  {
    const p = Pa.planDe(aBase, est)   // por defecto: 300 €/mes, impuestos de España, ocioso en liquidez
    const c = Pl.planListaCalculable(p)
    ok(c.ignorado.length === 0 && Pl.motivoListaNoCalculable(p) === null && c.plan.dinero.aportaciones.frecuencia === 'mensual' && c.plan.impuestos.regimen === 'ES-ahorro',
      'por defecto (300 €/mes, impuestos de España) no se deja nada fuera: se calcula tal cual')
    const c2 = Pl.planListaCalculable(Pa.planDe({ ...aBase, ocioso: 'GLD', apalancamiento: 2 }, est))
    ok(JSON.stringify(c2.ignorado) === '["apalancamiento"]' && c2.plan.piezas[0].ocioso === 'GLD' && c2.plan.piezas[0].apalancamiento === 1 && Pl.motivoListaNoCalculable(Pa.planDe({ ...aBase, apalancamiento: 2 }, est)) === Pl.AVISO_LISTA_SIMPLE,
      'con oro y ×2: el oro se queda; el apalancamiento, todavía no')
    ok(Pl.motivoListaNoCalculable(Pl.planListaCalculable(Pa.planDe({ ...aBase, lista: { ...aBase.lista, modo: 'slots' } }, est)).plan) === null, '§282: con «Slots iguales», ya se calcula')
    ok(Pl.motivoListaNoCalculable(Pl.planListaCalculable(Pa.planDe({ ...aBase, lista: { ...aBase.lista, modo: 'positionsizing' } }, est)).plan) === Pl.AVISO_LISTA_MODO, 'con «Position Sizing»: todavía no, y lo dice')
    // §112: con el Nasdaq-100, sí; el ocioso no puede ser un valor del universo (los de la petición), aunque no esté entre los marcados.
    const pU = Pl.planListaCalculable(Pa.planDe({ ...aBase, ocioso: 'AAPL', lista: { ...aBase.lista, simbolos: ['MSFT'], universo: 'ndx_vol_10', modo: 'concentrado' } }, est)).plan
    ok(Pl.motivoListaNoCalculable(pU) === null && Pl.motivoListaNoCalculable(pU, ['AAPL', 'NVDA']) === Pl.AVISO_LISTA_OCIOSO_EN_LISTA && Pl.motivoListaNoCalculable(pU, ['NVDA']) === null,
      'con el Nasdaq-100 se calcula; el ocioso no puede ser un valor del universo (AAPL), aunque no esté marcado')
    const ER = require(R + '/lib/planes/evalua.js')
    ok(ER.referenciasDe(pU).map(x => x.id).join() === 'QQQ,SPY,LIQUIDEZ,OCIOSO_LIQUIDEZ' && ER.referenciasDe(Pa.planDe(aBase, est)).map(x => x.id).join() === 'QQQ,SPY,LIQUIDEZ,OCIOSO_LIQUIDEZ,ACTIVO',
      'con el Nasdaq-100, sin «Buy&Hold de la lista (a partes iguales)»; con «Lista manual», como antes')
    ok(Pl.planListaCalculable(Pa.planDe({ ...aBase, donde: 'accion' }, est)).ignorado.length === 0 && Pl.motivoListaNoCalculable(Pa.planDe({ ...aBase, donde: 'accion' }, est)) === null, 'con «Una acción», nada cambia')
  }

  // ── 3 · La prueba de oro ──
  const foto = require(path.join(E.DATOS, 'foto_degiro.json'))
  foto.QQQ = foto.AAPL; foto.SPY = foto.MSFT; foto.GLD = foto.MA   // GLD no está en la foto: las velas de MA con su nombre (para el ocioso)
  E.estado.foto = foto; E.estado.enCurso = false
  for (const s of Object.keys(foto)) E.llenaCache(s, { desde: '2006-01-01' })
  const H = require(R + '/pages/api/multibacktest.js').default
  { const orig = globalThis.fetch; globalThis.fetch = async (url, o) => { const m = String(url).match(/\/rest\/v1\/strategies\?id=eq\.([^&]+)/); if (m) { const s = E.ESTRATEGIAS.get(m[1]); const filas = s ? [{ code_js: s.code_js, params: s.params, name: s.name, definition: s.definition ?? null }] : []; return { ok: true, status: 200, json: async () => filas, text: async () => JSON.stringify(filas) } } return orig(url, o) } }
  const ST = E.FILAS.find(s => s.name === 'SuperTrend 10/3')
  const filtroMercado = [{ id: 'indiceEma@mercado', tipo: 'indiceEma', ambito: 'mercado', activo: true, params: { ticker: '^GSPC', periodo: 200, intervalo: 'diario' } }]
  const COMS = [{ comisionTipo: 'pct', comision: 0 }, { comisionTipo: 'pct', comision: 0.1 }, { comisionTipo: 'fija', comisionFija: 0.185 }, { comisionTipo: 'pctMin', comision: 0.1, comisionMin: 1 }]
  const CASOS = []
  for (const modo of ['slots', 'compartido', 'concentrado']) for (const com of COMS) CASOS.push({ modo, com, est })
  CASOS.push({ modo: 'slots', com: COMS[2], est: ST })   // §282
  CASOS.push({ modo: 'slots', com: COMS[3], est, periodo: 'p2' })
  CASOS.push({ modo: 'slots', com: COMS[1], est, filtros: filtroMercado, simbolos: ['AAPL', 'MSFT', 'NVDA', 'TSLA'] })
  CASOS.push({ modo: 'concentrado', com: COMS[1], est, extra: { prioridad: 'momentum', criterioUso: 'desempate', maxPosiciones: 4 } })
  CASOS.push({ modo: 'concentrado', com: COMS[2], est, extra: { prioridad: 'momentum', criterioUso: 'filtro', maxPosiciones: 4 } })
  CASOS.push({ modo: 'concentrado', com: COMS[3], est, extra: { prioridad: 'fuerza_relativa', criterioUso: 'desempate', maxPosiciones: 2 } })
  CASOS.push({ modo: 'concentrado', com: COMS[1], est, extra: { maxPosiciones: 1 } })
  CASOS.push({ modo: 'concentrado', com: COMS[1], est: ST, extra: { prioridad: 'momentum', criterioUso: 'desempate', maxPosiciones: 4 } })
  CASOS.push({ modo: 'compartido', com: COMS[2], est: ST })
  CASOS.push({ modo: 'compartido', com: COMS[1], est, periodo: 'p1' })
  CASOS.push({ modo: 'concentrado', com: COMS[1], est, periodo: 'p2', extra: { maxPosiciones: 3 } })
  CASOS.push({ modo: 'concentrado', com: COMS[2], est, filtros: filtroMercado })
  CASOS.push({ modo: 'compartido', com: COMS[3], est, filtros: filtroMercado, simbolos: ['AAPL', 'MSFT', 'NVDA', 'TSLA'] })
  let iguales = 0, peor = 0
  for (const [k, cs] of CASOS.entries()) {
    const a = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, ...cs.com, donde: 'lista', periodo: cs.periodo || 'todo', capital: 10000, aportacion: 0, impuestos: 'ninguno',
      lista: Li.mergeLista({ simbolos: cs.simbolos || SIMB, modo: cs.modo, filtros: cs.filtros || [], ...(cs.extra || {}) }) }
    const cuerpo = PD.peticionPorDentro({ a, estrategia: cs.est })
    const r = await E.llama(H, { ...cuerpo, conCandidatos: true })
    if (r.status !== 200) { ok(false, `caso ${k}: /api/multibacktest ${r.status} ${String(r.cuerpo).slice(0, 200)}`); continue }
    const j = JSON.parse(r.cuerpo), finalMc = j.compoundCurve[j.compoundCurve.length - 1].value
    const plan = Pl.planListaCalculable(Pa.planDe(a, cs.est)).plan
    const fechas = [...new Set(j.candidatosAzar.activos.flatMap(x => x.fechas))].sort()
    const res = Pl.ejecutaPlan(plan, { fechas, qqq: fechas.map(() => null), etf: fechas.map(() => null), spy: fechas.map(() => null), lista: j.candidatosAzar })
    const dif = Math.abs(res.valorNeto - finalMc); peor = Math.max(peor, dif)
    const bien = dif < 0.005
    if (bien) iguales++
    console.log(`${bien ? 'OK  ' : 'MAL '}   caso ${k} · ${cs.est.name} · ${cs.modo}${cs.extra ? ' ' + JSON.stringify(cs.extra) : ''} · ${Pa.textoComision(a)}${cs.filtros ? ' · filtro de mercado' : ''}${cs.periodo ? ' · ' + cs.periodo : ''}: por dentro ${finalMc.toFixed(2)} € · tu dinero ${res.valorNeto.toFixed(2)} € · ${res.estrategias.e.operaciones.length} operaciones · ${res.costes.ordenes} órdenes`)
  }
  // §91: con comisión 0, un ocioso de precio fijo es como la liquidez: el plan con 300 €/mes acaba igual con los dos.
  for (const [k, cs] of [{ modo: 'slots' }, { modo: 'compartido' }, { modo: 'concentrado', extra: { maxPosiciones: 4 } }, { modo: 'concentrado', extra: { prioridad: 'momentum', maxPosiciones: 2 } }].entries()) {
    const a = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, comisionTipo: 'pct', comision: 0, donde: 'lista', periodo: 'todo', capital: 10000, aportacion: 300, impuestos: 'ninguno', lista: Li.mergeLista({ simbolos: SIMB, modo: cs.modo, ...(cs.extra || {}) }) }
    const r = await E.llama(H, { ...PD.peticionPorDentro({ a, estrategia: est }), conCandidatos: true }), j = JSON.parse(r.cuerpo)
    const fechas = [...new Set(j.candidatosAzar.activos.flatMap(x => x.fechas))].sort()
    const datos = { fechas, qqq: fechas.map(() => null), etf: fechas.map(() => null), spy: fechas.map(() => null), lista: j.candidatosAzar, velas: { FIJO: fechas.map(date => ({ date, open: 100, high: 100, low: 100, close: 100, volume: 0 })) } }
    const base = Pl.planListaCalculable(Pa.planDe(a, est)).plan
    const rl = Pl.ejecutaPlan(base, datos), rf = Pl.ejecutaPlan({ ...base, piezas: base.piezas.map(x => ({ ...x, ocioso: 'FIJO' })) }, datos)
    ok(Math.abs(rl.valorNeto - rf.valorNeto) < 1e-6 && rl.aportado > 10000 && rl.estrategias.e.operaciones.length === rf.estrategias.e.operaciones.length,
      `ocioso fijo ${k} · ${cs.modo}: con liquidez ${rl.valorNeto.toFixed(2)} € · con ocioso fijo ${rf.valorNeto.toFixed(2)} € · aportado ${rl.aportado} € · ${rl.estrategias.e.operaciones.length} operaciones`)
  }
  // §112: la prueba de oro con el Nasdaq-100 (un universo de prueba sobre la foto: cada año, 5 de los 12, rotando).
  const universoPrueba = (regla, n) => ({ miembros: SIMB.map(s => ({ indice: 'NDX', simbolo: s, simbolo_yahoo: s, nombre: s, desde: '2000-01-01', hasta: null, excluido_motivo: null })),
    filas: Array.from({ length: 11 }, (_, k) => 2016 + k).flatMap(anio => Array.from({ length: n }, (_, k) => ({ regla, n: 10, anio, simbolo_yahoo: SIMB[(anio + k) % SIMB.length], posicion: k + 1, volatilidad: 50 - k }))) })
  const UD = { ndx_vol_10: universoPrueba('volatilidad', 5), ndx_mom_10: universoPrueba('momentum', 4) }
  let igualesU = 0
  const CASOS_U = [{ u: 'ndx_vol_10', com: COMS[2], extra: { maxPosiciones: 4, prioridad: 'momentum', criterioUso: 'desempate' } }, { u: 'ndx_mom_10', com: COMS[1], extra: { maxPosiciones: 2 } },
    { u: 'ndx_vol_10', com: COMS[3], extra: { maxPosiciones: 3 }, filtros: filtroMercado, periodo: 'p2' }]
  for (const [k, cs] of CASOS_U.entries()) {
    const a = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, ...cs.com, donde: 'lista', periodo: cs.periodo || 'todo', capital: 10000, aportacion: 0, impuestos: 'ninguno', lista: Li.mergeLista({ universo: cs.u, modo: 'concentrado', filtros: cs.filtros || [], ...cs.extra }) }
    const cuerpo = PD.peticionPorDentro({ a, estrategia: est, universoDatos: UD })
    const r = await E.llama(H, { ...cuerpo, conCandidatos: true })
    if (r.status !== 200) { ok(false, `Nasdaq-100 ${k}: /api/multibacktest ${r.status} ${String(r.cuerpo).slice(0, 200)}`); continue }
    const j = JSON.parse(r.cuerpo), finalMc = j.compoundCurve[j.compoundCurve.length - 1].value
    const fechas = [...new Set(j.candidatosAzar.activos.flatMap(x => x.fechas))].sort()
    const res = Pl.ejecutaPlan(Pl.planListaCalculable(Pa.planDe(a, est)).plan, { fechas, qqq: fechas.map(() => null), etf: fechas.map(() => null), spy: fechas.map(() => null), lista: j.candidatosAzar })
    const dif = Math.abs(res.valorNeto - finalMc), bien = dif < 0.005
    if (bien) igualesU++
    console.log(`${bien ? 'OK  ' : 'MAL '}   Nasdaq-100 ${k} · ${cs.u} · ${Pa.textoComision(a)}: por dentro ${finalMc.toFixed(2)} € · tu dinero ${res.valorNeto.toFixed(2)} € · ${res.estrategias.e.operaciones.length} operaciones · ${cuerpo.symbols.length} valores`)
  }
  ok(igualesU === CASOS_U.length, `LA PRUEBA DE ORO con el Nasdaq-100: «Tu dinero» = «La cartera por dentro» en ${igualesU}/${CASOS_U.length} casos`)
  ok(iguales === CASOS.length, `LA PRUEBA DE ORO: «Tu dinero» acaba con el mismo dinero que «La cartera por dentro» en ${iguales}/${CASOS.length} casos (la mayor diferencia, ${peor.toExponential(2)} €)`)

  // ── 4 · /api/plan y la pantalla ──
  const HP = require(R + '/pages/api/plan.js').default
  const aP = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, comisionTipo: 'fija', comisionFija: 0.185, donde: 'lista', periodo: 'todo', capital: 10000, aportacion: 0, impuestos: 'ninguno', lista: Li.mergeLista({ simbolos: SIMB, modo: 'concentrado', maxPosiciones: 4 }) }
  const cuerpoP = PD.peticionPorDentro({ a: aP, estrategia: est }), planP = Pl.planListaCalculable(Pa.planDe(aP, est)).plan
  const rp = await E.llama(HP, { plan: planP, curvas: true, cuerpoLista: cuerpoP })
  const jp = rp.status === 200 ? JSON.parse(rp.cuerpo) : null
  ok(!!jp && Math.abs(jp.evaluacion.plan.medidas.valorNeto - jp.finalPorDentro) < 0.005 && jp.evaluacion.referencias.map(x => x.id).join() === 'QQQ,SPY,LIQUIDEZ,OCIOSO_LIQUIDEZ,ACTIVO',
    `/api/plan con lista: ${jp ? jp.evaluacion.plan.medidas.valorNeto.toFixed(2) + ' € y «por dentro» ' + jp.finalPorDentro.toFixed(2) + ' €; comparaciones ' + jp.evaluacion.referencias.map(x => x.id).join(', ') : rp.status + ' ' + String(rp.cuerpo).slice(0, 200)}`)
  const r400 = await E.llama(HP, { plan: Pa.planDe({ ...aP, apalancamiento: 2 }, est), curvas: true, cuerpoLista: cuerpoP }), r400b = await E.llama(HP, { plan: planP, curvas: true, cuerpoLista: { ...cuerpoP, symbols: ['AAPL'] } })
  ok(r400.status === 400 && JSON.parse(r400.cuerpo).error === Pl.AVISO_LISTA_SIMPLE && r400b.status === 400 && /no corresponde/.test(JSON.parse(r400b.cuerpo).error), '/api/plan rechaza un plan apalancado y una petición de lista que no es la del plan')
  // §146: /api/plan con la lista y velas SEMANALES: pide el Backtesting semanal, sitúa cada candidato en su día con las diarias de la
  // caché y calcula. No tiene que cuadrar al céntimo con «por dentro» (allí lo de una semana pasa a la vez), pero sí parecerse; cada
  // operación cae en una sesión de su valor, al precio de la semana o al de apertura/cierre de ese día, y nunca sale antes de entrar.
  for (const modo of ['concentrado', 'compartido']) {
    const aS = { ...aP, velas: 'semanales', lista: Li.mergeLista({ simbolos: SIMB, modo, maxPosiciones: 4 }) }
    const cS = PD.peticionPorDentro({ a: aS, estrategia: est }), pS = Pl.planListaCalculable(Pa.planDe(aS, est)).plan
    const rS = await E.llama(HP, { plan: pS, curvas: true, cuerpoLista: cS }), jS = rS.status === 200 ? JSON.parse(rS.cuerpo) : null
    const opsS = jS?.evaluacion.plan.ejecucion.estrategias?.e?.operaciones || []
    const DS = require(R + '/lib/planes/datosServidor.js'), dd = await DS.cargaDiarias(SIMB, { desde: pS.periodo.desde, hasta: pS.periodo.hasta, supaUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, headers: {} })
    const vela = (s, f) => (dd.velas?.[s] || []).find(b => b.date === f)
    const enSuVela = opsS.every(o => { const ve = vela(o.symbol, o.entryDate), vs = vela(o.symbol, o.exitDate); return ve && vs && o.exitDate >= o.entryDate && o.entryPrice >= ve.low - 1e-6 && o.entryPrice <= ve.high + 1e-6 && o.exitPrice >= vs.low - 1e-6 && o.exitPrice <= vs.high + 1e-6 })
    const vn = jS?.evaluacion.plan.medidas.valorNeto, rel = jS ? Math.abs(vn / jS.finalPorDentro - 1) : null
    ok(!!jS && cS.intervalo === 'semanal' && opsS.length > 50 && enSuVela && rel < 0.25,
      `/api/plan con lista y velas semanales (${modo}): ${jS ? vn.toFixed(2) + ' € y «por dentro» ' + jS.finalPorDentro.toFixed(2) + ` € (${(rel * 100).toFixed(1)} % de diferencia); ${opsS.length} operaciones, todas dentro de la vela de su día` : rS.status + ' ' + String(rS.cuerpo).slice(0, 300)}`)
    const rMal = await E.llama(HP, { plan: pS, curvas: true, cuerpoLista: cuerpoP })
    ok(rMal.status === 400 && /no corresponde/.test(JSON.parse(rMal.cuerpo).error), `y rechaza la petición diaria para un plan semanal (${modo})`)
  }
  // §112: /api/plan con el Nasdaq-100: calcula (y cuadra con «por dentro»), sin la fila de la lista a partes iguales; rechaza otra petición
  // (otro universo o una lista manual) y un ocioso que es un valor del universo.
  {
    const aN = { ...aP, lista: Li.mergeLista({ universo: 'ndx_vol_10', modo: 'concentrado', maxPosiciones: 4 }) }
    const cN = PD.peticionPorDentro({ a: aN, estrategia: est, universoDatos: UD }), pN = Pl.planListaCalculable(Pa.planDe(aN, est)).plan
    const rN = await E.llama(HP, { plan: pN, curvas: true, cuerpoLista: cN }), jN = rN.status === 200 ? JSON.parse(rN.cuerpo) : null
    ok(!!jN && Math.abs(jN.evaluacion.plan.medidas.valorNeto - jN.finalPorDentro) < 0.005 && jN.evaluacion.referencias.map(x => x.id).join() === 'QQQ,SPY,LIQUIDEZ,OCIOSO_LIQUIDEZ' && !jN.curvas.ACTIVO,
      `/api/plan con el Nasdaq-100: ${jN ? jN.evaluacion.plan.medidas.valorNeto.toFixed(2) + ' € y «por dentro» ' + jN.finalPorDentro.toFixed(2) + ' €; comparaciones ' + jN.evaluacion.referencias.map(x => x.id).join(', ') : rN.status + ' ' + String(rN.cuerpo).slice(0, 200)}`)
    const cOtro = PD.peticionPorDentro({ a: { ...aN, lista: { ...aN.lista, universo: 'ndx_mom_10' } }, estrategia: est, universoDatos: UD })
    const rO = await E.llama(HP, { plan: pN, curvas: true, cuerpoLista: cOtro }), rM = await E.llama(HP, { plan: pN, curvas: true, cuerpoLista: cuerpoP })
    const ocU = cN.symbols.find(x => x !== Pa.planDe(aN, est).piezas[0].activo), pOc = Pl.planListaCalculable(Pa.planDe({ ...aN, ocioso: ocU }, est)).plan, rOc = await E.llama(HP, { plan: pOc, curvas: true, cuerpoLista: cN })
    ok(rO.status === 400 && /no corresponde/.test(JSON.parse(rO.cuerpo).error) && rM.status === 400 && /no corresponde/.test(JSON.parse(rM.cuerpo).error) && rOc.status === 400 && JSON.parse(rOc.cuerpo).error === Pl.AVISO_LISTA_OCIOSO_EN_LISTA,
      `/api/plan rechaza la petición de otro universo, la de una lista manual y un ocioso que está en el universo (${ocU})`)
  }
  // La pantalla, con /api/plan de verdad detrás.
  const D = require('./domFalso'); D.pon()
  { const Mod = require('module'), orig = Mod._load; const vacio = new Proxy({}, { get: (_, k) => k === '__esModule' ? true : () => null }); const nada = new Proxy(function () {}, { get: (_, k) => k === '__esModule' ? true : k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : nada, apply: () => nada, construct: () => nada })
    Mod._load = function (req, ...r) { return req === 'recharts' ? vacio : req === 'lightweight-charts' ? nada : orig.call(this, req, ...r) } }
  { const proto = Object.getPrototypeOf(globalThis.document.createElement('div')); if (!proto.querySelectorAll) { proto.querySelectorAll = () => []; proto.querySelector = () => null } }
  if (!globalThis.ResizeObserver) globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  if (!globalThis.requestAnimationFrame) { globalThis.requestAnimationFrame = (f) => setTimeout(f, 0); globalThis.cancelAnimationFrame = (t) => clearTimeout(t) }
  const React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
  const BP = require(R + '/components/BuilderPlan.js').default
  const llamadas = []
  const calcula = async (p, c) => { llamadas.push({ p, c }); const r = await E.llama(HP, { plan: p, curvas: true, cuerpoLista: c, libro: true }); const j = JSON.parse(r.cuerpo); if (r.status !== 200) throw new Error(j.error); return j }   // §343: como la app, siempre con el libro
  const aPant = { ...aP, aportacion: 300, impuestos: 'ES-ahorro', ocioso: 'GLD', apalancamiento: 2 }   // §91: con aportaciones y oro (GLD = las velas de MA, solo para probar)
  const datosLista = { watchlist: SIMB.map(s => ({ symbol: s, name: s, list_ids: [1] })), wlLists: [{ id: 1, name: 'Degiro' }], rankingData: {} }
  const b = D.monta(React.createElement(BP, { estrategias: [est], estrategiaId: est.id, datosLista, deps: { ctx: null, calcula, calculaPorDentro: async () => { throw new Error('no') } },
    inicial: { planes: [], pestana: 'n1', simbolos: ['AAPL'], pruebas: [], resultadoPrueba: { periodos: [] }, ajustes: aPant } }), RDC)
  for (let k = 0; k < 120 && !b.raiz.conAtributo('data-fila-cifras').length; k++) await D.espera(250)
  const txt = b.raiz.textContent
  ok(llamadas.length === 1 && JSON.stringify(llamadas[0].c) === JSON.stringify(PD.peticionPorDentro({ a: aPant, estrategia: est, wlData: {} })) && llamadas[0].p.impuestos.regimen === 'ES-ahorro' && llamadas[0].p.cartera.piezas[0].apalancamiento === 1 && llamadas[0].p.cartera.piezas[0].ocioso === 'GLD' && llamadas[0].p.dinero.aportaciones.frecuencia === 'mensual' && llamadas[0].p.dinero.aportaciones.importe === 300,
    'con «Tu dinero» abierta: una petición, con la misma petición de «La cartera por dentro» y el plan con 300 €/mes, el ocioso en oro e impuestos, sin apalancar')
  ok(b.raiz.conAtributo('data-fila-cifras').length === 1 && !b.raiz.conAtributo('data-oro').length, 'pinta el resultado; sin la línea «Comprobación» (con aportaciones no tiene que coincidir con «La cartera por dentro»)')
  ok(!txt.includes('Si llega una aportación con la operación abierta'), 'con lista no sale «Si llega una aportación con la operación abierta» (siempre espera en el ocioso)')
  ok((b.raiz.conAtributo('data-aviso-lista-simple')[0]?.textContent || '').startsWith('De momento, con una lista, se calcula sin apalancar: lo que falta llegará más adelante.'),
    `la línea de lo que todavía no cuenta: «${b.raiz.conAtributo('data-aviso-lista-simple')[0]?.textContent}»`)
  ok(!txt.includes('dentro de la acción') && !txt.includes('del tiempo') && !b.raiz.conAtributo('data-franja').length && !txt.includes('Buy&Hold del valor') && !b.raiz.conAtributo('data-tabla', 'caidas').length && !txt.includes('¿qué hace el ocioso?') && b.raiz.conAtributo('data-tabla', 'alternativas').length === 1,
    'sin lo que no sirve con una lista («del tiempo», la franja de una acción, Buy&Hold del valor, caídas frente al ocioso); con la tabla de comparaciones')
  const fin = Number((b.raiz.conAtributo('data-suma', 'final')[0]?.textContent.match(/([\d.]+)\s*€/) || [])[1]?.replace(/\./g, ''))
  const rp7 = await E.llama(HP, { plan: llamadas[0].p, curvas: true, cuerpoLista: llamadas[0].c }), m7 = JSON.parse(rp7.cuerpo).evaluacion.plan, m7Ref = JSON.parse(rp7.cuerpo).evaluacion.referencias
  ok(fin === Math.round(m7.medidas.valorNeto) && m7.ejecucion.aportado > 10000, `«Tienes al final» ${fin} € = el de /api/plan con 300 €/mes, oro e impuestos (${m7.medidas.valorNeto.toFixed(2)} €, aportado ${m7.ejecucion.aportado} €, impuestos ${m7.ejecucion.impuestos.pagados.toFixed(2)} €, ${m7.ejecucion.costes.ordenes} órdenes)`)
  ok(m7.ejecucion.impuestos.pagados > 0 && m7.ejecucion.impuestos.porAnio.length >= 10, `con lista, los impuestos se calculan año a año (${m7.ejecucion.impuestos.porAnio.length} años)`)
  // §93: la cifra «En el ocioso» con la parte del dinero de media y la franja de altura (un punto por día).
  {
    const cif = b.raiz.conAtributo('data-cifra', 'ocioso')[0]?.textContent || '', dentro = m7.ejecucion.estrategias.e.dentro, media = Pa.parteOciosaLista(dentro)
    const esperado = Pa.pct(media, 0)
    // §315: la franja enseña por defecto las caídas; con una parte con estrategia, el botón «Dinero ocioso» cambia a la del ocioso
    const caidas = b.raiz.conAtributo('data-franja-caidas')[0], pc = m7.ejecucion.serie.map(p => p.vl)
    let pk = 1, peor = 0; for (const v of pc) { if (v > pk) pk = v; peor = Math.min(peor, v / pk - 1) }
    ok(!!caidas && !b.raiz.conAtributo('data-franja-proporcion').length && Math.abs(Number(b.raiz.conAtributo('data-peor-caida')[0]?.getAttribute('data-peor-caida')) - peor) < 1e-12 && txt.includes('caídas de tu plan desde su máximo'),
      `por defecto, la franja «Caídas», con la peor marcada (${(peor * 100).toFixed(2)} %, la de la serie del motor)`)
    D.pulsa(b.raiz.conAtributo('data-franja-vista', 'ocioso')[0]); await D.espera(50)
    ok(cif.includes(`${esperado} de media`) && cif.includes(`de tu dinero · en valores, el ${Pa.pct(1 - media, 0)}`) && media > 0 && media < 1,
      `cifra «En el ocioso»: «${cif}» (media de ${dentro.length} días: ${(media * 100).toFixed(2)} %)`)
    const txt2 = b.raiz.textContent
    ok(Number(b.raiz.conAtributo('data-franja-proporcion')[0]?.getAttribute('data-franja-proporcion')) === dentro.length && txt2.includes('parte en valores') && txt2.includes('parte en el ocioso'),
      `franja de altura con ${dentro.length} días y su leyenda`)
  }
  // §94: «El mismo plan con el ocioso en liquidez»: fila, línea y «El ocioso añadió»; su final, el del plan con liquidez en /api/plan.
  {
    const p0 = llamadas[0].p, pLiq = { ...p0, cartera: { ...p0.cartera, piezas: p0.cartera.piezas.map(x => ({ ...x, ocioso: 'LIQUIDEZ' })) } }   // §335: formato 2
    const rl = await E.llama(HP, { plan: pLiq, curvas: true, cuerpoLista: llamadas[0].c }), finLiq = JSON.parse(rl.cuerpo).evaluacion.plan.medidas.valorNeto
    const ref = m7Ref.find(x => x.id === 'OCIOSO_LIQUIDEZ')
    const fila = b.raiz.conAtributo('data-fila', 'OCIOSO_LIQUIDEZ')[0]?.textContent || ''
    ok(!!ref && Math.abs(ref.medidas.valorNeto - finLiq) < 1e-6 && fila.includes(Pa.euros(finLiq, 0)), `fila «El mismo plan con el ocioso en liquidez»: ${Pa.euros(finLiq, 0)} (= el plan con liquidez: ${finLiq.toFixed(2)} €)`)
    D.pulsa(b.raiz.conAtributo('data-modo-anios', 'tramos')[0]); await D.espera(30)   // §343: «Por tramos», un botón de «Año a año, mes a mes y por tramos»
    const tramos = b.raiz.conAtributo('data-tabla', 'tramos')[0]?.textContent || ''
    ok(tramos.includes('El ocioso añadió') && !/—/.test(tramos) && b.raiz.conAtributo('data-linea', 'ociosoLiquidez').length === 1 && b.raiz.conAtributo('data-muestra', 'ociosoLiquidez').length === 1,
      'con oro: la línea «Ocioso en liquidez» en el gráfico y la leyenda, y «El ocioso añadió» con cifras en los dos tramos')
  }
  // §95: la fila y la línea «Buy&Hold de la lista (a partes iguales)».
  {
    const ref = m7Ref.find(x => x.id === 'ACTIVO'), fila = b.raiz.conAtributo('data-fila', 'ACTIVO')[0]?.textContent || ''
    ok(!!ref && fila.startsWith(Pa.NOMBRE_BH_LISTA) && fila.includes(Pa.euros(ref.medidas.valorNeto, 0)) && b.raiz.conAtributo('data-linea', 'activo').length === 1 && txt.includes('Buy&Hold de la lista'),
      `fila «${Pa.NOMBRE_BH_LISTA}»: ${Pa.euros(ref?.medidas.valorNeto, 0)}, y su línea en el gráfico`)
  }
  b.quita()
  // §112: la pantalla con el Nasdaq-100: lee el universo de la base (ctx de prueba), calcula «Tu dinero» con la petición del universo y
  // no enseña la fila de la lista a partes iguales.
  {
    const leidas = []
    const ctxU = { url: 'https://arnes.invalid', headers: {}, fetch: async (url) => { leidas.push(String(url)); const u = String(url), d = UD.ndx_vol_10
      const filas = /universo_screener/.test(u) ? d.filas : /universo_miembros/.test(u) ? d.miembros : []
      return { ok: true, status: 200, json: async () => filas, text: async () => JSON.stringify(filas) } } }
    const llamadasU = []
    const calculaU = async (p, c) => { llamadasU.push({ p, c }); const r = await E.llama(HP, { plan: p, curvas: true, cuerpoLista: c, libro: true }); const j = JSON.parse(r.cuerpo); if (r.status !== 200) throw new Error(j.error); return j }   // §343: como la app, siempre con el libro
    const aU = { ...aP, lista: Li.mergeLista({ universo: 'ndx_vol_10', modo: 'concentrado', maxPosiciones: 4 }) }
    const bU = D.monta(React.createElement(BP, { estrategias: [est], estrategiaId: est.id, datosLista, deps: { ctx: ctxU, calcula: calculaU, calculaPorDentro: async () => { throw new Error('no') } },
      inicial: { planes: [], pestana: 'n1', simbolos: ['AAPL'], pruebas: [], resultadoPrueba: { periodos: [] }, ajustes: aU } }), RDC)
    for (let k = 0; k < 120 && !bU.raiz.conAtributo('data-fila-cifras').length; k++) await D.espera(250)
    const txtU = bU.raiz.textContent
    ok(leidas.filter(x => /universo_screener/.test(x)).length === 1 && llamadasU.length === 1 && JSON.stringify(llamadasU[0].c) === JSON.stringify(PD.peticionPorDentro({ a: aU, estrategia: est, universoDatos: UD })) && !!llamadasU[0].c.universo,
      `con el Nasdaq-100: lee el universo una vez y calcula «Tu dinero» con su petición (${llamadasU.length} cálculo, ${llamadasU[0]?.c.symbols.length} valores)`)
    ok(bU.raiz.conAtributo('data-fila-cifras').length === 1 && !bU.raiz.conAtributo('data-fila', 'ACTIVO').length && !txtU.includes('Buy&Hold de la lista') && bU.raiz.conAtributo('data-fila', 'QQQ').length === 1 && !txtU.includes('todavía no se calcula'),
      'pinta el resultado, con Buy&Hold QQQ y sin «Buy&Hold de la lista (a partes iguales)»')
    bU.quita()
  }

  console.log(fallos ? `FALLOS: ${fallos}` : 'plan-tu-dinero-lista: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
