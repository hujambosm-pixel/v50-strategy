// scripts/comprobaciones/alertas-estrategia.js — alerta «Señal de una estrategia» en un valor (lib/alertas/motor.js, docs/builder.md §387)
// con velas INVENTADAS y el resultado calculado a mano. No usa la red ni la base. Termina en 0 si todo va bien. La corre comunes.sh.
//
// Velas planas [apertura 100, máximo 101, mínimo 99, cierre 100] (300 delante, para el calentamiento). Estrategia de prueba (la misma de
// screener-senales.js): «Nuevo máximo de 2 velas» (el cierre supera el máximo de las 2 anteriores), compra a la apertura siguiente,
// stop del 5 %, sale a las 3 velas. Las planas nunca dan señal (cierre 100 < máximo 101).
//   1. La última (la de hoy, ya cerrada) cierra a 105 > 101 → empieza hoy → SALTA, precio = el cierre (105), «al cierre de hoy».
//   2. La señal fue hace 2 velas → hoy no empieza → no salta.
//   3. Hoy sin cerrar → «se mira al cierre» (no se sabe). Sin la estrategia en ctx → «la estrategia ya no existe». Velas sin la de hoy →
//      «faltan las velas de hoy».
//   4. Orden en la ruptura del máximo de 2 velas: hoy [100, 103, 99, 102] supera 101 → la estrategia compra hoy a 101 → SALTA a 101,
//      «Hoy tocó el nivel de compra: 101,00».
//   5. Con «cada vez»: salta hoy (se desarma); mañana (plana: no empieza) se vuelve a armar.
//   6. La ventana «Nueva alerta»: la opción «Señal de una estrategia», solo estrategias de tarjetas DIARIAS en el desplegable, «Así se lee».
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const path = require('path')
const C0 = require('./cargador')
let fallos = 0, n = 0
const ok = (c, t) => { n++; console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

const PRE = 300
const PLANA = [100, 101, 99, 100]
const planas = (k) => Array.from({ length: k }, () => PLANA)
const velas = (xs) => [...planas(PRE), ...xs].map(([open, high, low, close], i) => ({ date: new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10), open, high, low, close, volume: 1000 }))

;(async () => {
  await C0.prepara(); C0.registra(C0.RAIZ)
  const M = require(path.join(C0.RAIZ, 'lib/alertas/motor.js'))
  const Pt = require(path.join(C0.RAIZ, 'lib/alertas/pantalla.js'))
  const def = (extra = {}) => ({ tipo: 'editor', formato: 1, motor: 1, nombre: 'prueba', parametros: { version: 1, lista: [] },
    entrada: { senal: { c: 'nuevoMaximo', p: { n: 2 } }, orden: { tipo: 'apertura' } },
    stops: [{ id: 'porcentaje1', tipo: 'porcentaje', motivo: 'stop', pct: 5 }],
    salidas: [{ tipo: 'tope', velas: 3, motivo: 'tiempo' }], ...extra })
  const EST = { id: 7, name: 'Rompe el máximo de 2', definition: def(), params: {} }
  const alerta = (o = {}) => ({ simbolo: 'XYZ', tipo: 'estrategia', regla: { estrategia: 7, nombre: 'Rompe el máximo de 2' }, despues: 'cada_vez', activa: true, armada: true, caduca: null, ultimo_salto: null, creada: '2019-01-01T15:00:00Z', ...o })
  const ctxDe = (xs, o = {}) => { const v = velas(xs), u = v[v.length - 1]; return { fecha: u.date, dia: { abre: u.open, maximo: u.high, minimo: u.low, ahora: u.close }, cerrada: true, cierreAyer: v[v.length - 2].close, velasDe: (s) => (s === 'XYZ' ? v : null), estrategias: { 7: EST }, ...o } }

  // ── Validar ──
  ok(M.validaAlerta(alerta()).length === 0, `con la estrategia elegida es válida (${M.validaAlerta(alerta()).join(' ') || 'sin avisos'})`)
  ok(M.validaAlerta(alerta({ regla: {} })).join(' ') === 'Elige la estrategia.', 'sin estrategia: «Elige la estrategia.»')
  ok(M.validaAlerta(alerta({ simbolo: null, ambito: 'lista', ambito_id: '3' })).some(x => /en un valor/.test(x)), 'de una lista, todavía no')
  ok(M.TIPOS_LISTOS.includes('estrategia') && M.CUANDO.estrategia === 'cierre', 'el comprobador la mira, y solo al cierre')

  // 1
  let xs = [...planas(39), [100, 106, 99, 105]]
  let r = M.seCumple(alerta(), ctxDe(xs))
  ok(r.cumple === true && r.precio === 105 && r.tipoSenal === 'cierre', `1 · empieza hoy → salta al cierre, 105 (${JSON.stringify(r)})`)
  let fr = M.fraseSalto(alerta(), r, ctxDe(xs))
  ok(fr.titulo === 'XYZ: señal de compra de «Rompe el máximo de 2»' && fr.texto === 'Al cierre de hoy · cierre 105,00', `1 · el aviso: «${fr.titulo}» · «${fr.texto}»`)
  // 2
  xs = [...planas(37), [100, 106, 99, 105], [105, 106, 104, 105], [105, 106, 104, 105]]
  r = M.seCumple(alerta(), ctxDe(xs))
  ok(r.cumple === false, `2 · la señal fue hace 2 velas → no salta (${JSON.stringify(r)})`)
  // 3
  xs = [...planas(39), [100, 106, 99, 105]]
  ok(M.seCumple(alerta(), ctxDe(xs, { cerrada: false })).motivo === 'se mira al cierre', '3 · sin cerrar: se mira al cierre')
  ok(M.seCumple(alerta(), ctxDe(xs, { estrategias: {} })).motivo === 'la estrategia ya no existe', '3 · sin la estrategia: «la estrategia ya no existe»')
  ok(M.seCumple(alerta(), ctxDe(xs, { fecha: '2099-01-01' })).motivo === 'faltan las velas de hoy', '3 · sin la vela de hoy: «faltan las velas de hoy»')
  // 4
  const ctxR = ctxDe([...planas(39), [100, 103, 99, 102]], { estrategias: { 7: { ...EST, definition: def({ entrada: { orden: { tipo: 'ruptura', nivel: { velas: 2 } } } }) } } })
  r = M.seCumple(alerta(), ctxR)
  ok(r.cumple === true && r.precio === 101 && r.tipoSenal === 'nivel', `4 · ruptura: compra hoy a 101 → salta a 101 (${JSON.stringify(r)})`)
  ok(M.fraseSalto(alerta(), r, ctxR).texto === 'Hoy tocó el nivel de compra: 101,00', '4 · el aviso dice el nivel')
  // 5
  const hoy = ctxDe([...planas(39), [100, 106, 99, 105]])
  let p = M.pasada(alerta(), hoy, '2020-12-01T22:30:00Z')
  ok(p.salta && p.cambios.armada === false, '5 · «cada vez»: salta y se desarma')
  const manana = ctxDe([...planas(39), [100, 106, 99, 105], PLANA])
  p = M.pasada(alerta({ armada: false }), manana, '2020-12-02T22:30:00Z')
  ok(!p.salta && p.cambios.armada === true, '5 · al día siguiente no empieza → se vuelve a armar')

  // 5b · §422: la entrada y la salida. La misma estrategia (compra a la apertura siguiente; stop del 5 %; vende a las 3 velas).
  //   Vela S (señal, cierra 105) · E (compra a la apertura, 105) · +1 · +2: al cierre de +2, la siguiente sería la 3.ª → vende mañana a la apertura.
  const S1 = [100, 106, 99, 105], L = [105, 106, 104, 105], dos = (o = {}) => alerta({ regla: { estrategia: 7, nombre: 'Rompe el máximo de 2', avisa: 'las_dos' }, ...o }), F = (xs) => ctxDe([...planas(36), ...xs])
  const mira = (al, xs) => { const c = F(xs), p = M.pasada(al, c, c.fecha + 'T22:30:00Z'); return { p, al: { ...al, ...p.cambios }, frase: p.salta ? M.fraseSalto(al, p.resultado, c) : null } }
  let q = mira(dos(), [S1])
  ok(q.p.salta && q.frase.titulo === 'XYZ: señal de compra de «Rompe el máximo de 2»' && q.frase.texto === 'Al cierre de hoy · cierre 105,00' && q.al.armada === false, '5b · la entrada avisa igual que antes')
  ok(!mira(q.al, [S1]).p.salta, '5b · en la pasada siguiente de la misma noche no repite')
  q = mira(q.al, [S1, L]); ok(!q.p.salta && q.al.armada === true, '5b · día de la compra: nada, y la entrada se rearma')
  q = mira(q.al, [S1, L, L]); ok(!q.p.salta, '5b · dentro, sin salida: nada')
  q = mira(q.al, [S1, L, L, L])
  ok(q.p.salta && q.frase.titulo === 'XYZ: señal de venta de «Rompe el máximo de 2»' && q.frase.texto === 'Al cierre de hoy · cierre 105,00 · vendería a la apertura siguiente', `5b · la salida decidida al cierre avisa ESA noche: «${q.frase?.texto}»`)
  ok(!mira(q.al, [S1, L, L, L]).p.salta, '5b · y no repite en la pasada siguiente')
  ok(!mira(q.al, [S1, L, L, L, L]).p.salta, '5b · al día siguiente (vende a la apertura) no vuelve a avisar')
  // Stop: compra a 105 → stop 99,75. El día DESPUÉS del aviso de compra baja a 98 → vende a 99,75 ese mismo día.
  const primero = mira(dos(), [S1])
  q = mira(primero.al, [S1, [105, 105, 98, 99]])
  ok(q.p.salta && q.frase.texto === 'Hoy vendió a 99,75' && q.p.precio === 99.75, `5b · stop al día siguiente de la entrada: avisa (${q.frase?.texto})`)
  ok(!mira(alerta(), [S1, L, L, L]).p.salta && !mira(alerta(), [S1, [105, 105, 98, 99]]).p.salta, '5b · las de antes (sin «avisa»): solo la entrada')
  const sal = dos({ regla: { estrategia: 7, avisa: 'salida' } })
  ok(!mira(sal, [S1]).p.salta && mira(sal, [S1, L, L, L]).p.salta, '5b · «Solo la salida»: la compra no avisa y la venta sí')
  ok(mira(dos({ despues: 'una_vez' }), [S1]).al.activa === false && /de la primera que llegue/.test(Pt.asiSeLee(dos({ despues: 'una_vez' }))), '5b · «una vez»: con la primera se apaga, y lo dice')
  ok(M.validaAlerta(dos()).length === 0 && M.validaAlerta(dos({ regla: { estrategia: 7, avisa: 'x' } })).length === 1 && Pt.resumenAlerta(dos()) === 'Compra y venta de «Rompe el máximo de 2»' && Pt.resumenAlerta(sal).startsWith('Señal de venta'), '5b · validación y resumen')

  // 6 · La ventana
  const React = require('react'), RDS = require('react-dom/server')
  const PA = require(path.join(C0.RAIZ, 'components/PanelAlertas.js'))
  const lista = [EST, { id: 8, name: 'Semanal de prueba', definition: def(), params: { intervalo: 'semanal' } }, { id: 9, name: 'De código', definition: null, code_js: 'x' }]
  ok(PA.estrategiasParaAlerta(lista).map(e => e.id).join(',') === '7,8', '§392: el buscador: las de tarjetas, diarias y semanales (fuera la de código)')
  const h = RDS.renderToString(React.createElement(PA.VentanaAlerta, { inicial: alerta(), ahora: 105, estrategias: lista, onGuardar: async () => {}, onCerrar: () => {} })).split('<!-- -->').join('')
  ok(h.includes('Señal de una estrategia') && h.includes('data-estrategia-alerta') && h.includes('data-buscar="estrategia-alerta"') && h.includes('value="Rompe el máximo de 2"') && h.includes('Avisa al cierre del día en que EMPIECE la señal de compra de «Rompe el máximo de 2» en XYZ'), 'la ventana: opción, desplegable y «Así se lee»')
  ok(['La entrada y la salida (compra y venta)', 'Solo la entrada (compra)', 'Solo la salida (venta)'].every(t => h.includes(t)), '§422: la ventana deja elegir de qué avisa')
  ok(Pt.resumenAlerta(alerta()) === 'Señal de compra de «Rompe el máximo de 2»', 'el resumen corto de la lista')
  ok(/data-fila="velas-alerta"/.test(h) && /data-velas="diario"[^>]*data-elegida="suya"[^>]*data-por-defecto=""/.test(h), '§399: la ventana enseña «Con qué velas» con D elegida y ★ (las suyas)')
  const hw = RDS.renderToString(React.createElement(PA.VentanaAlerta, { inicial: alerta({ regla: { estrategia: 7, nombre: 'Rompe el máximo de 2', velas: 'semanal' } }), ahora: 105, estrategias: lista, onGuardar: async () => {}, onCerrar: () => {} })).split('<!-- -->').join('')
  ok(/data-velas="semanal"[^>]*data-elegida="otra"/.test(hw), '§399: con semanales en una estrategia diaria, W en ámbar («otra»)')
  const hg = RDS.renderToString(React.createElement(PA.VentanaAlerta, { inicial: alerta({ regla: { estrategia: 99, nombre: 'Borrada' } }), ahora: 105, estrategias: lista, onGuardar: async () => {}, onCerrar: () => {} })).split('<!-- -->').join('')
  ok(hg.includes('data-estrategia-borrada') && hg.includes('«Borrada» ya no está entre tus estrategias'), 'una estrategia que ya no está lo dice')

  // ── §392: estrategia SEMANAL ──
  // Velas diarias de lunes a viernes desde el lunes 06/01/2020, planas, 300 semanas; luego la semana final a medida.
  const dias = []; { let d = Date.UTC(2020, 0, 6); while (dias.length < 300 * 5) { const w = new Date(d).getUTCDay(); if (w >= 1 && w <= 5) dias.push(new Date(d).toISOString().slice(0, 10)); d += 864e5 } }
  const masDias = (desde, k) => { const out = []; let d = Date.parse(desde + 'T00:00:00Z') + 864e5; while (out.length < k) { const w = new Date(d).getUTCDay(); if (w >= 1 && w <= 5) out.push(new Date(d).toISOString().slice(0, 10)); d += 864e5 } return out }
  const base = dias.map(date => ({ date, open: 100, high: 101, low: 99, close: 100, volume: 1000 }))
  const fin = masDias(dias[dias.length - 1], 6)   // lun … vie de la semana final y el lunes siguiente
  const dia = (date, o) => ({ date, open: 100, high: 101, low: 99, close: 100, volume: 1000, ...o })
  const ESTS = { 7: { ...EST, params: { intervalo: 'semanal' } } }
  const ctxS = (v) => { const u = v[v.length - 1]; return { fecha: u.date, dia: { abre: u.open, maximo: u.high, minimo: u.low, ahora: u.close }, cerrada: true, cierreAyer: v[v.length - 2].close, velasDe: (s) => (s === 'XYZ' ? v : null), estrategias: ESTS } }
  ok(new Date(fin[4] + 'T00:00:00Z').getUTCDay() === 5 && new Date(fin[5] + 'T00:00:00Z').getUTCDay() === 1, 'las fechas: la semana final acaba en viernes y sigue un lunes')
  // a) Semana normal: el viernes cierra 105 (máximo 106) → la vela semanal cierra 105 > máximo de las 2 semanas anteriores (101) → señal.
  const semana = [dia(fin[0]), dia(fin[1]), dia(fin[2]), dia(fin[3]), dia(fin[4], { high: 106, close: 105 })]
  ok(M.seCumple(alerta(), ctxS([...base, ...semana.slice(0, 4)])).cumple === false, 'semanal: el jueves no cierra la semana → no salta')
  r = M.seCumple(alerta(), ctxS([...base, ...semana]))
  ok(r.cumple === true && r.precio === 105 && r.semanal === true, `semanal: el viernes cierra la semana con señal → salta a 105 (${JSON.stringify(r)})`)
  ok(M.fraseSalto(alerta(), r, ctxS([...base, ...semana])).titulo === 'XYZ: señal de compra de «Rompe el máximo de 2» (semanal)' && M.fraseSalto(alerta(), r, ctxS([...base, ...semana])).texto === 'Al cierre de la semana · cierre 105,00', 'el aviso dice «(semanal)» y «Al cierre de la semana»')
  ok(M.seCumple(alerta(), ctxS([...base, ...semana, dia(fin[5])])).cumple === false, 'el lunes siguiente (la semana pasada sí acabó en viernes) → no repite')
  // b) Viernes festivo: la semana acaba el jueves con cierre 105; se sabe el lunes.
  const corta = [dia(fin[0]), dia(fin[1]), dia(fin[2]), dia(fin[3], { high: 106, close: 105 })]
  ok(M.seCumple(alerta(), ctxS([...base, ...corta])).cumple === false, 'viernes festivo: el jueves aún no se sabe que la semana acaba → no salta')
  r = M.seCumple(alerta(), ctxS([...base, ...corta, dia(fin[5])]))
  ok(r.cumple === true && r.precio === 105, `viernes festivo: el lunes salta con el cierre del jueves, 105 (${JSON.stringify(r)})`)
  ok(M.seCumple(alerta(), ctxS([...base, ...corta, dia(fin[5]), dia(masDias(fin[5], 1)[0])])).cumple === false, '… y el martes ya no')
  ok(M.cierreSemanal([...base, ...corta], fin[3]) === null && M.cierreSemanal([...base, ...corta, dia(fin[5])], fin[5]).ultimo === fin[3], 'cierreSemanal: jueves de semana corta null; el lunes dice que cerró el jueves')

  // §399: las velas se eligen en la alerta (regla.velas); sin ella, las de la estrategia.
  const S = require(path.join(C0.RAIZ, 'lib/screener/senales.js'))
  const ctxD = (v) => ({ ...ctxS(v), estrategias: { 7: EST } })   // la estrategia DIARIA
  const sem = alerta({ regla: { estrategia: 7, nombre: 'Rompe el máximo de 2', velas: 'semanal' } })
  ok(M.validaAlerta(sem).length === 0 && M.validaAlerta(alerta({ regla: { estrategia: 7, velas: 'mensual' } })).includes('Las velas: de 15 minutos, 1 hora o 4 horas, diarias o semanales.'), '§399: velas «semanal» válida; «mensual» no')
  ok(M.seCumple(sem, ctxD([...base, ...semana.slice(0, 4)])).cumple === false, '§399: diaria mirada en semanales: el jueves no salta')
  r = M.seCumple(sem, ctxD([...base, ...semana]))
  ok(r.cumple === true && r.precio === 105 && r.semanal === true, `§399: diaria mirada en semanales: el viernes salta a 105, igual que una semanal (${JSON.stringify(r)})`)
  r = M.seCumple(sem, ctxD([...base, ...corta, dia(fin[5])]))
  ok(r.cumple === true && r.precio === 105, '§399: … y con el viernes festivo, el lunes')
  // Una SEMANAL mirada en diarias: el miércoles cierra 105 (máximo 106) > máximo de los 2 días anteriores (101) → salta ese día.
  const dia3 = [dia(fin[0]), dia(fin[1]), dia(fin[2], { high: 106, close: 105 })]
  r = M.seCumple(alerta({ regla: { estrategia: 7, nombre: 'x', velas: 'diario' } }), ctxS([...base, ...dia3]))
  ok(r.cumple === true && r.precio === 105 && !r.semanal, `§399: semanal mirada en diarias: salta el miércoles a 105 (${JSON.stringify(r)})`)
  ok(M.seCumple(alerta(), ctxS([...base, ...dia3])).cumple === false, '§399: sin elegir velas sigue con las suyas (semanales): el miércoles no salta')
  ok(Pt.resumenAlerta(sem) === 'Señal de compra de «Rompe el máximo de 2» · semanales' && /con velas semanales \(al cierre de la semana/.test(Pt.asiSeLee(sem, null) || ''), '§399: el resumen y «Así se lee» dicen las velas')
  // corteSemanal y senalConVelas (la pieza común con la Watchlist y el screener)
  ok(S.corteSemanal([...base, ...semana]) === fin[4] && S.corteSemanal([...base, ...semana.slice(0, 3)]) === dias[dias.length - 1], '§399: corteSemanal: el viernes cuenta su semana; el miércoles, la anterior')
  const sc = S.senalConVelas({ def: def(), params: {}, velas: [...base, ...semana], intervalo: 'semanal' })
  ok(sc.hace === 0 && sc.fecha === fin[4] && sc.ultima === fin[4] && sc.semanal === true, `§399: senalConVelas semanal: hace 0, fecha = el viernes (no el lunes) (${JSON.stringify(sc)})`)
  const sc2 = S.senalConVelas({ def: def(), params: {}, velas: [...base, ...semana, dia(fin[5]), dia(masDias(fin[5], 1)[0])], intervalo: 'semanal' })
  ok(sc2.hace === 0 && sc2.fecha === fin[4], '§399: … y a mitad de la semana siguiente sigue «hace 0» (la semana nueva aún no ha cerrado)')
  const sd = S.senalConVelas({ def: def(), params: {}, velas: [...base, ...semana], intervalo: 'diario' })
  const sd0 = S.senalDe({ def: def(), params: {}, velas: [...base, ...semana] })
  ok(JSON.stringify(sd) === JSON.stringify(sd0), '§399: con diarias, senalConVelas = senalDe tal cual')

  console.log(fallos ? `\n${fallos} FALLOS de ${n}` : `\nTODO BIEN (${n})`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
