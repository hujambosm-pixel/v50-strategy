// scripts/comprobaciones/plan-normas-pantalla.js — la PANTALLA de las reglas de una parte Buy&Hold (docs/builder.md §318 y §321; bocetos
// bocetos/reglas-unicas.html y bocetos/reglas-tres-piezas.html): lo puro (lib/builder/normasPesos.js: regla nueva, escalones de
// «según lo que haya caído», subir, duplicar, borrar, frases, ejemplos, abrir lo guardado convertido a 3 piezas) y el montaje con estado
// dentro del plan («3 · Reglas»: tarjetas plegadas, sus 3 piezas, la lista de condiciones con «y además / o bien», «solo si no hay otra
// en curso», la tabla de escalones, ↑, ⧉, 🗑, «Cargar un ejemplo» con su pregunta). Las corre comunes.sh. Termina en 0 si todo va bien.
//
// A MANO («+ Añadir escalón»): partida 90 % SPY + 10 % TQQQ; «según lo que haya caído», escalón 1 (10 %) → 80 SPY / 20 TQQQ. El 2 copia
// el 1 con 10 % más de caída (20 %) y 10 puntos más del que sube (TQQQ, que pesa más que en la partida): 70 / 30. El 3: 30 %, 60 / 40.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 8, tipo: 'porcentaje', motivo: 'stop' }],
  entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
  salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }],
  parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
const FOTO = { id: 'x', name: 'Cruce de medias 50/200', definition: EMA, params: { ema: 2 } }

;(async () => {
  D.pon()
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), N = require(R + '/lib/planes/normas.js'), Pa = require(R + '/lib/builder/planPantalla.js'), X = require(R + '/lib/builder/normasPesos.js'), Lt = require(R + '/lib/lotesLab.js')
  const J = (x) => Lt.jsonCanonico(x)
  const pesos = (h) => (h?.pesos || []).map(p => `${p.simbolo}:${Math.round(p.peso * 100)}`).join(',')

  // ── 1 · Lo puro ──
  {
    const b = { pesos: [{ simbolo: 'SPY', peso: 90 }, { simbolo: 'TQQQ', peso: 10 }], aportaciones: 'ahora', normas: [] }
    // §337: la regla nueva nace SIN condición (la elige Sergi), pasa a los pesos de partida y «Se queda así»; hasta elegirla, lo dice en rojo.
    const n0 = X.normaNueva(b), e0 = N.validaNormas({ normas: [n0] })
    ok(n0.arma.conds.length === 0 && n0.arma.veces === 'cada' && !n0.hace.tipo && n0.acaba.tipo === 'queda' && e0.length === 2 && /falta elegir la condición/.test(e0[0]) && /falta elegir qué hace/.test(e0[1]),
      `§337/§338: regla nueva sin condición ni «qué hace» → «${e0.join(' · ')}»`)
    const nc = X.normaNueva(b, 'caida'), nf = X.normaNueva(b, 'filas')
    ok(nc.arma.conds[0]?.caida?.quien === 'SPY' && nc.arma.conds[0].caida.modo === 'ha' && !nc.hace.tipo && nf.arma.conds.length === 0, '§338: la regla nace con la condición elegida («Cae un %» de SPY); la del catálogo, vacía (abre el catálogo)')
    // Una regla con la caída de antes, para lo que sigue.
    const r0 = { ...n0, hace: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.9 }, { simbolo: 'TQQQ', peso: 0.1 }] }, arma: { conds: [{ caida: { quien: 'SPY', desde: 'maxHist', pct: 10, modo: 'ha' } }], veces: 'cada' }, acaba: X.acabaNuevo('cond', null, b) }, q0 = r0.arma.conds[0].caida
    ok(q0.quien === 'SPY' && r0.acaba.tipo === 'cond' && r0.acaba.cond.filas[0].si.c === 'enMaximoHistorico' && N.validaNormas({ normas: [r0] }).length === 0,
      'con la condición «SPY ha caído un 10 %» y «Cuándo acaba» = cuando el SPY está en su máximo histórico; válida')
    // §322: «Una vez por caída» solo con una caída en la señal; sin ella, pasa sola a «Cada vez que pase».
    const sinCaidaV = { ...r0, arma: { conds: [{ filas: [] }], veces: 'porCaida' } }
    ok(X.vecesDe(r0).map(x => x[0]).join() === 'cada,porCaida,una' && X.vecesDe({ arma: { conds: [{ filas: [] }], veces: 'cada' } }).map(x => x[0]).join() === 'cada,una'
      && X.vecesDe(sinCaidaV).map(x => x[0]).join() === 'cada,porCaida,una' && X.ajustaVeces(sinCaidaV).arma.veces === 'cada' && X.ajustaVeces({ ...r0, arma: { ...r0.arma, veces: 'porCaida' } }).arma.veces === 'porCaida',
      '§322: «Una vez por caída» solo se ofrece con una caída en la señal (o si ya la tenía); sin caída, pasa a «Cada vez que pase»')
    // «Según lo que haya caído»: el escalón 1 toma el % de la caída; «+ Añadir escalón» dos veces.
    let r = X.ajustaEscalones({ ...r0, hace: { tipo: 'escalones', pasos: [{ pct: 99, hace: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.8 }, { simbolo: 'TQQQ', peso: 0.2 }] } }] } }, b)
    ok(r.hace.pasos[0].pct === 10, `el escalón 1 lleva el % de la caída de la pieza 1 (10, no 99): ${r.hace.pasos[0].pct}`)
    r = X.anadePaso(X.anadePaso(r, b), b)
    ok(r.hace.pasos.map(p => p.pct).join() === '10,20,30' && r.hace.pasos.map(p => pesos(p.hace)).join('|') === 'SPY:80,TQQQ:20|SPY:70,TQQQ:30|SPY:60,TQQQ:40' && N.validaNormas({ normas: [r] }).length === 0,
      `«+ Añadir escalón» dos veces: 10/20/30 % → 80/20, 70/30, 60/40 (${r.hace.pasos.map(p => pesos(p.hace)).join('|')}); válida`)
    const sinCaida = X.ajustaEscalones({ arma: { conds: [{ filas: [{ quien: 'TQQQ', si: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } }, velas: 'diarias' }] }], veces: 'cada' }, hace: { tipo: 'escalones', pasos: [{ pct: 15, hace: { tipo: 'partida' } }] }, acaba: { tipo: 'estrVende' } }, b)
    ok(sinCaida.arma.conds.length === 2 && sinCaida.arma.conds[0].caida?.pct === 15 && sinCaida.arma.conds[1].union === 'Y' && sinCaida.acaba.tipo === 'queda', 'escalones sin caída en la lista: se pone una delante (con el % del escalón 1) y «cuando la estrategia venda» pasa a «se queda así»')
    ok(X.textoHace(r.hace) === 'según lo que haya caído: con un 10 % o más, pasa a 80 % SPY + 20 % TQQQ; con un 20 %, pasa a 70 % SPY + 30 % TQQQ; con un 30 %, pasa a 60 % SPY + 40 % TQQQ', `frase de los escalones: «${X.textoHace(r.hace)}»`)
    // ↑, ⧉ y 🗑.
    const ns = [r, X.normaNueva(b)]
    const s1 = X.subeNorma(ns, 1), d = X.duplicaNorma(ns, 0), q = X.borraNorma(ns, 0)
    ok(s1.nueva === 0 && s1.normas[1].hace.tipo === 'escalones' && d.normas.length === 3 && d.nueva === 1 && J(d.normas[1]) === J(r) && q.length === 1 && !q[0].hace.tipo, '↑, ⧉ y 🗑')
    // Frases con lista.
    const fl = X.fraseNorma([{ soloLibre: true, arma: { conds: [{ caida: { quien: 'SPY', desde: 'maxHist', pct: 10, modo: 'ha' } }, { union: 'Y', cuando: 'pasa', ultimas: 5, filas: [{ quien: 'TQQQ', si: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } }, velas: 'diarias' }] }, { union: 'O', peso: { simbolo: 'TQQQ', op: 'menos', pct: 5 } }], veces: 'cada' }, hace: { tipo: 'partida' }, acaba: { tipo: 'momento' } }], 0)
    ok(/^Cuando SPY ha caído un 10 % desde su máximo histórico \(en esta caída.*\) y además TQQQ .*20.* en alguna de las últimas 5 velas o bien TQQQ pesa menos del 5 % de la parte, si no hay otra regla en curso, vuelve a los pesos de partida\.$/.test(fl), `frase de una lista: «${fl}»`)
    ok(/tu plan está un 20 % o más por debajo de su máximo/.test(X.textoCond({ caidaPlan: 20 })) && /está ahora un 10 % o más por debajo/.test(X.textoCond({ caida: { quien: 'SPY', desde: 'maxHist', pct: 10, modo: 'esta' } })) && /condición con pasos/.test(X.textoCond({ conPasos: N.validaNormas && require(R + '/lib/replay/conPasosPantalla.js').conPasosNueva('SPY') })),
      'frases de «el plan cae», «está ahora» y «con pasos»')
    // De 4 piezas a 3: «espera a» entra en la lista; un grupo de escalones de caída, una regla con su tabla; lo nuevo no cambia.
    const viejas = N.normasDesdeViejo({ pesos: [{ simbolo: 'SPY', peso: 0.9 }, { simbolo: 'TQQQ', peso: 0.1 }], volver: { cada: 'anio' },
      escalones: { mide: { quien: 'SPY', desde: 'maxHist' }, pasos: [{ pct: 10, pesos: [{ simbolo: 'SPY', peso: 0.8 }, { simbolo: 'TQQQ', peso: 0.2 }] }, { pct: 20, pesos: [{ simbolo: 'SPY', peso: 0.7 }, { simbolo: 'TQQQ', peso: 0.3 }] }],
        confirma: { filas: [{ quien: 'TQQQ', si: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } }, velas: 'diarias' }], cuando: 'pasa' }, hondo: 'directo', veces: 'una' } })
    const tres = X.enTresPiezas(viejas)
    ok(tres.length === 2 && J(tres[0].arma) === J({ conds: [{ calendario: 'anio' }], veces: 'cada' }) && tres[1].hace.tipo === 'escalones' && tres[1].hace.pasos.map(p => p.pct).join() === '10,20'
      && tres[1].arma.conds[0].caida.modo === 'ha' && tres[1].arma.conds[1].union === 'Y' && tres[1].arma.conds[1].cuando === 'pasa' && !tres[1].grupo && tres.every(x => x.espera === undefined) && N.validaNormas({ normas: tres }).length === 0,
      `4 piezas → 3: «volver cada año» y los escalones con «solo cuando» pasan a 2 reglas (${tres.map(x => x.hace.tipo).join(', ')})`)
    ok(J(X.enTresPiezas(tres)) === J(tres), 'convertir lo ya convertido no cambia nada')
    const sep = X.enTresPiezas([{ arma: { separa: 5, veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento' } }])[0]
    ok(sep.arma.cuando === 'esta' && sep.arma.conds[0].separa === 5, '«un peso se separa» suelto: se arma cualquier día que se cumple (como antes)')
    // Los ejemplos: todos en 3 piezas, válidos para el motor y de ida y vuelta idénticos.
    for (const ej of X.EJEMPLOS_NORMAS) {
      const bl = ej.bloque([FOTO]), a = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, activo: 'AAPL', ocioso: 'LIQUIDEZ', peso: 60, bloques: [{ ...Pa.bloquePesosNuevo('b2', 40), ...bl }] }
      const plan = Pa.planDe(a, FOTO)
      ok(bl.normas.every(x => Array.isArray(x.arma.conds) && x.espera === undefined && !x.grupo) && P.validaPlan(plan).length === 0 && J(Pa.planDe(Pa.ajustesDe(plan), FOTO)) === J(plan), `ejemplo «${ej.nombre}»: en 3 piezas, válido y de ida y vuelta idéntico (${P.validaPlan(plan).join(' ')})`)
    }
    // Lo de antes se abre convertido; abrirlo no es un cambio.
    const viejo = Pa.planDe({ ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, activo: 'AAPL', ocioso: 'LIQUIDEZ', peso: 60, bloques: [{ ...Pa.bloquePesosNuevo('b2', 40), pesos: [{ simbolo: 'SPY', peso: 80 }, { simbolo: 'TQQQ', peso: 20 }] }] }, FOTO)
    viejo.piezas = viejo.piezas.map(x => { if (x.tipo !== 'pesos') return x; const { normas: _n, ...y } = x; return { ...y, volver: { cada: 'anio' }, reglas: [{ filas: [{ quien: 'TQQQ', si: { c: 'caidaDesdeMaximoHistorico', p: { pct: 40 } }, velas: 'diarias' }], accion: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.6 }, { simbolo: 'TQQQ', peso: 0.4 }] }, mantenerMeses: 12, despues: { tipo: 'partida' }, repetir: 'porCaida' }] } })
    const ab = Pa.ajustesDe(viejo).bloques[0]
    ok(!ab.volver && !ab.reglas && ab.normas.length === 2 && ab.normas[0].arma.conds[0].calendario === 'anio' && ab.normas[1].acaba.tipo === 'meses' && J(Pa.planDe(Pa.ajustesDe(viejo), FOTO)) === J(X.planConNormas(viejo)),
      'un plan guardado con «volver cada año» y una regla se abre con 2 reglas en 3 piezas, igual que el guardado convertido (no cuenta como cambio)')
    // Uno ya guardado en 4 piezas (con «espera a») también se abre convertido.
    const cuatro = Pa.planDe({ ...Pa.AJUSTES_PLAN, activo: 'AAPL', aportacion: 300, activo: 'AAPL', ocioso: 'LIQUIDEZ', peso: 60, bloques: [{ ...Pa.bloquePesosNuevo('b2', 40), pesos: [{ simbolo: 'SPY', peso: 100 }] }] }, FOTO)
    cuatro.piezas = cuatro.piezas.map(x => x.tipo !== 'pesos' ? x : { ...x, normas: [{ arma: { caida: { quien: 'SPY', desde: 'maxHist', pct: 10 }, veces: 'porCaida' }, espera: { filas: [{ quien: 'SPY', si: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } }, velas: 'diarias' }], cuando: 'pasa' }, hace: { tipo: 'pesos', pesos: [{ simbolo: 'GLD', peso: 1 }] }, acaba: { tipo: 'queda' } }] })
    const ab4 = Pa.ajustesDe(cuatro).bloques[0]
    ok(ab4.normas[0].arma.conds.length === 2 && ab4.normas[0].espera === undefined && J(Pa.planDe(Pa.ajustesDe(cuatro), FOTO)) === J(X.planConNormas(cuatro)), 'uno guardado con «y luego espera a» se abre con esa condición en la lista (no cuenta como cambio)')
  }

  // ── 2 · La pantalla ──
  {
    const path = require('path'), React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
    const BP = require(R + '/components/BuilderPlan.js').default
    let pedidos = []
    const props = (ini) => ({ estrategias: [FOTO], estrategiaId: 'x', datosLista: { watchlist: [{ symbol: 'AAPL', name: 'Apple', list_ids: [] }], wlLists: [], rankingData: {} },
      deps: { ctx: null, calcula: async (...xs) => { pedidos.push(xs); throw new Error('sin motor en la prueba') } }, inicial: { planes: [], pestana: 'n1', simbolos: ['AAPL', 'SPY', 'TQQQ', 'QQQ', 'GLD'], ...ini } })
    const hasta = async (cond, max = 20000) => { const t0 = Date.now(); do { await D.espera(5); try { if (cond()) { await D.espera(5); return true } } catch (_) {} } while (Date.now() - t0 < max); return false }
    const pieza = () => pedidos[pedidos.length - 1]?.[0]?.cartera   // §335: las reglas son de la cartera (formato 2)
    const regla = () => pieza()?.normas?.[0]
    const CP = require(R + '/lib/builder/carteraPantalla.js')
    const ini = { ...Pa.AJUSTES_PLAN, cartera: { piezas: [CP.piezaActivoNueva('a1', 90, 'SPY'), CP.piezaActivoNueva('a2', 10, 'TQQQ')], aportaciones: 'ahora', normas: [] } }
    const m = D.monta(React.createElement(BP, props({ ajustes: ini })), RDC); await D.espera(60)
    const bq = () => m.raiz.conAtributo('data-reglas-cartera')[0], s3 = bq
    const boton = (id, z = bq()) => z.conAtributo('data-boton', id)[0]
    const tarjeta = (k) => bq().conAtributo('data-norma', String(k))[0]
    const porEtiqueta = (z, re) => z.todos(n => re.test(n.getAttribute('aria-label') || ''))[0]
    ok(!!s3() && /Reglas de la cartera/.test(s3().textContent) && /Sin reglas/.test(s3().textContent) && s3().conAtributo('data-ejemplo-normas').length === 1, '§335: «Reglas de la cartera»: sin reglas, con «+ Añadir regla» y «Cargar un ejemplo…»')
    // §338: «+ Añadir regla ▾» pregunta qué la pone en marcha: «Cae un % desde su máximo»; «Qué hace» en blanco, no se calcula y lo dice.
    D.pulsa(bq().conAtributo('data-boton', 'anadir-norma')[0]); await hasta(() => bq().conAtributo('data-menu-regla').length === 1); D.pulsa(bq().conAtributo('data-clase-regla', 'caida')[0]); await hasta(() => m.raiz.conAtributo('data-errores-plan').length > 0)
    { const tx = m.raiz.conAtributo('data-errores-plan')[0]?.textContent || ''
      ok(bq().conAtributo('data-norma').length === 1 && /falta elegir qué hace/.test(tx) && !/falta elegir la condición/.test(tx) && !pieza()?.normas?.length, `§338: la regla nace con su condición y «Qué hace» en blanco; no se calcula y lo dice («${tx}»)`) }
    // «Qué hace»: lo elige él (pasar a unos pesos).
    D.escribe(tarjeta(0).conAtributo('data-hace-norma')[0], 'pesos'); await hasta(() => pieza()?.normas?.length === 1)
    ok(bq().conAtributo('data-norma').length === 1 && tarjeta(0).conAtributo('data-cuerpo-norma').length === 1 && ['1', '2', '3'].every(s => tarjeta(0).conAtributo('data-pieza-norma', s).length === 1) && !tarjeta(0).conAtributo('data-pieza-norma', '4').length,
      '«+ Añadir regla»: una tarjeta abierta con sus 3 piezas')
    ok(/Cuándo da la señal/.test(tarjeta(0).textContent) && /Cuando SPY ha caído un 10 %/.test(tarjeta(0).conAtributo('data-frase-norma')[0]?.textContent || '') && regla().arma.conds[0].caida.quien === 'SPY', 'la cabecera lleva su frase («ha caído») y se calcula con ella')
    D.pulsa(boton('plegar-norma')); await hasta(() => !tarjeta(0).conAtributo('data-cuerpo-norma').length)
    ok(!tarjeta(0).conAtributo('data-cuerpo-norma').length && /Cuando SPY ha caído un 10 %/.test(tarjeta(0).textContent), 'plegada: queda la frase')
    D.pulsa(boton('plegar-norma')); await hasta(() => tarjeta(0).conAtributo('data-cuerpo-norma').length === 1)
    // 1 · Añadir una condición del catálogo: abre el catálogo; queda «y además».
    D.escribe(tarjeta(0).conAtributo('data-anadir-item-norma')[0], 'filas'); await hasta(() => m.raiz.conAtributo('data-catalogo-norma').length === 1)
    ok(m.raiz.conAtributo('data-catalogo-norma').length === 1, '«+ Añadir condición… → Una condición del catálogo» abre el catálogo')
    D.pulsa(m.raiz.conAtributo('data-cond-cat', 'precioVsMedia')[0].conAtributo('type', 'button')[0]); await hasta(() => regla()?.arma?.conds?.length === 2)
    const c1 = regla()?.arma?.conds?.[1]
    ok(!m.raiz.conAtributo('data-catalogo-norma').length && c1?.union === 'Y' && c1?.filas?.[0]?.quien === 'SPY' && N.validaNormas({ normas: pieza().normas }).length === 0, '…queda como 2.ª condición, «y además», de SPY; la regla es válida')
    D.escribe(tarjeta(0).conAtributo('data-union-item', '1')[0], 'O'); await hasta(() => regla()?.arma?.conds?.[1]?.union === 'O')
    ok(regla().arma.conds[1].union === 'O' && / o bien /.test(tarjeta(0).conAtributo('data-frase-norma')[0].textContent), '«o bien» entre las dos')
    ok(tarjeta(0).conAtributo('data-item-norma').every(z => !z.conAtributo('data-boton', 'anadir-fila-norma').length) && !tarjeta(0).conAtributo('data-cuando-item').length && !tarjeta(0).conAtributo('data-arma-cuando').length && !tarjeta(0).conAtributo('data-solo-libre').length
      && tarjeta(0).conAtributo('data-boton', 'mas-opciones').length === 3 && /\+ Añadir condición ▾/.test(tarjeta(0).conAtributo('data-anadir-item-norma')[0].textContent),
      '§322: sin «+ condición» dentro de una condición; un solo «+ Añadir condición ▾»; las opciones finas, plegadas tras «⚙ más opciones» (2 condiciones y la regla; §337: «Se queda así» no lleva)')
    D.pulsa(tarjeta(0).conAtributo('data-mas', '0-1')[0]); await hasta(() => tarjeta(0).conAtributo('data-cuando-item').length === 1)
    D.escribe(tarjeta(0).conAtributo('data-cuando-item')[0], 'pasa'); await hasta(() => regla()?.arma?.conds?.[1]?.cuando === 'pasa')
    D.escribe(porEtiqueta(tarjeta(0), /^En las últimas N velas \(condición 2/), '5'); await hasta(() => regla()?.arma?.conds?.[1]?.ultimas === 5)
    ok(regla().arma.conds[1].cuando === 'pasa' && regla().arma.conds[1].ultimas === 5 && N.validaNormas({ normas: pieza().normas }).length === 0, '«solo el día en que pasa a cumplirse» y «en las últimas 5 velas» en la condición 2')
    D.pulsa(tarjeta(0).conAtributo('data-mas', '0-1')[0]); await hasta(() => !tarjeta(0).conAtributo('data-cuando-item').length)
    ok(/cambiado: solo el día en que pasa a cumplirse · en las últimas 5 velas/.test(tarjeta(0).conAtributo('data-mas-cambiado', '0-1')[0]?.textContent || ''), '§322: plegadas, una línea dice lo cambiado')
    D.escribe(tarjeta(0).conAtributo('data-veces-norma')[0], 'porCaida'); await hasta(() => regla()?.arma?.veces === 'porCaida')
    // Cambiar la clase de la condición 1 al peso de un símbolo; añadir «el plan cae».
    D.escribe(tarjeta(0).conAtributo('data-clase-item', '0')[0], 'peso'); await hasta(() => regla()?.arma?.conds?.[0]?.peso)
    ok(J(regla().arma.conds[0]) === J({ peso: { simbolo: 'TQQQ', op: 'mas', pct: 30 } }), `condición 1 → «El peso de un símbolo en la parte»: TQQQ pesa más del 30 % (${J(regla().arma.conds[0])})`)
    ok(regla().arma.veces === 'cada' && !tarjeta(0).conAtributo('data-veces-norma')[0].options.some(o => o.textContent === 'Una vez por caída'), '§322: sin caída en la señal, «Una vez por caída» pasa a «Cada vez que pase» y ya no se ofrece')
    D.escribe(tarjeta(0).conAtributo('data-anadir-item-norma')[0], 'caidaPlan'); await hasta(() => regla()?.arma?.conds?.length === 3)
    ok(J(regla().arma.conds[2]) === J({ caidaPlan: 20, union: 'Y' }), '+ «El plan cae un % desde su máximo» (20 %), «y además»')
    D.pulsa(tarjeta(0).conAtributo('data-boton', 'quitar-item-norma')[2]); await hasta(() => regla()?.arma?.conds?.length === 2)
    D.pulsa(tarjeta(0).conAtributo('data-mas', '0-regla')[0]); await hasta(() => tarjeta(0).conAtributo('data-arma-cuando').length === 1)
    D.escribe(tarjeta(0).conAtributo('data-arma-cuando')[0], 'esta'); await hasta(() => regla()?.arma?.cuando === 'esta')
    const casilla = tarjeta(0).conAtributo('data-solo-libre')[0]; casilla.checked = true; D.escribe(casilla, 'on'); await hasta(() => regla()?.soloLibre === true)
    ok(regla().arma.conds.length === 2 && regla().arma.cuando === 'esta' && regla().soloLibre === true, '🗑 de una condición, «cualquier día que se cumpla» y «solo si no hay otra regla en curso»')
    // 2 · Qué hace → «Según lo que haya caído»: sin caída en la lista, se pone una delante.
    D.escribe(tarjeta(0).conAtributo('data-hace-norma')[0], 'escalones'); await hasta(() => regla()?.hace?.tipo === 'escalones')
    ok(regla().arma.conds[0].caida?.pct === 10 && regla().arma.conds.length === 3 && regla().hace.pasos.length === 1 && regla().hace.pasos[0].pct === 10 && tarjeta(0).conAtributo('data-paso-norma').length === 1, '«Según lo que haya caído»: pone delante «SPY ha caído un 10 %» y el escalón 1 con ese 10 %')
    D.pulsa(boton('anadir-paso-norma', tarjeta(0))); await hasta(() => regla()?.hace?.pasos?.length === 2)
    ok(regla().hace.pasos[1].pct === 20 && tarjeta(0).conAtributo('data-paso-norma').length === 2 && /2 escalones/.test(tarjeta(0).textContent) && N.validaNormas({ normas: pieza().normas }).length === 0, '«+ Añadir escalón»: el 2 con 20 %; la cabecera dice «2 escalones»; válida')
    D.escribe(porEtiqueta(tarjeta(0), /^Caída en % \(condición 1/), '12'); await hasta(() => regla()?.hace?.pasos?.[0]?.pct === 12)
    ok(regla().arma.conds[0].caida.pct === 12 && regla().hace.pasos[0].pct === 12, 'cambiar la caída de la pieza 1 cambia el escalón 1')
    // 3 · Cuándo acaba → «Vuelve tras N meses».
    D.escribe(tarjeta(0).conAtributo('data-acaba-norma')[0], 'meses'); await hasta(() => regla()?.acaba?.tipo === 'meses')
    ok(J(regla().acaba) === J({ tipo: 'meses', meses: 12, a: 'partida' }), '3 · «Vuelve tras N meses»: 12 meses, a los pesos de partida')
    // ⧉, ↑ y 🗑.
    D.pulsa(boton('duplicar-norma', tarjeta(0))); await hasta(() => pieza()?.normas?.length === 2)
    D.pulsa(boton('subir-norma', tarjeta(1))); await hasta(() => /Regla 1/.test(tarjeta(0).textContent))
    D.pulsa(boton('borrar-norma', tarjeta(0))); await hasta(() => pieza()?.normas?.length === 1)
    ok(pieza().normas.length === 1 && !m.raiz.conAtributo('data-pregunta').length, '⧉, ↑ y 🗑 (sin preguntar)')
    // «Cargar un ejemplo…» con reglas: pregunta; «Sí, cargarlo» cambia pesos y reglas.
    D.escribe(s3().conAtributo('data-ejemplo-normas')[0], 'tqqqBtal'); await hasta(() => m.raiz.conAtributo('data-boton', 'si-ejemplo').length === 1)
    ok(m.raiz.conAtributo('data-boton', 'si-ejemplo').length === 1, '«Cargar un ejemplo…» con reglas: pregunta antes')
    D.pulsa(m.raiz.conAtributo('data-boton', 'si-ejemplo')[0]); await hasta(() => pieza()?.normas?.length === 2 && pieza().pesos.length === 1)
    // §342: «Así se lee tu plan» va abajo y empieza plegado; se abre con su botón.
    { const t = m.raiz.conAtributo('data-tarjeta', 'asi-se-lee')[0]; ok(t && t.getAttribute('data-abierta') === 'no' && m.raiz.conAtributo('data-asi-abajo').length === 1, '§342: «Así se lee» abajo y plegado de entrada'); if (t && t.getAttribute('data-abierta') === 'no') { D.pulsa(m.raiz.conAtributo('data-pliega-asi')[0]); await hasta(() => m.raiz.conAtributo('data-tarjeta', 'asi-se-lee')[0]?.getAttribute('data-abierta') === 'si') } }
    ok(pieza().piezas.map(p => `${p.simbolo || p.activo}:${Math.round(p.peso * 100)}`).join(',') === 'LIQUIDEZ:100' && pieza().normas.every(x => x.soloLibre) && /TQQQ/.test(m.raiz.conAtributo('data-tarjeta', 'asi-se-lee')[0]?.textContent || ''), '«Sí, cargarlo»: TQQQ o BTAL, el primero que cruce su media')
    m.quita(); await D.espera(5)
  }

  console.log(fallos ? `plan-normas-pantalla: ${fallos} fallo(s)` : 'plan-normas-pantalla: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
