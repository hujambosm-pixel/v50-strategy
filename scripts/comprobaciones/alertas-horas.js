// scripts/comprobaciones/alertas-horas.js — alertas con velas de 15 min, 1 h y 4 h (lib/alertas/horas.js, docs/builder.md §418). Cuentas a
// mano, sin red ni base. Termina en 0 si todo va bien. La corre comunes.sh.
//
// El martes 22/12/2026 de ACME (bolsa de Nueva York: 15:30–22:00 en España = 14:30–21:00 UTC). Cierres de las velas de 1 h:
//   15:30 → 99,5 · 16:30 → 99,7 · 17:30 → 100,6 · 18:30 → 101,2 · 19:30 → 100,2 · 20:30 → 99,7 · 21:30 (media hora) → 99,3.
//   Cada una abre donde cerró la anterior (la primera, en 98); máximo = el mayor + 0,2; mínimo = el menor − 0,2. El lunes 21, todo a 98.
//   «Cierra por encima de 100» en 1 h: salta con la vela de 17:30 a 18:30 (100,60). En 4 h: la de 15:30 a 19:30 cierra en 101,20.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave'
const C0 = require('./cargador')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const igual = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), `${t}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` → ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`}`)
const seg = (t) => Date.parse(t) / 1000
;(async () => {
  await C0.prepara(); C0.registra(C0.RAIZ)
  const R = C0.RAIZ, D = require('./domFalso'); D.pon()
  const H = require(R + '/lib/alertas/horas.js'), M = require(R + '/lib/alertas/motor.js'), Dj = require(R + '/lib/alertas/dibujo.js'), Pt = require(R + '/lib/alertas/pantalla.js'), N = require(R + '/lib/alertas/notificacion.js')
  const zona = 'America/New_York', sesion = { start: seg('2026-12-22T14:30:00Z'), end: seg('2026-12-22T21:00:00Z') }
  const HOY = [99.5, 99.7, 100.6, 101.2, 100.2, 99.7, 99.3]
  const lunes = Array.from({ length: 7 }, (_, i) => ({ t: seg('2026-12-21T14:30:00Z') + i * 3600, open: 98, high: 98.2, low: 97.8, close: 98, volume: 1 }))
  const martes = HOY.map((c, i) => { const o = i ? HOY[i - 1] : 98; return { t: sesion.start + i * 3600, open: o, high: Math.max(o, c) + 0.2, low: Math.min(o, c) - 0.2, close: c, volume: 1 } })
  const a_las = (hh) => seg(`2026-12-22T${hh}:00Z`)   // hora UTC (España − 1)
  const velas = (iv, ahora) => H.preparaVelas([...lunes, ...martes.filter(v => v.t < ahora)], iv, { sesion, zona, ahora })
  const base = { id: 'a1', simbolo: 'ACME', despues: 'una_vez', activa: true, armada: true, caduca: null, creada: '2026-12-22T14:00:00Z' }
  const cierra = (velas, c = {}) => ({ ...base, tipo: 'cierra', regla: { nivel: 100, lado: 'encima', velas }, ...c })
  const corre = (a, ahora, estado = null, mas = {}) => H.pasadaHoras(a, { velas: velas(H.velasAlerta(a), ahora), horasDe: (s, iv) => velas(iv, ahora), diariasDe: () => null, zona, ...mas }, estado, ahora)

  // ── Las velas ──
  const v1 = velas('1h', a_las('17:35'))
  igual(v1.slice(-2).map(v => [v.date, v.cerrada]), [['2026-12-22T16:30', true], ['2026-12-22T17:30', true]].concat([['2026-12-22T18:30', false]]).slice(-2), '18:35 en España: la de 17:30 ha cerrado, la de 18:30 está en curso')
  const v4 = velas('4h', a_las('17:31'))
  ok(!v4[v4.length - 1].cerrada && v4[v4.length - 1].date === '2026-12-22T15:30', '4 h: a las 18:31, con tres horas hechas, la vela aún no ha cerrado (cierra a las 19:30)')
  const vf = velas('1h', a_las('21:01'))
  ok(vf[vf.length - 1].cerrada && vf[vf.length - 1].fin === sesion.end && vf[vf.length - 1].ultima, 'la última de 1 h (21:30) cierra a las 22:00 con la bolsa, no a las 22:30')

  igual([a_las('17:45') + 5, a_las('17:45') + 19.5, a_las('17:45') + 20, a_las('17:50') + 5].map(H.esperaCierre), [15, 1, 0, 0], 'la pasada de las 18:45:05 espera 15 s a la vela que acaba de cerrar; la de las 18:50, nada')

  // ── «Cierra por encima de 100» ──
  let r = corre(cierra('1h'), a_las('16:31')); ok(!r.saltos.length && r.estado.visto === a_las('16:30'), '17:31: las dos primeras cierran por debajo, no salta')
  r = corre(cierra('1h'), a_las('17:15'), r.estado); ok(!r.saltos.length, '18:15: la de 17:30 aún no ha cerrado')
  r = corre(cierra('1h'), a_las('17:31'), r.estado)
  ok(r.saltos.length === 1 && r.saltos[0].precio === 100.6 && r.cambios.activa === false, '18:31: salta a 100,60 y se apaga')
  igual(H.fraseSaltoHoras(cierra('1h'), r.saltos[0]), { titulo: 'ACME cerró por encima de 100,00 (1 h)', texto: 'Vela de 17:30 a 18:30 · cierre 100,60' }, 'el aviso dice la vela')
  r = corre(cierra('4h'), a_las('18:31')); ok(r.saltos.length === 1 && r.saltos[0].precio === 101.2, 'en 4 h, a las 19:31: 101,20')
  r = corre(cierra('1h'), a_las('20:50')); ok(r.saltos.length === 1 && r.saltos[0].vela.date === '2026-12-22T17:30', 'PC apagado hasta las 21:50: mira las perdidas y avisa una vez, con la vela de 17:30')
  r = corre({ ...cierra('1h'), creada: '2026-12-22T17:45:00Z' }, a_las('17:50')); ok(!r.saltos.length, 'creada a las 18:45: la vela que cerró a las 18:30 no cuenta')
  const cv = cierra('1h', { despues: 'cada_vez', regla: { nivel: 100, lado: 'debajo', velas: '1h' } })
  r = corre(cv, a_las('21:01')); igual(r.saltos.map(s => s.precio), [99.5, 99.7], '«cada vez», por debajo de 100: 99,50; deja de cumplirse; 99,70 (y no 99,30: sigue cumpliéndose)')
  r = corre(cierra('1h', { despues: 'una_al_dia' }), a_las('21:01')); ok(r.saltos.length === 1 && r.cambios.activa === undefined, '«una vez al día»: una y sigue encendida')
  r = corre(cierra('1h', { caduca: '2026-12-21' }), a_las('21:01')); ok(!r.saltos.length && r.cambios.activa === false, 'caducada ayer: se apaga sin avisar')
  const e0 = { huella: H.huellaAlerta(cierra('1h')), visto: a_las('17:30') }, otra = { ...cierra('1h'), regla: { nivel: 99, lado: 'encima', velas: '1h' }, actualizada: '2026-12-22T18:10:00Z' }
  r = corre(otra, a_las('18:31'), e0); ok(r.saltos.length === 1 && r.saltos[0].vela.date === '2026-12-22T18:30', 'cambiada a las 19:10: se mira desde el cambio')

  // ── Una línea dibujada en 1 h: de (15:30, 102) a (18:30, 99): baja 1 por vela → 102, 101, 100, 99, 98… ──
  const L = { id: 'L', tipo: 'tendencia', puntos: [{ fecha: '2026-12-22T15:30', precio: 102 }, { fecha: '2026-12-22T18:30', precio: 99 }] }
  const nueva = Dj.alertaDeDibujo('acme', L, [...lunes, ...martes].slice(0, 8).map(v => v.t + 3600), 99.5, 'cierra', '1h')
  ok(nueva.regla.nivel === 102 && nueva.regla.lado === 'encima' && nueva.regla.velas === '1h' && !M.validaAlerta(nueva).length, 'la alerta nace con las velas del gráfico: línea en 102')
  const al = { ...base, ...nueva }
  r = corre(al, a_las('17:31'), null, { dibujos: [L] })
  ok(r.saltos.length === 1 && r.saltos[0].resultado.nivel === 100 && r.saltos[0].precio === 100.6, 'cierra por encima de la línea en la vela de 17:30: línea 100, cierre 100,60')
  const to = { ...al, tipo: 'toca', regla: Dj.cambiaFormaDibujo(nueva, 'toca', 99.5).regla }
  r = corre(to, a_las('16:40'), null, { dibujos: [L] })
  ok(r.saltos.length === 1 && r.saltos[0].vela.date === '2026-12-22T17:30' && r.saltos[0].precio === 100, 'toca: la vela en curso (17:30, máximo 100,80) llega a 100 sin esperar al cierre')
  r = corre(to, a_las('16:40'), null, { dibujos: [] }); ok(!r.saltos.length && r.cambios.activa === false, 'línea borrada: se apaga')
  const L2 = { ...L, puntos: [{ fecha: '2026-12-22T15:30', precio: 90 }, { fecha: '2026-12-22T18:30', precio: 90 }] }
  r = corre(al, a_las('17:31'), null, { dibujos: [L2] }); ok(!r.saltos.length && r.cambios.regla.lado === 'encima' && r.cambios.regla.espera === true && r.cambios.regla.nivel === 90, '§422: línea movida por debajo del precio: sigue siendo «por encima», espera y no cuenta lo de antes')
  // §422 · «Cierra por debajo» con la línea movida a 100 a las 17:31, cuando la última vela cerrada (99,70) ya estaba por debajo. Cierres
  // siguientes: 100,60 (vuelve al otro lado) · 101,20 · 100,20 · 99,70 → salta en la vela de 20:30.
  const L3 = { ...L, puntos: [{ fecha: '2026-12-22T15:30', precio: 100 }, { fecha: '2026-12-22T18:30', precio: 100 }] }
  let ab = { ...al, regla: { ...al.regla, lado: 'debajo' } }; const sigue = (h, est) => { const x = corre(ab, a_las(h), est, { dibujos: [L3] }); ab = { ...ab, ...x.cambios }; return x }
  r = sigue('16:31', null); ok(!r.saltos.length && ab.regla.espera === true && ab.regla.lado === 'debajo', '§422: 17:31, ya estaba por debajo: espera')
  r = sigue('17:31', r.estado); ok(!r.saltos.length, '§422: 18:31, cierra en 100,60 (por encima): no salta')
  r = sigue('20:31', r.estado); ok(r.saltos.length === 1 && r.saltos[0].precio === 99.7 && ab.regla.espera === undefined && ab.activa === false, '§422: vuelve a cerrar por debajo (99,70): salta una vez')

  // ── Condición: cierre sobre la SMA 2 en 1 h Y cierre sobre la SMA 2 en diarias ──
  const fila = (velas, union) => ({ quien: 'valor', velas, si: { c: 'precioVsMedia', p: { lado: 'encima', tipo: 'SMA', periodo: 2 } }, ...(union ? { union } : {}) })
  const co = { ...base, tipo: 'condicion', regla: { filas: [fila('1h'), fila('diarias', 'Y')] } }
  ok(!M.validaAlerta(co).length && H.velasAlerta(co) === '1h' && M.seCumple(co, { cerrada: true }).cumple === null, 'mezcla de 1 h y diarias: válida, se mira en 1 h y el motor de diarias la deja')
  const dia = (f, c) => ({ date: f, open: c, high: c, low: c, close: c, volume: 1 })
  const sube = [dia('2026-12-18', 97), dia('2026-12-21', 98), dia('2026-12-22', 99.3)], baja = [dia('2026-12-18', 99), dia('2026-12-21', 98), dia('2026-12-22', 99.3)]
  r = corre(co, a_las('15:31'), null, { diariasDe: () => sube }); ok(r.saltos.length === 1 && r.saltos[0].vela.date === '2026-12-22T15:30', 'ayer cerró sobre su media: salta con la primera vela')
  r = corre(co, a_las('20:01'), null, { diariasDe: () => baja }); ok(!r.saltos.length, 'ayer cerró bajo su media: durante el día no salta, aunque hoy vaya por encima')
  r = corre({ ...co, regla: { filas: [fila('4h'), fila('1h', 'Y')] } }, a_las('15:31')); ok(!r.saltos.length && r.motivo === undefined, '4 h + 1 h: a las 16:31 la última de 4 h cerrada es la de ayer (98 = su media): no')
  r = corre({ ...co, regla: { filas: [{ ...fila('1h'), quien: 'OTRO' }] } }, a_las('15:31'), null, { horasDe: () => velas('1h', a_las('14:31')) }); ok(!r.saltos.length && /faltan las velas de OTRO/.test(r.motivo) && r.estado.visto === seg(base.creada), 'otro símbolo sin su vela todavía: se vuelve a mirar en la próxima pasada')

  // ── Lo que no cambia, textos y enlace ──
  ok(H.velasAlerta({ ...cierra(undefined) }) === null && H.velasAlerta({ ambito: 'lista', tipo: 'condicion', regla: { filas: [fila('1h')] } }) === null, 'sin velas de horas (o de una lista): sigue el camino de siempre')
  ok(M.validaAlerta(cierra('2h')).length === 1 && M.validaAlerta({ ...base, tipo: 'toca', regla: { nivel: 1, sentido: 'sube', velas: '1h' } }).length === 1, 'velas que no existen, o en un «Toca el precio»: no válida')
  ok(/^Avisa cuando una vela de 1 hora de ACME CIERRE por encima de 100,00/.test(Pt.asiSeLee(cierra('1h'))) && Pt.cuandoSeMira(cierra('1h')) === 'al cerrar cada vela de 1 hora' && Pt.cuandoSeMira(cierra()) === 'al cierre', '«Así se lee» y cuándo se mira')
  igual([N.enlacesAviso({ simbolos: ['ACME'], velas: '1h' }).abre, N.destinoDeUrl('?valor=ACME&velas=1h'), N.destinoDeUrl('?valor=ACME&velas=x')], ['http://localhost:3000/?valor=ACME&velas=1h', { valor: 'ACME', velas: '1h' }, { valor: 'ACME' }], 'la notificación abre el gráfico con esas velas')

  // ── La señal de la Watchlist ya no se duplica: la base falsa devuelve SOLO las columnas pedidas, como la de verdad ──
  const G = require(R + '/lib/senales/guardadas.js'), tabla = []
  const f = async (u, o = {}) => { const q = new URL(u); let j = []
    if ((o.method || 'GET') === 'GET') { const cols = q.searchParams.get('select').split(','); j = tabla.map(x => Object.fromEntries(cols.map(c => [c, x[c]]))) }
    else if (o.method === 'POST') tabla.push({ id: 'n' + (tabla.length + 1), ...JSON.parse(o.body) })
    else if (o.method === 'DELETE') tabla.splice(tabla.findIndex(x => 'eq.' + x.id === q.searchParams.get('id')), 1)
    return { ok: true, json: async () => j } }
  const ctx = { url: 'http://x', headers: {}, fetch: f }, s = { id: 's1', nombre: 'Uno', avisar: true, activa: true }
  await G.sincronizaAviso(ctx, s); await G.sincronizaAviso(ctx, s); ok(tabla.length === 1, 'guardar dos veces una señal con «Avisarme» deja UNA alerta')
  tabla.push({ ...tabla[0], id: 'n9' }); await G.sincronizaAviso(ctx, s); ok(tabla.length === 1, 'si había repetidas, al guardar se quitan')
  await G.sincronizaAviso(ctx, { id: 's1', avisar: false }); ok(tabla.length === 0, 'al quitar «Avisarme», se borra')

  // ── La ventana ──
  const React = require('react'), RDC = require('react-dom/client'), PA = require(R + '/components/PanelAlertas.js')
  let guardada = null
  const monta = (inicial, mas = {}) => D.monta(React.createElement(PA.VentanaAlerta, { inicial, ahora: 98.2, onGuardar: async x => { guardada = x }, onCerrar() {}, ...mas }), RDC)
  const m = monta({ ...cierra(undefined), id: undefined }, { velasGrafico: '1h' }); await D.espera(30)
  let v = m
  const boton = (k) => v.raiz.busca(n => n.getAttribute('data-velas') === k)
  ok(boton('15m') && boton('4h') && boton('diario') && !boton('semanal') && !boton('mensual') && boton('diario').getAttribute('data-elegida') === 'suya', '«Cierra»: 15m, 1h, 4h y D; de entrada, diarias')
  D.pulsa(boton('15m')); await D.espera(20)
  D.pulsa(m.raiz.busca(n => n.tagName === 'BUTTON' && n.textContent === 'Crear alerta')); await D.espera(20)
  ok(guardada?.regla.velas === '15m' && guardada.regla.nivel === 100 && guardada.despues === 'una_al_dia', 'con 15 min se guarda con «Una vez al día»')
  v = monta({ ...cierra(undefined), id: undefined }); await D.espera(30); D.pulsa(boton('15m')); await D.espera(20)
  D.pulsa(boton('diario')); await D.espera(20); D.pulsa(v.raiz.busca(n => n.tagName === 'BUTTON' && n.textContent === 'Crear alerta')); await D.espera(20)
  ok(guardada.regla.velas === undefined && guardada.despues === 'una_vez', 'de vuelta a diarias: «Una vez», y se guarda como siempre')
  console.log(fallos ? `alertas-horas: ${fallos} FALLOS` : 'alertas-horas: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
