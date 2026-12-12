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

  // 6 · La ventana
  const React = require('react'), RDS = require('react-dom/server')
  const PA = require(path.join(C0.RAIZ, 'components/PanelAlertas.js'))
  const lista = [EST, { id: 8, name: 'Semanal de prueba', definition: def(), params: { intervalo: 'semanal' } }, { id: 9, name: 'De código', definition: null, code_js: 'x' }]
  ok(PA.estrategiasParaAlerta(lista).map(e => e.id).join(',') === '7', 'el desplegable: solo las de tarjetas diarias (fuera la semanal y la de código)')
  const h = RDS.renderToString(React.createElement(PA.VentanaAlerta, { inicial: alerta(), ahora: 105, estrategias: lista, onGuardar: async () => {}, onCerrar: () => {} })).split('<!-- -->').join('')
  ok(h.includes('Señal de una estrategia') && h.includes('data-estrategia-alerta') && h.includes('Rompe el máximo de 2') && !h.includes('Semanal de prueba') && h.includes('Avisa al cierre del día en que EMPIECE la señal de compra de «Rompe el máximo de 2» en XYZ'), 'la ventana: opción, desplegable y «Así se lee»')
  ok(Pt.resumenAlerta(alerta()) === 'Señal de compra de «Rompe el máximo de 2»', 'el resumen corto de la lista')
  const hg = RDS.renderToString(React.createElement(PA.VentanaAlerta, { inicial: alerta({ regla: { estrategia: 99, nombre: 'Borrada' } }), ahora: 105, estrategias: lista, onGuardar: async () => {}, onCerrar: () => {} })).split('<!-- -->').join('')
  ok(hg.includes('Borrada (ya no está)'), 'una estrategia que ya no está se sigue viendo, marcada')

  console.log(fallos ? `\n${fallos} FALLOS de ${n}` : `\nTODO BIEN (${n})`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
