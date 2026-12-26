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

  // La pantalla
  const mem = new Map(), almacen = { getItem: q => mem.get(q) ?? null, setItem: (q, x) => mem.set(q, x) }, pedidas = [], copias = []
  const api = async (u, o) => { const b = JSON.parse(o.body); pedidas.push(b); const n = b.definicionEditor.entrada.cancelar.p.periodo; return n === 250 ? { ok: false, status: 422, json: async () => ({ error: 'no valen' }) } : { ok: true, status: 200, json: async () => ({ r: [10, 20, n === 200 ? 20 : 18], d: [5, 6, 7], ops: 40, sp: { r: [13, 13, 13] } }) } }
  const est = { id: 'e', name: 'Mía', definition: DEF, params: '{"intervalo":"semanal"}' }, lista = { id: 'lista:1', regla: 'r', universo: 'manual', simbolos: ['AAA'], nombre: 'Lista L' }, aj = { posiciones: 10, capital: 10000, comisiones: { compra: 0.36, venta: 0, porcentaje: 0 } }
  const el = (p = {}) => React.createElement(P.default, { estrategia: est, lista, ajustes: aj, ctx: () => ({}), apiFetch: api, universos: { current: {} }, almacen, onCopia: (d, n, iv) => copias.push([d, n, iv]), ...p })
  const m = D.monta(el(), cliente), at = (a, x) => m.raiz.conAtributo(a, x); await D.hasta(() => at('data-calcular-opt').length)
  ok(/Calcular 9 casillas/.test(at('data-calcular-opt')[0].textContent) && !at('data-veredicto').length, 'sin calcular: 9 casillas por hacer y sin resultado')
  D.pulsa(at('data-calcular-opt')[0]); await D.hasta(() => pedidas.length === 9 && !at('data-parar-opt').length)
  ok(pedidas[0].definicionEditor.entrada.cancelar.p.periodo === 200 && [150, 175, 225, 250].includes(pedidas[1].definicionEditor.entrada.cancelar.p.periodo) && !('strategyId' in pedidas[0]) && pedidas[0].intervalo === 'semanal' && pedidas[0].buscador.copias === 0 && pedidas[0].cfg.sizeRules.maxPosiciones === 10 && pedidas[0].comisiones.compra === 0.36,
    'el cuerpo de «Mejores combinaciones» con la definición cambiada y las velas de la estrategia; primero la tuya y las de al lado')
  ok(at('data-veredicto')[0]?.getAttribute('data-veredicto') === 'aguanta' && /3 de 3/.test(at('data-veredicto')[0].textContent) && at('data-casilla', '250|')[0].textContent === '✕' && at('data-casilla', '200|')[0].textContent === '20,0', 'el mapa y su resultado; unos números que no valen salen con ✕ y no cuentan')
  D.pulsa(at('data-casilla', '175|')[0]); await D.espera(60); D.pulsa(at('data-copia-opt')[0])
  ok(copias[0][1] === 'Mía · SMA 175' && copias[0][0].entrada.cancelar.p.periodo === 175 && copias[0][2] === 'semanal', `una copia con esos números, sin guardar («${copias[0][1]}»)`)
  m.quita(); const mm = D.monta(el(), cliente); await D.hasta(() => mm.raiz.conAtributo('data-veredicto').length)
  ok(!mm.raiz.conAtributo('data-calcular-opt').length && pedidas.length === 9, 'al volver, lo calculado sigue ahí'); mm.quita()
  const m3 = D.monta(el({ estrategia: { ...est, definition: d2 } }), cliente); await D.hasta(() => m3.raiz.conAtributo('data-calcular-opt').length); ok(/9 casillas/.test(m3.raiz.conAtributo('data-calcular-opt')[0].textContent), 'si cambia la regla, se calcula de nuevo'); m3.quita()
  console.log(fallos ? `optimizacion: ${fallos} FALLOS` : 'optimizacion: todo bien'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error('FALLO', e); process.exit(1) })
