// scripts/comprobaciones/optimizacion.js — «Optimización» dentro de «Validar» (docs/builder.md §446): qué números se pueden cambiar, los pasos,
// el resultado (cuentas a mano) y la pantalla montada con estado. Las corre comunes.sh. Termina en 0 si todo da lo esperado.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'x'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const O = require(R + '/lib/optimizaListas.js'), P = require(R + '/components/OptimizacionListas.js'), React = require('react'), cliente = require('react-dom/client')
  const pm = (tipo, periodo, lado) => ({ c: 'precioVsMedia', p: { tipo, periodo, lado } })
  const DEF = { tipo: 'editor', motor: 1, formato: 1, nombre: 'P', entrada: { orden: { tipo: 'stop', nivel: { campo: 'high', velas: 1 }, ajuste: 'soloBaja' }, senal: { c: 'Y', de: [pm('SMA', 200, 'encima'), pm('EMA', 20, 'encima')] }, cancelar: pm('SMA', 200, 'debajo') },
    salidas: [], stops: [{ id: 'a', tipo: 'atrMaximo', k: 2, periodo: 14, desde: 'close', motivo: 'stop' }, { id: 't', tipo: 'trailing', si: pm('SMA', 200, 'debajo'), nivel: { campo: 'low', velas: 1 }, motivo: 'trailing_exit' }], parametros: { version: 1, lista: [] } }
  const N = O.numerosDe(DEF), sma = N[0]
  ok(sma.id === 'media|SMA|200' && sma.rutas.length === 3 && N[1].id === 'media|EMA|20' && N[1].rutas.length === 1, `la SMA 200, que sale 3 veces en la regla, es un solo número (${N.map(n => `${n.nombre} ${n.valor}`).join(' · ')})`)
  const d2 = O.conNumeros(DEF, N, { [sma.id]: 175 })
  ok(d2.entrada.senal.de[0].p.periodo === 175 && d2.entrada.cancelar.p.periodo === 175 && d2.stops[1].si.p.periodo === 175 && d2.entrada.senal.de[1].p.periodo === 20 && DEF.entrada.cancelar.p.periodo === 200, 'cambiarla la cambia en los tres sitios, deja la EMA 20 y no toca la original')
  ok(O.pasoDe({ valor: 225, entero: true }) === 25 && O.pasoDe({ valor: 20, entero: true }) === 2 && O.pasoDe({ valor: 10, entero: true }) === 1 && O.pasoDe({ valor: 2 }) === 0.5, 'los pasos: 225 → 25, 20 → 2, 10 → 1, 2 ATR → 0,5')
  const k = N.find(n => /ATR/.test(n.nombre) && n.valor === 2), m1 = O.casillas(sma), m2 = O.casillas(sma, k)
  ok(m1.xs.join() === '100,125,150,175,200,225,250,275,300' && m1.celdas.filter(c => c.vecina).map(c => c.x).join() === '150,175,225,250' && m1.celdas.find(c => c.tuya).clave === '', 'un número: 9 casillas; las 2 de cada lado deciden')
  ok(m2.celdas.length === 25 && m2.celdas.filter(c => c.vecina).length === 8 && m2.celdas.find(c => c.x === 225 && c.y === 2).clave === m1.celdas.find(c => c.x === 225).clave, 'dos números: 25 casillas y 8 vecinas; lo calculado con uno sirve con dos')
  ok(O.casillas({ ...sma, valor: 2, min: 1 }).xs.join() === '1,2,3,4,5,6', 'no se sale de lo permitido')
  // A mano, con el S&P 500 al 13: tuya 20 (ventaja 7). Vecinas 18, 17, 19, 14: ganan 4 de 4; típica (17 + 18) ÷ 2 = 17,5 → 4,5 ÷ 7 = 0,64 < 2/3 → a medias.
  const v = (tuya, vecinas) => O.veredicto({ tuya, vecinas, sp: 13 })
  ok(v(20, [18, 17, 19, 14]).nivel === 'medias' && v(20, [18, 17, 19, 14]).tipica === 17.5 && v(20, [18, 17, 19, 14]).peor === 14, 'a medias: ganan todas, pero la típica conserva el 64 % de la ventaja')
  ok(v(20, [18, 18, 19, 14]).nivel === 'aguanta', 'aguanta: 5 ÷ 7 = 71 %'); ok(v(20, [18, 18, 12, 12]).nivel === 'depende', 'depende: solo ganan 2 de 4')
  ok(v(20, [18, 18, 19, 12]).nivel === 'aguanta' && v(12, [18, 18, 18]).nivel === 'sin' && v(20, [18]) === null && v(20, [18, null, 19]).total === 2, '3 de 4 basta; sin ventaja; con una sola vecina no hay conclusión; las que no valen no cuentan')

  // La recomendación, a mano. S&P 500: 13. Casillas con dos números (5 × 5); por defecto, 14 en todo; la tuya en el centro (200, 2).
  const X = [150, 175, 200, 225, 250], Y = [1, 1.5, 2, 2.5, 3], caso = (pon, q = O.recomienda, y = k) => { const de = c => { const r = pon(c.x, c.y); return Array.isArray(r) ? { r, sp: [13, 13, 13] } : { r: [r, r, r], sp: [13, 13, 13] } }, mm = O.mapaDe(sma, y, de); return { mm, r: q(sma, y, mm, de) } }
  const zonaBuena = caso((x) => x >= 225 ? 17 : 14)   // la zona de 225: 6 casillas a 17 y 3 a 14 → 17; la de la tuya: 3 a 17 y 6 a 14 → 14
  ok(!zonaBuena.mm.nuevas.x.length && zonaBuena.r.celda?.x === 225 && zonaBuena.r.celda.y === 2 && zonaBuena.r.zonaTuya === 14 && zonaBuena.r.entre.join() === '14,17', 'recomienda la de la zona buena más parecida a la tuya (225, 2)')
  const enBorde = caso((x) => x >= 250 ? 17 : 14)   // la zona de 250, en el borde: 3 a 14 y 3 a 17 → 15,5: calcula 275 y 300; ya son 3 a 14 y 6 a 17 → 17
  ok(enBorde.mm.nuevas.x.join() === '275,300' && enBorde.r.celda?.x === 250 && enBorde.r.celda.y === 2, 'si lo mejor queda en el borde, calcula dos números más y entonces sí la recomienda (250, 2)')
  const suelta = caso((x, y) => x === 225 && y === 2 ? 30 : 14); ok(!suelta.r.celda && suelta.r.motivo === 'parecidas' && suelta.r.mejor.x === 225 && !suelta.mm.nuevas.x.length, 'un 30 suelto rodeado de 14 no se recomienda: puede ser casualidad')
  const unPeriodo = caso((x) => x === 225 || x === 250 ? [13, 21, 17] : 14); ok(!unPeriodo.r.celda && unPeriodo.r.motivo === 'periodos', 'mejor solo en un periodo: no se recomienda')
  const sinFin = caso((x) => 14 + (x - 200) / 25); ok(sinFin.mm.xs[sinFin.mm.xs.length - 1] === 350 && sinFin.mm.xs[0] === 150 && (sinFin.r.celda ? sinFin.r.celda.x < 350 : true), `si sube y sube, amplía dos veces por ese lado y para (hasta ${sinFin.mm.xs[sinFin.mm.xs.length - 1]}; recomienda ${sinFin.r.celda?.x})`)
  const tope = caso((x, y) => y <= 1 ? 17 : 14, O.recomienda, { ...k, id: 'v', valor: 1, min: 1, entero: true }); ok(tope.mm.ys.join() === '1,2,3', 'donde el número no puede seguir (1 vela) no es un borde ni se amplía')
  ok(O.recomienda(sma, k, O.casillas(sma, k), () => null) === null, 'sin calcular, no opina')

  // La pantalla
  const mem = new Map(), almacen = { getItem: q => mem.get(q) ?? null, setItem: (q, x) => mem.set(q, x) }, pedidas = [], guardadas = [], idas = []
  const api = async (u, o) => { const b = JSON.parse(o.body); pedidas.push(b); const n = b.definicionEditor.entrada.cancelar.p.periodo; return n === 250 ? { ok: false, status: 422, json: async () => ({ error: 'no valen' }) } : { ok: true, status: 200, json: async () => ({ r: [10, 20, n === 200 ? 20 : 18], d: [5, 6, 7], ops: 40, sp: { r: [13, 13, 13] } }) } }
  const est = { id: 'e', name: 'Mía', definition: DEF, params: '{"intervalo":"semanal"}' }, lista = { id: 'lista:1', regla: 'r', universo: 'manual', simbolos: ['AAA'], nombre: 'Lista L' }, aj = { posiciones: 10, capital: 10000, comisiones: { compra: 0.36, venta: 0, porcentaje: 0 } }
  const el = (p = {}) => React.createElement(P.default, { estrategia: est, lista, ajustes: aj, ctx: () => ({}), apiFetch: api, universos: { current: {} }, almacen, nombres: ['Mía', 'Otra'], onGuardaNueva: async (d, n, iv) => { guardadas.push([d, n, iv]); return { id: 'n1', name: n } }, onValidar: id => idas.push(id), ...p })
  const m = D.monta(el(), cliente), at = (a, x) => m.raiz.conAtributo(a, x); await D.hasta(() => at('data-calcular-opt').length)
  ok(/Calcular 9 casillas/.test(at('data-calcular-opt')[0].textContent) && !at('data-veredicto').length, 'sin calcular: 9 casillas por hacer y sin resultado')
  D.pulsa(at('data-calcular-opt')[0]); await D.hasta(() => pedidas.length === 9 && !at('data-parar-opt').length)
  ok(pedidas[0].definicionEditor.entrada.cancelar.p.periodo === 200 && [150, 175, 225, 250].includes(pedidas[1].definicionEditor.entrada.cancelar.p.periodo) && !('strategyId' in pedidas[0]) && pedidas[0].intervalo === 'semanal' && pedidas[0].buscador.copias === 0 && pedidas[0].cfg.sizeRules.maxPosiciones === 10 && pedidas[0].comisiones.compra === 0.36,
    'el cuerpo de «Mejores combinaciones» con la definición cambiada y las velas de la estrategia; primero la tuya y las de al lado')
  ok(at('data-veredicto')[0]?.getAttribute('data-veredicto') === 'aguanta' && /entre un 18,0 % y un 18,0 % al año: siempre más/.test(at('data-veredicto')[0].textContent) && at('data-casilla', '250|')[0].textContent === '✕' && at('data-casilla', '200|')[0].textContent === '20,0★', 'el mapa y su resultado; unos números que no valen salen con ✕ y no cuentan')
  ok(at('data-recomendacion')[0].getAttribute('data-recomendacion') === 'tuya' && /Quédate con la tuya/.test(at('data-recomendacion')[0].textContent) && /Ninguna otra casilla gana más/.test(at('data-recomendacion')[0].textContent) && !at('data-nueva-opt').length && /★ la tuya/.test(at('data-detalle-opt')[0].textContent), 'nada mejor: quédate con la tuya; mirándola, sin botón de guardar')
  ok(at('data-leyenda-opt')[0].textContent === '★Tu estrategiaLa que estás mirando', 'la leyenda: solo la tuya y la que miras')
  D.pulsa(at('data-casilla', '175|')[0]); await D.espera(60); D.pulsa(at('data-nueva-opt')[0]); await D.espera(60)
  const nom = () => at('data-nombre-nueva')[0]; ok(nom().value === 'Mía · SMA 175', 'el nombre que propone: «Mía · SMA 175»')
  D.escribe(nom(), ' otra '); await D.espera(40); D.pulsa(at('data-guardar-nueva')[0]); await D.espera(60)
  ok(/Ya tienes una/.test(at('data-fallo-nueva')[0]?.textContent) && !guardadas.length, 'un nombre repetido no se guarda')
  D.escribe(nom(), 'Mía rápida'); await D.espera(40); D.pulsa(at('data-guardar-nueva')[0]); await D.hasta(() => at('data-guardada-opt').length); D.pulsa(at('data-validar-nueva')[0])
  ok(guardadas.length === 1 && guardadas[0][1] === 'Mía rápida' && guardadas[0][0].entrada.cancelar.p.periodo === 175 && guardadas[0][2] === 'semanal' && idas.join() === 'n1' && DEF.entrada.cancelar.p.periodo === 200, 'se guarda una sola vez con sus números y sus velas, y lleva a validarla; la tuya no se toca')
  m.quita(); const mm = D.monta(el({ caidaSp: 33.9 }), cliente); await D.hasta(() => mm.raiz.conAtributo('data-veredicto').length)
  const tb = mm.raiz.conAtributo('data-detalle-opt')[0].textContent; ok(/−7,0 %−7,0 %−33,9 %/.test(tb) && /Calculado el /.test(mm.raiz.conAtributo('data-cuando-opt')[0].textContent), 'la peor caída del S&P 500 y el día en que se calculó')
  ok(!mm.raiz.conAtributo('data-calcular-opt').length && pedidas.length === 9, 'al volver, lo calculado sigue ahí'); D.pulsa(mm.raiz.conAtributo('data-rehacer-opt')[0]); await D.hasta(() => pedidas.length === 18 && mm.raiz.conAtributo('data-cuando-opt').length); ok(pedidas.length === 18, '«Volver a calcular» rehace el mapa entero'); mm.quita()
  const m3 = D.monta(el({ estrategia: { ...est, definition: d2 } }), cliente); await D.hasta(() => m3.raiz.conAtributo('data-calcular-opt').length); ok(/9 casillas/.test(m3.raiz.conAtributo('data-calcular-opt')[0].textContent), 'si cambia la regla, se calcula de nuevo'); m3.quita()
  console.log(fallos ? `optimizacion: ${fallos} FALLOS` : 'optimizacion: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
