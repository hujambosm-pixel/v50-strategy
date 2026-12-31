// scripts/comprobaciones/plan-volatilidad.js — «Ajustar según la volatilidad» en las reglas de un plan (docs/builder.md §491). Lo corre comunes.sh.
// A mano, sin comisiones ni impuestos. M (lo que se mide) alterna +x % / −x %; con 2 velas, la desviación es 2x ÷ √2 y, × √252, la
// volatilidad es x × 2 × √126: 1 % → 22,45 %; 2 % → 44,90 %; 0,5 % → 11,22 %. El objetivo es 22,45 × 1,25 = 28,06 %, así que toca:
//   hasta el 14/02/2021 (1 %) ×1,25 → del 60 %: 12,5 % en L (×3) = 7,5 % y 52,5 % en N; oro 40 %
//   del 15/02 al 14/03 (2 %) ×0,625 → N 37,5 %, liquidez 22,5 %; oro 40 %
//   desde el 15/03 (0,5 %) ×2,5, con tope 2 → 50 % en L = 30 % y N 30 %; oro 40 %
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const C0 = require('./cargador'), R = C0.RAIZ
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const cerca = (a, b, tol = 1e-6) => Number.isFinite(a) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
;(async () => {
  await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/planes/plan.js'), N = require(R + '/lib/planes/normas.js'), W = require(R + '/lib/planes/pesos.js'), T = require(R + '/lib/builder/normasPesos.js'), Dt = require(R + '/lib/builder/detallePlan.js')
  const F = []; for (let d = new Date('2020-12-01T00:00:00Z'); d.toISOString() < '2021-06-01'; d = new Date(+d + 864e5)) if (![0, 6].includes(d.getUTCDay())) F.push(d.toISOString().slice(0, 10))
  let c = 100
  const M = F.map((date, i) => { if (i) c *= 1 + (i % 2 ? 1 : -1) * (date < '2021-02-15' ? 0.01 : date < '2021-03-15' ? 0.02 : 0.005); return { date, open: c, high: c, low: c, close: c, volume: 1 } })
  const plana = (fn) => F.map(date => { const p = fn(date); return { date, open: p, high: p, low: p, close: p, volume: 1 } })
  const velas = { M, N: plana(() => 100), N2: plana(() => 20), L: plana(() => 50), G: plana(() => 10), B: plana(() => 25) }
  const plano = F.map(date => ({ date, open: 100, close: 100 }))
  const datos = (v = {}) => ({ fechas: F, qqq: plano, spy: plano, etf: F.map(() => null), velas: { ...velas, ...v } })
  const OBJ = 100 * 0.02 * Math.sqrt(126) * 1.25
  const vol = (o = {}) => ({ tipo: 'volatilidad', pct: 0.6, objetivo: OBJ, mira: 'M', velas: 2, normales: [{ simbolo: 'N', peso: 1 }], apalancado: { simbolo: 'L', veces: 3 }, tope: 2, sobra: 'LIQUIDEZ', ...o })
  const regla = (h, cal = 'mes', o = {}) => ({ arma: { conds: [{ calendario: cal }], veces: 'cada' }, hace: h, acaba: { tipo: 'momento' }, ...o })
  const act = (simbolo, peso) => ({ id: simbolo, tipo: 'activo', simbolo, peso })
  const plan = (normas, piezas = [act('N', 0.6), act('G', 0.4)], o = {}) => ({ tipo: 'plan', formato: 2, calculo: 1, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'ninguna' }, extraordinarias: [] }, impuestos: { regimen: 'ninguno', reglaDosMeses: true }, costes: null,
    periodo: { desde: '2021-01-11', hasta: '2021-05-28' }, cartera: { piezas, normas, aportaciones: 'ahora' }, ...o })
  const corre = (p, v) => { const e = P.validaPlan(p); if (e.length) throw new Error(e.join(' | ')); return P.ejecutaPlan(p, datos(v), { detalle: true }) }
  const hist = (r) => Object.values(r.pesos)[0].normas.historial
  const w = (h) => ['N', 'L', 'G', 'LIQUIDEZ'].map(s => Math.round((h.pesos[s] || 0) * 1e6) / 1e4).join('/')
  const res = (r) => hist(r).map(h => `${h.actua} ${w(h)}`).join(' · ')

  // 1 · El primer día y cada mes; un mes sin cambios no hace nada.
  const r1 = corre(plan([regla(vol())]))
  ok(res(r1) === '2021-01-11 52.5/7.5/40/0 · 2021-03-01 37.5/0/40/22.5 · 2021-04-01 30/30/40/0', `cada mes: ${res(r1)}`)
  ok(cerca(hist(r1)[0].vol, OBJ / 1.25) && cerca(hist(r1)[0].mult, 1.25) && hist(r1)[0].inicio === true && cerca(hist(r1)[1].mult, 0.625) && hist(r1)[2].mult === 2, 'apunta la volatilidad (22,45 %) y el multiplicador (×1,25 · ×0,625 · ×2 por el tope)')
  ok(cerca(r1.patrimonio, 10000), `con los precios quietos, 10.000 € (${r1.patrimonio})`)
  // 2 · El dinero de verdad: L sube un 10 % el 10/02 (lleva 7,5 %) → +75 €; N baja un 10 % el 10/03 (lleva 37,5 % de 10.075) → −377,81 €.
  const r2 = corre(plan([regla(vol())]), { L: plana(f => f < '2021-02-10' ? 50 : 55), N: plana(f => f < '2021-03-10' ? 100 : 90) })
  ok(cerca(r2.patrimonio, 10075 - 377.8125), `10.000 + 75 − 377,81 = 9.697,19 € (${r2.patrimonio})`)
  // 3 · Margen: de ×1,25 a ×0,625 hay 0,625. Con 0,7 no actúa en marzo; a ×2 hay 0,75, y sí. Con 0,6 actúa las dos veces.
  ok(res(corre(plan([regla(vol({ margen: 0.7 }))]))) === '2021-01-11 52.5/7.5/40/0 · 2021-04-01 30/30/40/0' && hist(corre(plan([regla(vol({ margen: 0.6 }))]))).length === 3, 'el margen: solo si el multiplicador se aparta más')
  // «y siempre al empezar el año»: el plan empieza el 07/12/2020; el oro dobla el 21/12 y descoloca los pesos.
  const an = (o) => hist(corre(plan([regla(vol({ margen: 5, ...o }))], undefined, { periodo: { desde: '2020-12-07', hasta: '2021-02-26' } }), { G: plana(f => f < '2020-12-21' ? 10 : 20) })).map(h => h.actua).join()
  ok(an({ alAnio: true }) === '2020-12-07,2021-01-01' && an({}) === '2020-12-07', `y siempre al empezar el año (${an({ alAnio: true })} · sin ello ${an({})})`)
  // 4 · Cada semana y cada día: el cambio se ve antes. La volatilidad con 2 velas llega a 44,90 % con el cierre del 16/02 (martes).
  const r4 = (cal) => hist(corre(plan([regla(vol(), cal)]))).filter(h => cerca(h.mult, 0.625))[0].actua
  ok(r4('semana') === '2021-02-22' && r4('dia') === '2021-02-17', `cada semana, el lunes 22/02; cada día, el 17/02 (${r4('semana')} · ${r4('dia')})`)
  // 5 · Varios activos normales, el resto en dos piezas y lo que sobra a otro activo.
  const r5 = corre(plan([regla(vol({ pct: 0.5, normales: [{ simbolo: 'N', peso: 0.75 }, { simbolo: 'N2', peso: 0.25 }], apalancado: null, tope: 1, sobra: 'B' }))], [act('N', 0.4), act('N2', 0.1), act('G', 0.3), act('B', 0.2)]))
  const h5 = hist(r5).map(h => ['N', 'N2', 'G', 'B'].map(s => Math.round((h.pesos[s] || 0) * 1e6) / 1e4).join('/')).join(' · ')
  ok(h5 === '37.5/12.5/30/20 · 23.4375/7.8125/30/38.75 · 37.5/12.5/30/20', `sin apalancado (tope ×1), 75/25 y lo que sobra a B: ${h5}`)
  // 6 · Con otra condición y «vuelve cuando»: solo mientras Q cierra sobre su SMA 3; al caer vuelve a los de partida; sigue ajustando mientras está en curso.
  const Q = F.map((date, i) => { const p = date < '2021-04-15' ? 100 + i : 500 - i; return { date, open: p, high: p, low: p, close: p, volume: 1 } })
  const media = (lado) => ({ filas: [{ quien: 'Q', si: { c: 'precioVsMedia', p: { tipo: 'SMA', periodo: 3, lado } }, velas: 'diarias' }] })
  Q.forEach(v => { if (v.date >= '2021-04-15') v.open = v.high = v.low = v.close = 100 - F.indexOf(v.date) / 10 })
  const r6 = corre(plan([regla(vol(), 'mes', { arma: { conds: [{ calendario: 'mes' }, { ...media('encima'), union: 'Y' }], veces: 'cada' }, acaba: { tipo: 'cond', cond: { ...media('debajo'), cuando: 'esta' }, a: 'partida' } })]), { Q })
  ok(res(r6) === '2021-01-11 52.5/7.5/40/0 · 2021-03-01 37.5/0/40/22.5 · 2021-04-01 30/30/40/0 · 2021-04-16 60/0/40/0', `con una media y «vuelve cuando»: ${res(r6)}`)
  // 7 · Las aportaciones van a los pesos que tocan, también con «según los pesos de partida».
  const r7 = corre({ ...plan([regla(vol())]), cartera: { piezas: [act('N', 0.6), act('G', 0.4)], normas: [regla(vol())], aportaciones: 'partida' }, dinero: { capitalInicial: 10000, aportaciones: { frecuencia: 'mensual', importe: 1000 }, extraordinarias: [] } }, { L: plana(f => f < '2021-02-10' ? 50 : 55) })
  ok(cerca(r7.patrimonio, 14000 + 0.1 * 0.075 * 11000), `con 1.000 € al mes, el 7,5 % también va a L: 14.000 + 82,50 € (${r7.patrimonio})`)
  // 8 · Sin dato de volatilidad no actúa: con 100 velas, en enero no hay.
  ok(hist(corre(plan([regla(vol({ velas: 100 }))])))[0].actua > '2021-04-01', 'sin velas bastantes, espera a tenerlas y mantiene los pesos de partida')
  // 8 bis · Con una estrategia en la cartera (aquí nunca compra: espera en liquidez): conserva su 40 % y la regla solo mueve los activos.
  const EMA = { tipo: 'editor', motor: 1, formato: 1, nombre: 'EMA2', stops: [{ id: 'inicial', pct: 20, tipo: 'porcentaje', motivo: 'stop' }], entrada: { orden: { tipo: 'apertura' }, senal: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'EMA', periodo: '$ema' } } } },
    salidas: [{ si: { c: 'cruza', de: { c: 'precioVsMedia', p: { lado: 'debajo', tipo: 'EMA', periodo: '$ema' } } }, tipo: 'condicion', motivo: 'cruce_bajista', precio: 'apertura' }], parametros: { lista: [{ max: 400, min: 2, paso: 1, tipo: 'entero', nombre: 'ema', defecto: 20, ventana: true, descripcion: 'Periodo de la EMA' }], version: 1, restricciones: [] } }
  const r8 = corre(plan([regla(vol())], [act('N', 0.6), { id: 'e1', tipo: 'estrategia', estrategia: { id: 'x', name: 'Cruce de medias 50/200', definition: EMA, params: { ema: 2 } }, activo: 'B', peso: 0.4, ocioso: 'LIQUIDEZ', aportacionDentro: 'espera', apalancamiento: 1 }]))
  const h8 = hist(r8).map(h => ['N', 'L', '@e1', 'LIQUIDEZ'].map(s => Math.round((h.pesos[s] || 0) * 1e6) / 1e4).join('/')).join(' · ')
  ok(h8 === '52.5/7.5/40/0 · 37.5/0/40/22.5 · 30/30/40/0' && cerca(r8.patrimonio, 10000), `con una estrategia al 40 %: ${h8}`)
  // 9 · Validación: cada fallo se explica.
  const val = (o) => N.validaNormas({ normas: [regla(vol(o))] }).join(' ')
  ok(val({}) === '', 'la regla es válida')
  for (const [o, t] of [[{ objetivo: '' }, 'objetivo'], [{ tope: 4 }, 'no puede pasar de ×3'], [{ apalancado: null }, 'el tope es ×1'], [{ apalancado: { simbolo: 'N', veces: 3 } }, 'a la vez'], [{ sobra: 'N' }, 'otro sitio'], [{ normales: [{ simbolo: '@e1', peso: 1 }] }, 'estrategia'], [{ normales: [{ simbolo: 'N', peso: 0.5 }] }, 'sumar 100'], [{ pct: 0 }, 'qué %'], [{ velas: 1 }, '2 a 500'], [{ mira: '' }, 'se mide']]) ok(val(o).includes(t), `rechaza ${JSON.stringify(o)}: ${val(o)}`)
  // 10 · Los símbolos que carga; la frase; ida y vuelta por la pantalla; la regla nueva nace con los activos de la cartera y sin números de nadie.
  const px = { normas: [regla(vol())] }
  ok(['N', 'L'].every(s => W.simbolosAcciones(px).includes(s)) && W.simbolosFilas(px).includes('M'), 'carga lo que puede comprar y lo que mide')
  const p10 = plan([regla(vol({ margen: 0.5, alAnio: true, objetivo: 25 }))])
  ok(JSON.stringify(T.normasDePieza({ normas: p10.cartera.normas })) === JSON.stringify(p10.cartera.normas), 'ida y vuelta por la pantalla sin cambios')
  const fr = T.fraseNorma(p10.cartera.normas, 0); ok(/^Cuando empieza un mes nuevo, ajusta el 60 % de la cartera a una volatilidad del 25 %/.test(fr) && fr.includes('tope ×2') && fr.includes('siempre al empezar el año'), fr)
  const nu = T.haceNuevo('volatilidad', { pesos: [{ simbolo: 'SPY', peso: 70 }, { simbolo: 'GLD', peso: 30 }] })
  ok(nu.pct === 0.7 && nu.objetivo === '' && nu.normales[0].simbolo === 'SPY' && nu.apalancado === null && nu.tope === 1, 'nace con el primer activo de la cartera, sin objetivo, sin apalancado')
  const det = Dt.normasDeBloques({ pesos: { b: { normas: { historial: hist(r1), estados: [] } } } }, [{ id: 'b', tipo: 'pesos', normas: p10.cartera.normas }], F)
  ok(det[0].filas[1].que === 'Volatilidad 44,9 % → multiplicador ×0,63' && det[0].filas[0].que.endsWith('(el primer día)') && det[0].reglas[0].mira.simbolo === 'M', `en el detalle: ${det[0].filas.map(f => f.que).join(' · ')}`)
  console.log(fallos ? `FALLOS: ${fallos}` : 'TODO BIEN'); process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
