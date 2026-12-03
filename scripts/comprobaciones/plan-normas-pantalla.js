// scripts/comprobaciones/plan-normas-pantalla.js — la PANTALLA de las reglas únicas de una parte Buy&Hold (docs/builder.md §318; boceto
// bocetos/reglas-unicas.html, forma A): lo puro (lib/builder/normasPesos.js: escalones, subir, duplicar, borrar, frases, ejemplos, abrir
// lo de antes convertido) y el montaje con estado dentro del plan («3 · Reglas»: tarjetas plegadas, sus 4 piezas, ＋▾, ↑, ⧉, 🗑,
// «Cargar un ejemplo» con su pregunta). Las corre comunes.sh. Termina en 0 si todo da lo esperado.
//
// A MANO («＋▾ Añadir escalón»): partida 90 % SPY + 10 % TQQQ; la regla «SPY cae un 10 % → 80 SPY / 20 TQQQ». El escalón 2 copia el 1
// con 10 % más de caída (−20 %) y 10 puntos más del que sube (TQQQ, que pesa más que en la partida): 70 / 30. El 3: −30 %, 60 / 40.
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
    const r0 = X.normaNueva(b)
    ok(r0.arma.caida.quien === 'SPY' && r0.arma.caida.pct === 10 && r0.arma.veces === 'porCaida' && r0.espera === null && pesos(r0.hace) === 'SPY:90,TQQQ:10' && r0.acaba.tipo === 'cond' && r0.acaba.cond.filas[0].si.c === 'enMaximoHistorico' && N.validaNormas({ normas: [r0] }).length === 0,
      'regla nueva: SPY cae un 10 % (una vez por caída) → pasa a unos pesos (los de partida) → vuelve cuando el SPY está en su máximo histórico; válida')
    let ns = [{ ...r0, hace: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.8 }, { simbolo: 'TQQQ', peso: 0.2 }] } }]
    let e = X.anadeEscalon(ns, 0, b); e = X.anadeEscalon(e.normas, e.nueva, b); ns = e.normas
    ok(ns.length === 3 && ns.every(r => r.grupo === 'e1' && r.hondo === 'directo') && ns.map(r => r.arma.caida.pct).join() === '10,20,30' && ns.map(r => pesos(r.hace)).join('|') === 'SPY:80,TQQQ:20|SPY:70,TQQQ:30|SPY:60,TQQQ:40' && e.nueva === 2,
      `＋▾ dos veces: tres escalones −10/−20/−30 % → 80/20, 70/30, 60/40 (${ns.map(r => pesos(r.hace)).join('|')})`)
    ok(N.validaNormas({ normas: ns }).length === 0 && ns.every(r => J(r.acaba) === J(ns[0].acaba)), 'los escalones son válidos y comparten la pieza 4')
    ok(X.nombreNorma(ns, 0) === 'Escalón 1' && X.nombreNorma(ns, 2) === 'Escalón 3' && X.cuentaNormas(ns) === '3 escalones', 'se llaman «Escalón 1…3» y cuentan «3 escalones»')
    // Cambiar la pieza 4 del escalón 1 la cambia en todos.
    const ns2 = X.cambiaNorma(ns, 0, r => ({ ...r, acaba: { tipo: 'meses', meses: 12, a: 'partida' } }))
    ok(ns2.every(r => r.acaba.tipo === 'meses' && r.acaba.meses === 12) && X.esPrimeraDelGrupo(ns2, 0) && !X.esPrimeraDelGrupo(ns2, 1), 'cambiar la pieza 4 del escalón 1 la cambia en todos los escalones')
    // ↑: la regla de abajo sube por encima de todo el grupo; el grupo sube entero.
    const con = [...ns, X.normaNueva(b)]
    const s1 = X.subeNorma(con, 3), s2 = X.subeNorma(s1.normas, 2)
    ok(s1.nueva === 0 && s1.normas.map(r => r.grupo || '-').join() === '-,e1,e1,e1' && s2.nueva === 1 && s2.normas.map(r => r.grupo || '-').join() === 'e1,e1,e1,-' && X.subeNorma(con, 0).nueva === 0,
      '↑: una regla sube por encima del grupo entero; el grupo sube entero; la primera no se mueve')
    const d = X.duplicaNorma(ns, 1)
    ok(d.normas.length === 4 && d.nueva === 3 && !d.normas[3].grupo && d.normas[3].arma.caida.pct === 20 && d.normas.slice(0, 3).every(r => r.grupo === 'e1'), '⧉: una copia suelta del escalón 2, debajo del grupo')
    const q = X.borraNorma(X.borraNorma(ns, 0), 0)
    ok(q.length === 1 && !q[0].grupo && !q[0].hondo && q[0].arma.caida.pct === 30, '🗑: un grupo que se queda con una sola regla deja de ser grupo')
    // Frases.
    const lin = X.lineasNormas({ ...b, normas: ns })
    ok(lin[0] === 'La parte empieza con 90 % SPY + 10 % TQQQ; el dinero que le llega va según los pesos de ese momento.' && lin[1] === 'Escalón 1: Cuando SPY cae un 10 % desde su máximo histórico (una vez por caída), pasa a 80 % SPY + 20 % TQQQ; cuando SPY está en su máximo histórico, vuelve a los pesos de partida.' && lin.length === 5,
      `«Así se lee»: «${lin[1]}»`)
    ok(X.lineasNormas(b)[1] === 'Sin reglas: compra el primer día y mantiene hasta el final.', 'sin reglas, lo dice')
    const fe = X.fraseNorma([{ arma: { filas: [{ quien: 'SPY', si: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 200, lado: 'debajo' } }, velas: 'diarias' }], veces: 'cada' }, espera: { filas: [{ quien: 'TQQQ', si: { c: 'precioVsMedia', p: { tipo: 'EMA', periodo: 20, lado: 'encima' } }, velas: 'diarias' }], cuando: 'pasa' }, hace: { tipo: 'vender', de: 'TQQQ' }, acaba: { tipo: 'queda' } }], 0)
    ok(/espera a esto: TQQQ .*20.* \(el día en que pasa a cumplirse\); entonces vende todo TQQQ y lo reparte entre los demás y se queda así\.$/.test(fe) && !/espera a que/.test(fe), `la pieza 2 sin «espera a que … cierra»: «${fe}»`)
    // Los ejemplos: todos válidos para el motor (con una estrategia de tarjetas), y su plan también.
    for (const ej of X.EJEMPLOS_NORMAS) {
      const bl = ej.bloque([FOTO]), a = { ...Pa.AJUSTES_PLAN, activo: 'AAPL', ocioso: 'LIQUIDEZ', peso: 60, bloques: [{ ...Pa.bloquePesosNuevo('b2', 40), ...bl }] }
      const plan = Pa.planDe(a, FOTO)
      ok(P.validaPlan(plan).length === 0 && J(Pa.planDe(Pa.ajustesDe(plan), FOTO)) === J(plan), `ejemplo «${ej.nombre}»: un plan válido y de ida y vuelta idéntico (${P.validaPlan(plan).join(' ')})`)
    }
    ok(X.EJEMPLOS_NORMAS.find(z => z.id === 'todo').bloque([FOTO]).normas.length === 6 && X.cuentaNormas(X.EJEMPLOS_NORMAS.find(z => z.id === 'todo').bloque([FOTO]).normas) === '4 reglas · 2 escalones', '«Todo junto»: seis reglas (4 reglas y 2 escalones)')
    // Lo de antes se abre convertido; abrirlo no es un cambio.
    const viejo = Pa.planDe({ ...Pa.AJUSTES_PLAN, activo: 'AAPL', ocioso: 'LIQUIDEZ', peso: 60, bloques: [{ ...Pa.bloquePesosNuevo('b2', 40), pesos: [{ simbolo: 'SPY', peso: 80 }, { simbolo: 'TQQQ', peso: 20 }] }] }, FOTO)
    viejo.piezas = viejo.piezas.map(x => { if (x.tipo !== 'pesos') return x; const { normas: _n, ...y } = x; return { ...y, volver: { cada: 'anio' }, reglas: [{ filas: [{ quien: 'TQQQ', si: { c: 'caidaDesdeMaximoHistorico', p: { pct: 40 } }, velas: 'diarias' }], accion: { tipo: 'pesos', pesos: [{ simbolo: 'SPY', peso: 0.6 }, { simbolo: 'TQQQ', peso: 0.4 }] }, mantenerMeses: 12, despues: { tipo: 'partida' }, repetir: 'porCaida' }] } })
    const ab = Pa.ajustesDe(viejo).bloques[0]
    ok(!ab.volver && !ab.reglas && ab.normas.length === 2 && ab.normas[0].arma.calendario === 'anio' && ab.normas[1].acaba.tipo === 'meses' && J(Pa.planDe(Pa.ajustesDe(viejo), FOTO)) === J(X.planConNormas(viejo)),
      'un plan guardado con «volver cada año» y una regla se abre con 2 reglas únicas, igual que el guardado convertido (no cuenta como cambio)')
  }

  // ── 2 · La pantalla ──
  {
    const path = require('path'), React = require(path.join(R, 'node_modules', 'react')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
    const BP = require(R + '/components/BuilderPlan.js').default
    let pedidos = []
    const props = (ini) => ({ estrategias: [FOTO], estrategiaId: 'x', datosLista: { watchlist: [{ symbol: 'AAPL', name: 'Apple', list_ids: [] }], wlLists: [], rankingData: {} },
      deps: { ctx: null, calcula: async (...xs) => { pedidos.push(xs); throw new Error('sin motor en la prueba') } }, inicial: { planes: [], pestana: 'n1', simbolos: ['AAPL', 'SPY', 'TQQQ', 'QQQ', 'GLD'], pruebas: [], resultadoPrueba: null, ...ini } })
    const hasta = async (cond, max = 20000) => { const t0 = Date.now(); do { await D.espera(5); try { if (cond()) { await D.espera(5); return true } } catch (_) {} } while (Date.now() - t0 < max); return false }
    const pieza = () => pedidos[pedidos.length - 1]?.[0]?.piezas?.find(z => z.tipo === 'pesos')
    const ini = { activo: 'AAPL', ocioso: 'LIQUIDEZ', peso: 60, dineroLibre: 'tope', bloques: [{ ...Pa.bloquePesosNuevo('b2', 40), pesos: [{ simbolo: 'SPY', peso: 90 }, { simbolo: 'TQQQ', peso: 10 }] }] }
    const m = D.monta(React.createElement(BP, props({ ajustes: ini })), RDC); await D.espera(60)
    const bq = () => m.raiz.conAtributo('data-tipo-bloque', 'pesos')[0], s3 = () => bq().conAtributo('data-seccion-pesos', '3')[0]
    const boton = (id, z = bq()) => z.conAtributo('data-boton', id)[0]
    const tarjeta = (k) => bq().conAtributo('data-norma', String(k))[0]
    ok(!!s3() && /3 · Reglas/.test(s3().textContent) && /Sin reglas/.test(s3().textContent) && s3().conAtributo('data-ejemplo-normas').length === 1, 'sección «3 · Reglas»: sin reglas, con «+ Añadir regla» y «Cargar un ejemplo…»')
    D.pulsa(boton('anadir-norma')); await hasta(() => pieza()?.normas?.length === 1)
    ok(bq().conAtributo('data-norma').length === 1 && tarjeta(0).conAtributo('data-cuerpo-norma').length === 1 && ['1', '2', '3', '4'].every(s => tarjeta(0).conAtributo('data-pieza-norma', s).length === 1),
      '«+ Añadir regla»: una tarjeta abierta con sus 4 piezas')
    ok(/Regla 1/.test(tarjeta(0).textContent) && /Cuando SPY cae un 10 %/.test(tarjeta(0).conAtributo('data-frase-norma')[0]?.textContent || '') && pieza().normas[0].arma.caida.quien === 'SPY', 'la cabecera lleva su frase y se calcula con ella')
    // Plegar y desplegar.
    D.pulsa(boton('plegar-norma')); await hasta(() => !tarjeta(0).conAtributo('data-cuerpo-norma').length)
    ok(!tarjeta(0).conAtributo('data-cuerpo-norma').length && /Cuando SPY cae un 10 %/.test(tarjeta(0).textContent), 'plegada: queda la frase')
    D.pulsa(boton('plegar-norma')); await hasta(() => tarjeta(0).conAtributo('data-cuerpo-norma').length === 1)
    // 3 · Qué hace → «Mover un %».
    D.escribe(tarjeta(0).conAtributo('data-hace-norma')[0], 'mover'); await hasta(() => pieza()?.normas?.[0]?.hace?.tipo === 'mover')
    ok(tarjeta(0).conAtributo('data-mover-norma').length === 1 && J(pieza().normas[0].hace) === J({ tipo: 'mover', pct: 20, de: 'SPY', a: 'TQQQ', sobre: 'parte' }), '3 · «Mover un %»: 20 % de toda la parte de SPY a TQQQ')
    // 2 · Y luego espera a → «Que además se cumpla…»: abre el catálogo; se elige una condición.
    D.escribe(tarjeta(0).conAtributo('data-espera-norma')[0], 'si'); await hasta(() => m.raiz.conAtributo('data-catalogo-norma').length === 1)
    ok(m.raiz.conAtributo('data-catalogo-norma').length === 1, '2 · «Que además se cumpla…» abre el catálogo')
    D.pulsa(m.raiz.conAtributo('data-cond-cat', 'precioVsMedia')[0].conAtributo('type', 'button')[0]); await hasta(() => pieza()?.normas?.[0]?.espera?.filas?.length === 1)
    const es = pieza()?.normas?.[0]?.espera
    ok(!m.raiz.conAtributo('data-catalogo-norma').length && es?.filas?.[0]?.quien === 'SPY' && es?.cuando === 'pasa' && N.validaNormas({ normas: pieza().normas }).length === 0, '…y con la condición elegida (de SPY, «el día en que pasa a cumplirse») la regla es válida')
    // 4 · Cuándo acaba → «Vuelve tras N meses».
    D.escribe(tarjeta(0).conAtributo('data-acaba-norma')[0], 'meses'); await hasta(() => pieza()?.normas?.[0]?.acaba?.tipo === 'meses')
    ok(J(pieza().normas[0].acaba) === J({ tipo: 'meses', meses: 12, a: 'partida' }), '4 · «Vuelve tras N meses»: 12 meses, a los pesos de partida')
    // 1 · Cuándo se arma → «Empieza un mes, trimestre o año» (sin «cuántas veces»).
    D.escribe(tarjeta(0).conAtributo('data-clase-norma', 'arma')[0], 'calendario'); await hasta(() => pieza()?.normas?.[0]?.arma?.calendario === 'anio')
    ok(J(pieza().normas[0].arma) === J({ calendario: 'anio', veces: 'cada' }) && !tarjeta(0).conAtributo('data-veces-norma').length, '1 · «Empieza un año nuevo»: sin «cuántas veces» (siempre «cada vez»: si no, solo actuaría una vez)')
    D.escribe(tarjeta(0).conAtributo('data-clase-norma', 'arma')[0], 'caida'); await hasta(() => pieza()?.normas?.[0]?.arma?.caida)
    // ＋▾ escalón: la regla pasa a ser el escalón 1 y aparece el 2.
    D.pulsa(boton('anadir-escalon-norma')); await hasta(() => pieza()?.normas?.length === 2)
    ok(bq().conAtributo('data-norma').length === 2 && /Escalón 1/.test(tarjeta(0).textContent) && /Escalón 2/.test(tarjeta(1).textContent) && pieza().normas[1].arma.caida.pct === 20 && pieza().normas[1].hace.pct === 30 && /1 · |2 escalones/.test(bq().textContent),
      '＋▾: escalón 2 con −20 % y 10 puntos más (mover un 30 %), abierto; el resumen dice «2 escalones»')
    ok(tarjeta(1).conAtributo('data-acaba-grupo').length === 1 && !tarjeta(1).conAtributo('data-acaba-norma').length, 'el escalón 2 no repite la pieza 4: «la misma que el escalón 1»')
    // ⧉ y ↑.
    D.pulsa(boton('duplicar-norma', tarjeta(1))); await hasta(() => pieza()?.normas?.length === 3)
    ok(!pieza().normas[2].grupo && /Regla 3/.test(tarjeta(2).textContent), '⧉: una copia suelta debajo («Regla 3»)')
    D.pulsa(boton('subir-norma', tarjeta(2))); await hasta(() => !pieza()?.normas?.[0]?.grupo)
    ok(!pieza().normas[0].grupo && pieza().normas[1].grupo && pieza().normas[2].grupo && /Regla 1/.test(tarjeta(0).textContent), '↑: la regla sube por encima de los dos escalones')
    // 🗑 sin preguntar.
    D.pulsa(boton('borrar-norma', tarjeta(0))); await hasta(() => pieza()?.normas?.length === 2)
    ok(pieza().normas.length === 2 && !m.raiz.conAtributo('data-pregunta').length, '🗑 la borra sin preguntar')
    // «Cargar un ejemplo…» con reglas: pregunta; «Sí, cargarlo» cambia pesos y reglas.
    D.escribe(s3().conAtributo('data-ejemplo-normas')[0], 'refugio'); await hasta(() => m.raiz.conAtributo('data-boton', 'si-ejemplo').length === 1)
    ok(m.raiz.conAtributo('data-boton', 'si-ejemplo').length === 1 && /Refugio/.test(m.raiz.textContent), '«Cargar un ejemplo…» con reglas: pregunta antes')
    D.pulsa(m.raiz.conAtributo('data-boton', 'si-ejemplo')[0]); await hasta(() => pieza()?.normas?.length === 1 && pieza().pesos.length === 1)
    ok(pesos(pieza()) === 'SPY:100' && pieza().normas[0].hace.pesos[0].simbolo === 'GLD' && /100 % SPY/.test(bq().conAtributo('data-asi-se-lee')[0]?.textContent || ''), '«Sí, cargarlo»: 100 % SPY y la regla del refugio en oro')
    m.quita(); await D.espera(5)
  }

  console.log(fallos ? `plan-normas-pantalla: ${fallos} fallo(s)` : 'plan-normas-pantalla: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
