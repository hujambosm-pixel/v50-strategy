// scripts/comprobaciones/replay-senales.js — «Saltar a la señal» del Replay (lib/replay/senales.js, docs/builder.md §231) con velas
// INVENTADAS y lo esperado calculado a mano. Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// Velas planas [abre 100, máx 101, mín 99, cierre 100] (260 delante para el calentamiento) y estas 40:
//   · vela 10 cierra a 105 (> 101, máximo de las 2 anteriores) → señal de «Nuevo máximo de 2 velas».
//   · vela 12 cierra a 110 (> 106): señal, pero con la operación abierta (compró a la apertura de la 11, vende por tiempo a la de la 14).
//   · vela 30 cierra a 105 → señal.
// Estrategia: nuevo máximo de 2 velas, compra a la apertura siguiente, stop 5 %, salida por tiempo 3 velas → señales en las velas 10 y 30.
// Condición del catálogo: la vela en que PASA a cumplirse (cuentas de la SMA 3 junto a su prueba).
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const PRE = 260
const fecha = (i) => new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10)
const velasSin = (xs) => xs.map(([open, high, low, close], i) => ({ date: fecha(i), open, high, low, close, volume: 1000 }))
const PLANA = [100, 101, 99, 100]
const xs = Array.from({ length: 40 }, () => PLANA)
xs[10] = [100, 106, 99, 105]; xs[12] = [105, 111, 104, 110]; xs[30] = [100, 106, 99, 105]
const VELAS = velasSin([...Array.from({ length: PRE }, () => PLANA), ...xs])
const F = (k) => VELAS[PRE + k].date

;(async () => {
  await C0.prepara(); C0.registra(R)
  const S = require(R + '/lib/replay/senales.js')
  const { validaDefinicion } = require(R + '/lib/editor/definicion.js')
  const def = { tipo: 'editor', formato: 1, motor: 1, nombre: 'prueba', parametros: { version: 1, lista: [] },
    entrada: { senal: { c: 'nuevoMaximo', p: { n: 2 } }, orden: { tipo: 'apertura' } },
    stops: [{ id: 'porcentaje1', tipo: 'porcentaje', motivo: 'stop', pct: 5 }], salidas: [{ tipo: 'tope', velas: 3, motivo: 'tiempo' }] }
  ok(validaDefinicion(def).length === 0, 'la estrategia de prueba es válida')

  // ── Estrategia ──
  const e = S.senalesEstrategia({ def, velas: VELAS })
  ok(igual(e, [F(10), F(30)]), `estrategia: señales en las velas 10 y 30; la 12 no cuenta (operación abierta) (${JSON.stringify(e)})`)
  ok(igual(S.senalesEstrategia({ def, velas: [...VELAS.slice(0, PRE + 31), { ...VELAS[PRE + 31], enCurso: true }] }), [F(10), F(30)]), 'la vela en curso no se usa')
  // §248: las SALIDAS: compra a la apertura de la 11 y vende por tiempo (3 velas) a la de la 14; compra en la 31 y vende en la 34.
  const es = S.entradasYSalidasEstrategia({ def, velas: VELAS })
  ok(igual({ entradas: es.entradas, salidas: es.salidas }, { entradas: [F(10), F(30)], salidas: [F(14), F(34)] }), `estrategia: entradas 10 y 30, salidas 14 y 34 (${JSON.stringify(es)})`)
  // §292: y sus operaciones tal cual (día y precio de compra y de venta), para «Ejecutar solo».
  ok(es.operaciones.length === 2 && es.operaciones[0].entrada === F(11) && es.operaciones[0].salida === F(14) && es.operaciones[1].entrada === F(31) && es.operaciones[1].salida === F(34) && es.operaciones.every(o => o.pEntrada > 0 && o.pSalida > 0), `§292: sus 2 operaciones: 11→14 y 31→34 (${JSON.stringify(es.operaciones)})`)
  ok(igual(S.fechasDeSalto(es, 'ambas'), [F(10), F(14), F(30), F(34)]) && igual(S.fechasDeSalto(es, 'entradas'), [F(10), F(30)]) && igual(S.fechasDeSalto(es, 'salidas'), [F(14), F(34)]),
    'a qué salta: las dos (10, 14, 30, 34), solo entradas o solo salidas')
  ok(igual(S.marcasSalida(es.salidas, F(20)).map(m => [m.date, m.position, m.shape]), [[F(14), 'aboveBar', 'arrowDown']]), '▼ encima de la vela, solo en las salidas que ya se ven (hasta hoy)')
  // Sin mirar el futuro: con las velas solo hasta la 20, las señales hasta la 20 son las mismas.
  ok(igual(S.senalesEstrategia({ def, velas: VELAS.slice(0, PRE + 21) }), [F(10)]), 'cortando las velas en la 20, la señal de la 10 sale igual (no depende de lo que viene)')

  // §477: con la orden en el máximo de la vela de la señal, ▲ donde COMPRA y no donde la orden espera: la 10 da la señal (orden en 106);
  // la 11 llega a 101 (espera); la 12 abre a 105 y llega a 111 → compra a 106. La 30 pone otra orden en 106 que nunca se toca: sin ▲.
  const sp = S.entradasYSalidasEstrategia({ def: { ...def, entrada: { ...def.entrada, orden: { tipo: 'stop', nivel: { campo: 'high', velas: 1 } } } }, velas: VELAS })
  ok(igual(sp.entradas, [F(12)]) && sp.operaciones[0].entrada === F(12) && sp.operaciones[0].pEntrada === 106, `§477: orden en el máximo: ▲ en la vela en que compra, la 12 a 106 (${JSON.stringify([sp.entradas, sp.operaciones[0]])})`)
  ok(S.cuantasVan([F(5), F(10), F(14), F(30)], F(10), F(20)) === 2, '§477: «cuántas van» = de la vela en que empezó el Replay a hoy: la 10 y la 14')

  // ── Condición del catálogo: el cierre cruza por encima de nada… «nuevo máximo de 2 velas» como condición de un momento ──
  const fila = (si) => [{ quien: 'A', velas: 'diarias', si }]
  const velasDe = (q) => (q === 'A' ? VELAS : [])
  const fechas = VELAS.map(v => v.date)
  const c1 = S.senalesCondicion(fila({ c: 'nuevoMaximo', p: { n: 2 } }), velasDe, fechas)
  ok(igual(c1, [F(10), F(12), F(30)]), `condición «nuevo máximo de 2 velas»: 10, 12 y 30 (aquí no hay operación que la tape) (${JSON.stringify(c1)})`)
  // De estado: cierre por encima de la SMA 3. Vela 10: (100+100+105)/3 = 101,67 < 105 → sí (la 9 no). Vela 11: (100+105+100)/3 = 101,67 > 100 → no.
  // Vela 12: (105+100+110)/3 = 105 < 110 → sí. Vela 13: (100+110+100)/3 = 103,3 > 100 → no. Vela 30: sí. → 10, 12, 30.
  const c2 = S.senalesCondicion(fila({ c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 3 } }), velasDe, fechas)
  ok(igual(c2, [F(10), F(12), F(30)]), `condición de estado «cierre sobre la SMA 3»: la vela en que PASA a cumplirse: 10, 12 y 30 (${JSON.stringify(c2)})`)
  // Con una SMA 1 el cierre nunca está por encima de sí mismo → ninguna.
  ok(S.senalesCondicion(fila({ c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 1 } }), velasDe, fechas).length === 0, 'una condición que nunca se cumple: sin señales')

  // ── §240: «y además» / «o bien» ──
  // A = cierre SOBRE la SMA 3 (10, 12, 30, como arriba). B = cierre BAJO la SMA 3: vela 11: 100 < 101,67 sí (la 10 no); 12: 110 > 105 no;
  // 13: 100 < 103,33 sí; 14: 100 < (110+100+100)/3 = 103,33 sí; 15: 100 = 100 no; 31: 100 < (100+105+100)/3 = 101,67 sí (la 30 no);
  // 32: 100 < 101,67 sí; 33: 100 no. → B: 11, 13, 31.
  const sma = (lado) => ({ quien: 'A', velas: 'diarias', si: { c: 'precioVsMedia', p: { lado, tipo: 'SMA', periodo: 3 } } })
  const A = sma('encima'), Bf = sma('debajo')
  ok(igual(S.senalesCondicion([Bf], velasDe, fechas), [F(11), F(13), F(31)]), `B «cierre bajo la SMA 3» sola: 11, 13 y 31`)
  const o = S.senalesCondicion([A, { ...Bf, union: 'O' }], velasDe, fechas)
  ok(igual(o, [F(10), F(11), F(12), F(13), F(30), F(31)]), `A o bien B: cada parte por separado → 10, 11, 12, 13, 30 y 31 (un cruce cada vez) (${JSON.stringify(o)})`)
  // Si se mirara la unión entera (A ó B), se cumple del 10 al 14 y del 30 al 32 seguidos → solo 10 y 30: lo que NO queremos.
  ok(o.length === 6, 'con «o bien» no se pierden los cruces que caen seguidos (la unión entera daría solo 10 y 30)')
  ok(S.senalesCondicion([A, { ...Bf, union: 'Y' }], velasDe, fechas).length === 0, 'A y además B (nunca a la vez): ninguna')
  ok(igual(S.senalesCondicion([A, { ...Bf, union: 'Y' }, { ...A, union: 'O' }], velasDe, fechas), [F(10), F(12), F(30)]), '(A y B) o bien A: «y además» une antes → lo de A: 10, 12 y 30')
  ok(igual(S.gruposFilas([A, { ...Bf, union: 'Y' }, { ...A, union: 'O' }]).map(g => g.length), [2, 1]) && S.gruposFilas([A, { ...Bf, union: 'O' }])[1][0].union === undefined, 'grupos: (A y B) | (A); la primera fila de cada grupo, sin unión')
  ok(igual(S.senalesCondicion([A, { ...A, union: 'Y' }], velasDe, fechas), [F(10), F(12), F(30)]), 'todo con «y además»: un solo grupo, como antes')

  // ── §240: la ventana. En la señal del Replay (conO) entre filas sale el selector; en las alertas, el texto «y además» de siempre ──
  D.pon()
  const React = require(R + '/node_modules/react'), RDC = require(R + '/node_modules/react-dom/client')
  const FA = require(R + '/components/FilasAlerta.js').default
  let cambio = null
  const m = D.monta(React.createElement(FA, { simbolo: 'A', filas: [A, { ...Bf, union: 'Y' }], onCambia: f => { cambio = f }, para: 'señal', conO: true }), RDC); await D.espera(20)
  const sel = m.raiz.busca(n => n.hasAttribute && n.hasAttribute('data-union-alerta'))
  ok(sel && D.propsDe(sel).value === 'Y', 'Replay: entre la fila 1 y la 2, un selector «y además / o bien» (empieza en «y además»)')
  D.escribe(sel, 'O'); await D.espera(10)
  ok(cambio && cambio.length === 2 && cambio[1].union === 'O' && cambio[0].union === undefined, `elegir «o bien» guarda union 'O' en la fila 2 (${JSON.stringify(cambio && cambio.map(f => f.union))})`)
  m.quita()
  cambio = null
  const m2 = D.monta(React.createElement(FA, { simbolo: 'A', filas: [A, { ...Bf, union: 'O' }], onCambia: f => { cambio = f } }), RDC); await D.espera(20)
  ok(!m2.raiz.busca(n => n.hasAttribute && n.hasAttribute('data-union-alerta')) && /y además/.test(m2.raiz.textContent), 'alertas (sin conO): sin selector, el texto «y además» de siempre')
  m2.quita()

  // ── §234: los indicadores de la señal, para el gráfico ──
  // Condición «cierre sobre la SMA 3» de A: una serie SMA 3 con un valor por vela. Vela 10: (100 + 100 + 105) / 3 = 101,67.
  const g1 = S.graficoSenal({ tipo: 'condicion', filas: fila({ c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 3 } }) }, VELAS, 'A')
  ok(g1 && g1.series.length === 1 && g1.series[0].nombre === 'SMA3' && g1.series[0].panel === 'precio' && g1.series[0].valores.length === VELAS.length && Math.abs(g1.series[0].valores[PRE + 10] - 305 / 3) < 1e-9 && igual(g1.eventos, []) && igual(g1.ordenes, []),
    `condición: la SMA 3 de A, una por vela (vela 10 = 101,67), sin eventos ni órdenes (${g1 && g1.series.map(s => s.nombre)})`)
  const g2 = S.graficoSenal({ tipo: 'condicion', filas: [{ quien: 'A', velas: 'diarias', si: { c: 'mediaVsMedia', p: { tipoRapida: 'EMA', periodoRapida: 10, tipoLenta: 'EMA', periodoLenta: 20, relacion: 'cruzaArriba' } } }, { quien: 'QQQ', velas: 'diarias', si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 200 } } }] }, VELAS, 'A')
  ok(g2 && igual(g2.series.map(s => s.nombre), ['EMA10', 'EMA20']), `cruce de medias: las dos EMA (10 y 20); la fila de QQQ no se dibuja en A (${g2 && g2.series.map(s => s.nombre)})`)
  const g3 = S.graficoSenal({ tipo: 'estrategia', def: { ...def, entrada: { ...def.entrada, senal: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: 5 } } } } }, VELAS.slice(0, PRE + 21), 'A')
  ok(g3 && g3.series.some(s => s.nombre === 'EMA5' && s.valores.length === PRE + 21), `estrategia: sus series sobre el precio (la EMA 5), solo con las velas que se ven (${g3 && g3.series.map(s => s.nombre)})`)
  ok(S.graficoSenal(null, VELAS, 'A') === null && S.graficoSenal({ tipo: 'condicion', filas: [] }, VELAS, 'A') === null, 'sin señal (o sin filas): nada')
  // §293: todo lo que usa la señal, con la pieza común (lib/indicadoresGrafico.js).
  const g4 = S.graficoSenal({ tipo: 'condicion', filas: fila({ c: 'nuevoMaximo', p: { n: 2 } }) }, VELAS, 'A')
  ok(g4 && g4.series.length === 1 && g4.series[0].nombre === 'máximo de 2 velas' && g4.series[0].escalera && g4.series[0].valores[PRE + 10] === Math.max(VELAS[PRE + 8].high, VELAS[PRE + 9].high),
    `§293: «nuevo máximo de 2 velas»: su nivel, en escalera (el máximo de las 2 velas anteriores) (${g4 && g4.series.map(s => s.nombre)})`)
  const g5 = S.graficoSenal({ tipo: 'condicion', filas: fila({ c: 'rsiNivel', p: { periodo: 2, umbral: 30, lado: 'debajo' } }) }, VELAS, 'A')
  ok(g5 && g5.series.length === 1 && g5.series[0].panel === 'ind:rsi2' && g5.series[0].nombre === 'RSI (2)' && g5.series[0].niveles[0].valor === 30 && g5.series[0].valores.length === VELAS.length,
    `§293: el RSI va en SU panel, con la raya del 30 (${JSON.stringify(g5 && g5.series.map(s => [s.nombre, s.panel]))})`)
  const g6 = S.graficoSenal({ tipo: 'condicion', filas: fila({ c: 'macdSenal', p: { rapida: 3, lenta: 6, senal: 2, lado: 'encima' } }) }, VELAS, 'A')
  const h = g6 && g6.series.find(s => s.tipo === 'histograma'), ml = g6 && g6.series.find(s => s.nombre === 'MACD (3, 6, 2)'), sl = g6 && g6.series.find(s => s.nombre.endsWith('señal'))
  ok(g6 && g6.series.length === 3 && g6.series.every(s => s.panel === 'ind:macd3_6_2') && h && ml && sl && Math.abs(h.valores[PRE + 20] - (ml.valores[PRE + 20] - sl.valores[PRE + 20])) < 1e-12,
    '§293: el MACD en su panel: línea, señal e histograma (= línea − señal)')
  const g7 = S.graficoSenal({ tipo: 'condicion', filas: fila({ c: 'bollingerBanda', p: { periodo: 5, desviaciones: 2, banda: 'superior', lado: 'encima' } }) }, VELAS, 'A')
  ok(g7 && g7.series.length === 2 && g7.series.every(s => s.panel === 'precio') && g7.series[0].nombre.endsWith('superior'), '§293: Bollinger: sus dos bandas sobre el precio')

  // ── Siguiente / anterior / marcas ──
  const L = [F(10), F(12), F(30)]
  ok(S.siguienteSenal(L, F(10)) === F(12) && S.siguienteSenal(L, F(5)) === F(10) && S.siguienteSenal(L, F(30)) === null, 'la siguiente: estrictamente después de hoy; después de la última, ninguna')
  ok(S.anteriorSenal(L, F(30), F(0)) === F(12) && S.anteriorSenal(L, F(12), F(11)) === null, 'la anterior: antes de hoy y no antes del inicio del Replay')
  ok(igual(S.marcasSenal(L, F(12)).map(m => [m.date, m.shape, m.color]), [[F(10), 'arrowUp', '#bc8cff'], [F(12), 'arrowUp', '#bc8cff']]), '▲ morado solo en las señales que ya se ven (hasta hoy)')
  ok(igual(S.simbolosSenal({ tipo: 'condicion', filas: [{ quien: 'A' }, { quien: 'QQQ' }] }, 'A', () => []), ['QQQ']) &&
     igual(S.simbolosSenal({ tipo: 'estrategia', def: {} }, 'A', () => ['^GSPC', 'A']), ['^GSPC']), 'las velas que hay que pedir aparte: las de otros símbolos')

  // ── §394: cada estrategia con SUS velas aunque el Replay vaya con otras ──
  // Días de diario (lunes a viernes) desde el lunes 06/01/2020: 60 semanas planas [100, 101, 99, 100]; en la semana W = 60, el
  // miércoles [100, 106, 99, 105] y el jueves y el viernes [105, 106, 104, 105]: la semana W cierra a 105 > 101 (máximo de las 2 semanas
  // de antes) → señal SEMANAL, que se sabe al cierre del VIERNES de W. Compra a la apertura de la semana W+1 (lunes, 100), stop 5 %
  // (95: nunca), venta por tiempo 3 velas → a la apertura de la semana W+4 (lunes, 100). Después, 8 semanas planas.
  {
    const dias = [], d0 = Date.UTC(2020, 0, 6), W = 60
    for (let s = 0; s < W + 9; s++) for (let k = 0; k < 5; k++) {
      const x = s === W && k === 2 ? [100, 106, 99, 105] : s === W && k > 2 ? [105, 106, 104, 105] : PLANA
      dias.push({ date: new Date(d0 + (s * 7 + k) * 864e5).toISOString().slice(0, 10), open: x[0], high: x[1], low: x[2], close: x[3], volume: 1000 })
    }
    const dia = (s, k) => dias[s * 5 + k].date
    const { semanalesDesdeDiarias } = require(R + '/lib/velasSemanales.js')
    const sem = semanalesDesdeDiarias(dias)
    const pS = { intervalo: 'semanal' }, pD = { intervalo: 'diario' }
    // La semanal en su Replay semanal: lo de siempre (fechas en el lunes de cada semana).
    const enSem = S.entradasYSalidasEstrategia({ def, params: pS, velas: sem, intervalo: 'semanal' })
    ok(igual({ e: enSem.entradas, s: enSem.salidas }, { e: [dia(W, 0)], s: [dia(W + 4, 0)] }), `§394: semanal en un Replay semanal: señal la semana W y venta la W+4 (${JSON.stringify({ e: enSem.entradas, s: enSem.salidas })})`)
    ok(igual(S.entradasYSalidasEstrategia({ def, params: pS, velas: sem }), enSem), '§394: sin decir las velas del Replay, las de la estrategia (lo de antes)')
    // La semanal en un Replay DIARIO: señal el viernes de W; compra el lunes de W+1 a 100; venta el lunes de W+4 a 100.
    const enDia = S.entradasYSalidasEstrategia({ def, params: pS, velas: dias, intervalo: 'diario' })
    ok(igual(enDia.entradas, [dia(W, 4)]), `§394: semanal en un Replay diario: la señal, el VIERNES en que cierra su semana (${JSON.stringify(enDia.entradas)})`)
    ok(enDia.operaciones.length === 1 && enDia.operaciones[0].entrada === dia(W + 1, 0) && enDia.operaciones[0].pEntrada === 100 && enDia.operaciones[0].salida === dia(W + 4, 0) && enDia.operaciones[0].pSalida === 100 && igual(enDia.salidas, [dia(W + 4, 0)]),
      `§394: su operación en su día: compra el lunes de W+1 a 100 y vende el lunes de W+4 a 100 (${JSON.stringify(enDia.operaciones)})`)
    const mal = S.entradasYSalidasEstrategia({ def, params: pD, velas: dias })
    ok(!igual(mal.entradas, enDia.entradas), `§394: calculada con las velas diarias (lo de antes) daba otra cosa (${JSON.stringify(mal.entradas)}): por eso se calcula con sus semanas`)
    // La DIARIA en un Replay SEMANAL: con las diarias, señal el miércoles de W → su semana (lunes de W); y sin las diarias, error.
    const dEnSem = S.entradasYSalidasEstrategia({ def, params: pD, velas: sem, intervalo: 'semanal', diarias: dias })
    const soloD = S.entradasYSalidasEstrategia({ def, params: pD, velas: dias })
    ok(igual(soloD.entradas, [dia(W, 2)]) && igual(dEnSem.entradas, [dia(W, 0)]) && dEnSem.operaciones.length === soloD.operaciones.length && dEnSem.operaciones.every(o => sem.some(b => b.date === o.entrada)),
      `§394: diaria en un Replay semanal: la señal del miércoles va a su semana (${JSON.stringify(dEnSem.entradas)}); sus operaciones, en sus semanas`)
    let error = ''; try { S.entradasYSalidasEstrategia({ def, params: pD, velas: sem, intervalo: 'semanal' }) } catch (e) { error = e.message }
    ok(/diarias/.test(error), `§394: diaria en semanales sin las diarias: lo dice (${error})`)
    // Las líneas de la estrategia, llevadas a las velas del Replay sin mirar al futuro.
    const g = { series: [{ clave: 'x', valores: [10, 20] }] }
    const aD = [dia(0, 0), dia(0, 1), dia(0, 4), dia(1, 0), dia(1, 4)]
    ok(igual(S.proyectaSeries(g, [dia(0, 0), dia(1, 0)], aD, 'semanal').series[0].valores, [null, null, 10, 10, 10]),
      '§394: de semanas a días: cada día, la última semana CERRADA (el viernes, la suya; el último día visible, la anterior)')
    ok(igual(S.proyectaSeries({ series: [{ clave: 'x', valores: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }] }, dias.slice(0, 10).map(b => b.date), [dia(0, 0), dia(1, 0)], 'diario').series[0].valores, [5, 10]),
      '§394: de días a semanas: cada semana, lo de su último día')
    // §477: el dibujo de una estrategia SEMANAL en un Replay semanal lleva la media SEMANAL. SMA 3 al cierre de W: (100 + 100 + 105) ÷ 3 =
    // 101,67; la diaria de ese viernes (lo que se dibujaba) sería 105.
    const defM = { ...def, entrada: { ...def.entrada, senal: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 3 } } } }
    const gS = S.graficoSenal({ tipo: 'estrategia', def: defM, params: pS }, sem.slice(0, W + 1), 'A', {}, { intervalo: 'semanal', diarias: dias.slice(0, (W + 1) * 5) })
    const m3 = gS?.series.find(x => /SMA/.test(x.nombre || ''))?.valores
    ok(m3 && Math.abs(m3[W] - 305 / 3) < 1e-9, `§477: en semanal se dibuja la media semanal: 101,67 (${m3 && m3[W]})`)
  }

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo en verde')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
