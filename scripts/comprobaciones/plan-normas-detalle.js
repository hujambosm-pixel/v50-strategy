// scripts/comprobaciones/plan-normas-detalle.js — lo que se ve de las REGLAS ÚNICAS de una parte Buy&Hold en «Detalle» y en el gráfico
// «Cómo crece tu dinero» (docs/builder.md §319): la tarjeta «Parte N · cuándo actuó cada regla» (una fila por regla con su franja, la tabla
// y las vueltas) y las marcas ▲ de cada regla. §345: el gráfico de lo que mira la regla, encima, y sus indicadores en «Gráficos». La corre comunes.sh. Termina en 0 si todo da lo esperado. Sin comisiones ni impuestos.
//
// A MANO (30 sesiones desde el lunes 06/01/2020; 10.000 €; una sola parte Buy&Hold 80 % B + 20 % T; cada vela abre y cierra igual):
//   B siempre a 10. T: 10 las sesiones 0–2, 5 de la 3 a la 19 y 8 desde la 20 (la 20 es el lunes 03/02, primera de febrero).
//   Regla 1: cuando T cae un 40 % desde su máximo histórico (solo una vez) → 50 % B + 50 % T; al mes vuelve a los de partida.
//   Regla 2: cuando empieza un mes nuevo → reequilibra a los pesos que tocan (es un ajuste: no queda en curso).
//   · Día 0: compra 8.000 € de B (800) y 2.000 € de T (200).
//   · Cierre del día 3 (09/01): T a 5, cae un 50 % → se arma. Actúa el día 4 (10/01): la parte vale 8.000 + 1.000 = 9.000 €; a 50/50,
//     4.500 € cada uno → vende 3.500 € de B y compra 3.500 € de T (ahora 450 B y 900 T). Movió 3.500 €.
//   · Cierre del día 19 (31/01): el día siguiente empieza febrero → regla 2. Actúa el día 20 (03/02) con T a 8: 4.500 + 7.200 = 11.700 €;
//     tocan 50/50 (la regla 1 sigue en curso): 5.850 € cada uno → vende 1.350 € de T y compra 1.350 € de B (585 B y 731,25 T). Movió 1.350 €.
//   · 1 mes desde el 10/01: el 10/02 (sesión 25). Al cierre del 10/02 acaba; el 11/02 (sesión 26) vuelve a 80/20: 11.700 € → 9.360 / 2.340
//     → vende 3.510 € de T y compra 3.510 € de B. Movió 3.510 €. Final 11.700 €.
//   · Franja de la regla 1: en curso de la sesión 4 a la 25 (22 de 30). La regla 2 nunca queda en curso: solo su raya del 03/02.
//     Ninguna en curso: sesiones 0–3 y 26–29 → 8 de 30.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const dia = (f, n) => { const out = []; for (let d = new Date(f + 'T00:00:00Z'); out.length <= n; d = new Date(d.getTime() + 864e5)) { const w = d.getUTCDay(); if (w >= 1 && w <= 5) out.push(d.toISOString().slice(0, 10)) } return out[n] }

;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), Ev = require(R + '/lib/planes/evalua.js'), Pp = require(R + '/lib/builder/planPantalla.js'), Dp = require(R + '/lib/builder/detallePlan.js')
  const React = require('react'), { renderToString } = require('react-dom/server'), PlanDetalle = require(R + '/components/PlanDetalle.js').default
  const F = Array.from({ length: 30 }, (_, k) => dia('2020-01-06', k))
  const vela = (date, px) => ({ date, open: px, high: px, low: px, close: px, volume: 1000 })
  const T = F.map((_, i) => i < 3 ? 10 : i < 20 ? 5 : 8)
  const plano = F.map(date => ({ date, open: 100, close: 100 }))
  const datos = { fechas: F, qqq: plano, spy: plano, etf: F.map(() => null), qqqVelas: plano, velas: { B: F.map(f => vela(f, 10)), T: F.map((f, i) => vela(f, T[i])) } }
  const r1 = { arma: { caida: { quien: 'T', desde: 'maxHist', pct: 40 }, veces: 'una' }, espera: null, hace: { tipo: 'pesos', pesos: [{ simbolo: 'B', peso: 0.5 }, { simbolo: 'T', peso: 0.5 }] }, acaba: { tipo: 'meses', meses: 1, a: 'partida' } }
  const r2 = { arma: { calendario: 'mes', veces: 'cada' }, espera: null, hace: { tipo: 'ahora' }, acaba: { tipo: 'momento', a: 'partida' } }
  const parte = (normas) => ({ id: 'p', tipo: 'pesos', peso: 1, pesos: [{ simbolo: 'B', peso: 0.8 }, { simbolo: 'T', peso: 0.2 }], aportaciones: 'partida', normas })
  const plan = (normas) => ({ tipo: 'plan', formato: 1, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] },
    piezas: [parte(normas)], reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null } }, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null, periodo: { desde: F[0], hasta: F[F.length - 1] } })
  const pl = plan([r1, r2])
  ok(P.validaPlan(pl).length === 0, `el plan de prueba es válido (${P.validaPlan(pl).join(' ')})`)
  const ev = Ev.evaluaPlan(pl, datos, { detalle: true, libro: true })
  ok(cerca(ev.plan.medidas.valorNeto, 11700), `final 11.700 € (${ev.plan.medidas.valorNeto})`)

  // ── 1 · «Detalle»: la tarjeta de las reglas ──
  const det = Dp.detallePlan({ evaluacion: ev }, pl), ns = det?.normas
  ok(Array.isArray(ns) && ns.length === 1 && ns[0].id === 'p' && ns[0].n === 1, `una tarjeta, la de la parte 1 (${JSON.stringify(ns?.map(x => [x.id, x.n]))})`)
  ok(det.reglas === null && det.escalones === null, 'sin las tarjetas viejas de reglas y escalones')
  const r = ns[0], [a, b] = r.reglas
  ok(a.nombre === 'Regla 1' && b.nombre === 'Regla 2' && /^Cuando T cae un 40 % desde su máximo histórico/.test(a.frase), `nombres y frases («${a.frase.slice(0, 50)}…»)`)
  ok(a.enCurso && !b.enCurso, 'la regla 1 puede quedar en curso; la 2 es un ajuste')
  ok(JSON.stringify(a.tramos.map(t => [t.i0, t.i1, t.dias])) === JSON.stringify([[4, 25, 22]]) && a.dias === 22 && b.dias === 0 && b.tramos.length === 0, `franja: regla 1 en curso de la sesión 4 a la 25 (${JSON.stringify(a.tramos.map(t => [t.i0, t.i1]))})`)
  ok(JSON.stringify(a.actuo) === '[4]' && JSON.stringify(b.actuo) === '[20]' && a.veces === 1 && b.veces === 1, `rayas: regla 1 el día 4, regla 2 el día 20 (${a.actuo} · ${b.actuo})`)
  ok(cerca(r.ninguna, 8 / 30), `ninguna en curso 8 de 30 (${r.ninguna})`)
  const [f1, f2, f3] = r.filas
  ok(r.filas.length === 3, `tres filas (${r.filas.length})`)
  ok(f1.cumple === '2020-01-09' && f1.actua === '2020-01-10' && f1.nombre === 'Regla 1' && f1.que === 'Pasa a 50 % B + 50 % T' && cerca(f1.movido, 3500) && f1.pesos === '50 % B + 50 % T', `regla 1: 09/01 → 10/01, movió 3.500 € (${JSON.stringify(f1)})`)
  ok(f2.cumple === '2020-01-31' && f2.actua === '2020-02-03' && f2.nombre === 'Regla 2' && /^Vuelve a los pesos que tocan/.test(f2.que) && cerca(f2.movido, 1350) && f2.pesos === '50 % B + 50 % T', `regla 2: 31/01 → 03/02, movió 1.350 € (${JSON.stringify(f2)})`)
  ok(f3.tipo === 'acaba' && f3.cumple === '2020-02-10' && f3.actua === '2020-02-11' && f3.que === 'Acaba: vuelve a los pesos de partida' && cerca(f3.movido, 3510) && f3.pesos === '80 % B + 20 % T', `vuelta: 10/02 → 11/02, movió 3.510 € (${JSON.stringify(f3)})`)
  ok(/«Movió» 1\.000 €/.test(Dp.AYUDA_DETALLE.normas) && /80 % SPY \+ 20 % TQQQ/.test(Dp.AYUDA_DETALLE.normas), 'su «?» con un ejemplo que cuadra (10.000 € de 90/10 a 80/20: 1.000 €)')
  const txt = Dp.textoDetalle(det, { nombre: 'Prueba' })
  ok(/CUÁNDO ACTUÓ CADA REGLA · PARTE 1/.test(txt) && /2020-01-10\tRegla 1\tPasa a 50 % B \+ 50 % T\t3500\.00 €/.test(txt) && /2020-02-11\tRegla 1\tAcaba/.test(txt), '«Copiar para Claude» las incluye')
  ok(Dp.detallePlan({ evaluacion: Ev.evaluaPlan(plan([]), datos, { detalle: true, libro: true }) }, plan([])).normas === null, 'sin reglas, no hay tarjeta')

  // ── 2 · Las marcas del gráfico ──
  const evs = Pp.eventosPlan(ev.plan.ejecucion, pl, F).filter(e => e.tipo === 'regla')
  ok(JSON.stringify(evs.map(e => [e.i, e.titulo])) === JSON.stringify([[4, 'Regla 1 · actúa'], [20, 'Regla 2 · actúa'], [26, 'Regla 1 · acaba']]), `tres marcas de reglas (${JSON.stringify(evs.map(e => [e.i, e.titulo]))})`)
  ok(/09\/01\/2020/.test(evs[0].texto) && /pasa a 50 % B \+ 50 % T/.test(evs[0].texto) && /3\.500 €/.test(evs[0].texto), `su texto (${evs[0].texto})`)
  ok(Pp.TIPOS_EVENTO.find(([k]) => k === 'regla')[1] === 'Reglas', 'en la leyenda se llaman «Reglas»')

  // ── 3 · Montaje SWC ──
  let html = ''
  try { html = renderToString(React.createElement(PlanDetalle, { detalle: det, cifras: Pp.cifrasPlan({ evaluacion: ev, ordenesReferencias: Object.fromEntries(ev.referencias.map(x => [x.id, 0])), huella: 'x' }, pl) })).replace(/<!-- -->/g, '') } catch (e) { console.error(e) }
  ok(/data-tarjeta="detalle-normas-1"/.test(html), 'la tarjeta «Parte 1 · cuándo actuó cada regla» se pinta')
  ok((html.match(/data-norma-fila="/g) || []).length === 2 && (html.match(/data-tramo-norma="1"/g) || []).length === 1 && (html.match(/data-actuo-norma="/g) || []).length === 2, 'dos filas de regla, un tramo y dos rayas')
  ok(/data-tabla="normas-1"/.test(html) && (html.match(/data-fila-norma="/g) || []).length === 3, 'la tabla con sus tres filas')
  ok(/actuaron 2 veces/.test(html) && /en curso el 73 % del tiempo/.test(html), '«actuaron 2 veces» y «en curso el 73 % del tiempo» (22 de 30)')

  ok(/data-grafico-regla="1"[^>]*data-simbolo="T"/.test(html) && /data-modo-regla="todo"/.test(html) && /data-modo-regla="trozo"/.test(html) && !/data-elige-regla=/.test(html),
    '§345: encima, el gráfico de T (lo que mira la regla 1, su caída) con «Todo el periodo» / «Un trozo»; sin elegir regla (la 2, calendario, no mira ningún símbolo)')

  // ── 4 · §345: lo que mira una regla y sus indicadores en «Gráficos» ──
  { const media = (n) => ({ c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: n } })
    const norma = { arma: { conds: [{ filas: [{ quien: 'QQQ', velas: 'diarias', si: media(3) }] }, { union: 'Y', filas: [{ quien: 'TQQQ', velas: 'semanales', si: media(5) }] }], veces: 'cada' },
      espera: null, hace: { tipo: 'partida' }, acaba: { tipo: 'cond', cond: { filas: [{ quien: 'QQQ', velas: 'diarias', si: media(4) }, { quien: 'SPY', velas: 'diarias', si: media(6) }] }, a: 'partida' } }
    const m = Dp.miraDeNorma(norma)
    ok(m.simbolo === 'QQQ' && m.filas.length === 2 && m.todas.length === 3 && m.semanales === true, `mira QQQ (su primera fila), con sus 2 filas diarias de las piezas 1 y 4; la semanal de TQQQ, aparte (${JSON.stringify([m.simbolo, m.filas.length, m.todas.length, m.semanales])})`)
    ok(Dp.miraDeNorma(r1).simbolo === 'T' && Dp.miraDeNorma(r1).filas.length === 0 && Dp.miraDeNorma(r2).simbolo === null, 'con una caída, mira su símbolo (sin filas); con el calendario, ninguno')
    const detF = { normas: [{ reglas: [{ mira: m }] }] }
    ok(Dp.filasReglasDe(detF, 'QQQ').length === 2 && Dp.filasReglasDe(detF, 'SPY').length === 1 && Dp.filasReglasDe(detF, 'TQQQ').length === 0, 'en «Gráficos»: QQQ con 2 filas, SPY con 1, TQQQ ninguna (semanal)')
    const Pd = require(R + '/components/PlanDetalle.js'), G = require(R + '/lib/indicadoresGrafico.js')
    const e1 = Pd.estConReglas(null, Dp.filasReglasDe(detF, 'QQQ')), barras = F.map((f, i) => vela(f, 10 + i))
    const g = G.graficoIndicadores(e1.def, barras, e1.valores)
    const nombres = (g?.series || []).map(x => x.nombre), s3 = (g?.series || []).find(x => /3/.test(x.nombre) && !/4/.test(x.nombre))
    ok(g?.series.length === 2 && !!s3 && cerca(s3.valores[5], (13 + 14 + 15) / 3), `las dos medias de la regla (3 y 4) se dibujan sobre QQQ (${nombres.join(' · ')}; la de 3 en la vela 5 = 14: ${s3?.valores[5]})`)
    const est = { def: { tipo: 'editor', entrada: { senal: media(9) } }, valores: { x: 1 } }
    ok(Pd.estConReglas(est, []) === est && Pd.estConReglas(null, []) === null, 'sin reglas que miren el valor, lo de siempre (la estrategia o nada)')
    const e2 = Pd.estConReglas(est, Dp.filasReglasDe(detF, 'QQQ'))
    ok(e2.def.entrada.senal.c === 'Y' && e2.def.entrada.senal.de[0] === est.def.entrada.senal && e2.valores === est.valores, 'con estrategia y reglas: se dibujan las dos (la señal de la estrategia y la de las reglas, juntas)') }

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
