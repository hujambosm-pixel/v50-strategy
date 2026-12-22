// scripts/comprobaciones/alertas-dibujo.js — la alerta «toca un dibujo» (lib/alertas/dibujo.js, docs/builder.md §388). Cuentas a mano.
// No usa la red ni la base. Termina en 0 si todo va bien. La corre comunes.sh.
//
// Velas diarias del lunes 02/11 al viernes 13/11/2026 (10 sesiones: índices 0 … 9).
//   Línea de tendencia de (lun 02/11, 100) a (vie 06/11, 104): sube 1 por sesión. Hoy, vie 13/11 = índice 9 → 100 + 9 = 109 (alargada
//   más allá de su segundo punto). Un rayo con los mismos puntos, igual. Horizontal en 95 → 95 siempre.
//   Precio de ahora 105 → la línea (109) está por encima: avisa al SUBIR. Máximo del día 110 → la toca: salta a 109.
//   Movida: los puntos cambian a (02/11, 100) → (06/11, 96): baja 1 por sesión → hoy 91, por debajo de 105 → ahora avisa al BAJAR; y
//   ese día solo cuenta el precio de ahora: aunque el mínimo del día fuera 90, no salta (ahora 105 > 91).
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-falsa-del-arnes'
const path = require('path')
const C0 = require('./cargador')
let fallos = 0, n = 0
const ok = (c, t) => { n++; console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  await C0.prepara(); C0.registra(C0.RAIZ)
  const Dj = require(path.join(C0.RAIZ, 'lib/alertas/dibujo.js'))
  const M = require(path.join(C0.RAIZ, 'lib/alertas/motor.js'))
  const Pt = require(path.join(C0.RAIZ, 'lib/alertas/pantalla.js'))
  const FECHAS = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13']
  const HOY = '2026-11-13'
  const linea = { id: 'L1', tipo: 'tendencia', puntos: [{ fecha: '2026-11-02', precio: 100 }, { fecha: '2026-11-06', precio: 104 }] }
  const rayo = { ...linea, id: 'R1', tipo: 'rayo' }
  const horiz = { id: 'H1', tipo: 'horizontal', puntos: [{ fecha: '2026-11-03', precio: 95 }] }
  const caja = { id: 'C1', tipo: 'rectangulo', puntos: linea.puntos }

  // ── El precio de la línea hoy ──
  ok(Dj.nivelDeDibujo(linea, FECHAS, HOY) === 109, `tendencia alargada: hoy 109 (${Dj.nivelDeDibujo(linea, FECHAS, HOY)})`)
  ok(Dj.nivelDeDibujo(rayo, FECHAS, HOY) === 109 && Dj.nivelDeDibujo(horiz, FECHAS, HOY) === 95, 'rayo 109; horizontal 95')
  ok(Dj.nivelDeDibujo(linea, FECHAS, '2026-11-04') === 102, 'entre sus puntos: miércoles 04/11 → 102')
  ok(Dj.nivelDeDibujo(caja, FECHAS, HOY) === null && !Dj.conAlerta(caja), 'un rectángulo no lleva alerta')

  // ── La alerta nueva ──
  const nueva = Dj.alertaDeDibujo('aapl', linea, FECHAS, 105)
  ok(nueva.simbolo === 'AAPL' && nueva.tipo === 'toca' && nueva.regla.nivel === 109 && nueva.regla.sentido === 'sube' && nueva.regla.dibujo === 'L1' && nueva.regla.firma === Dj.firmaDibujo(linea) && nueva.despues === 'una_vez', `la nueva: toca 109 al subir, sigue a L1 (${JSON.stringify(nueva.regla)})`)
  ok(M.validaAlerta(nueva).length === 0 && Dj.esAlertaDibujo(nueva), 'es una «toca» válida')

  // ── El comprobador ──
  const guardada = { ...nueva, id: 'a1', creada: '2026-11-01T12:00:00Z', regla: { ...nueva.regla, nivel: 108 } }
  let pr = Dj.preparaAlertaDibujo(guardada, [linea, horiz], FECHAS, HOY, 105, '2026-11-13T18:00:00Z')
  ok(pr.alerta.regla.nivel === 109 && pr.cambios.regla?.nivel === 109 && pr.alerta.regla.sentido === 'sube' && pr.alerta.creada === guardada.creada, 'pone el nivel de hoy (108 → 109) y lo guarda; el sentido no cambia')
  const ctx = (dia) => ({ fecha: HOY, dia, cerrada: false, cierreAyer: 104 })
  let r = M.seCumple(pr.alerta, ctx({ abre: 104, maximo: 110, minimo: 103, ahora: 105 }))
  ok(r.cumple === true && r.precio === 109, `máximo 110 ≥ 109 → salta a 109 (${JSON.stringify(r)})`)
  ok(M.fraseSalto(pr.alerta, r, ctx({ maximo: 110, ahora: 105 })).titulo === 'AAPL tocó tu línea (109,00)', 'el aviso: «AAPL tocó tu línea (109,00)»')
  pr = Dj.preparaAlertaDibujo({ ...guardada, regla: { ...guardada.regla, nivel: 109 } }, [linea], FECHAS, HOY, 105, '2026-11-13T18:00:00Z')
  ok(Object.keys(pr.cambios).length === 0, 'si el nivel no cambia, no se escribe nada')
  ok(Dj.preparaAlertaDibujo(guardada, [horiz], FECHAS, HOY, 105, '2026-11-13T18:00:00Z').apagar === true, 'la línea ya no está → se apaga')
  // Movida
  const movida = { ...linea, puntos: [{ fecha: '2026-11-02', precio: 100 }, { fecha: '2026-11-06', precio: 96 }] }
  pr = Dj.preparaAlertaDibujo(guardada, [movida], FECHAS, HOY, 105, '2026-11-13T18:00:00Z')
  ok(pr.alerta.regla.nivel === 91 && pr.alerta.regla.sentido === 'baja' && pr.cambios.regla.firma === Dj.firmaDibujo(movida) && pr.cambios.regla.movida === '2026-11-13T18:00:00.000Z', `movida: hoy 91, ahora avisa al bajar (${JSON.stringify(pr.alerta.regla)})`)
  r = M.seCumple(pr.alerta, ctx({ abre: 104, maximo: 106, minimo: 90, ahora: 105 }))
  ok(r.cumple === false, 'el día en que se mueve solo cuenta el precio de ahora: el mínimo de 90 de antes no la hace saltar')
  // La pasada siguiente, mismo día (firma ya guardada): sigue contando solo el precio de ahora.
  const yaMovida = { ...guardada, regla: pr.cambios.regla }
  const pr2 = Dj.preparaAlertaDibujo(yaMovida, [movida], FECHAS, HOY, 105, '2026-11-13T18:15:00Z')
  ok(Object.keys(pr2.cambios).length === 0 && M.seCumple(pr2.alerta, ctx({ abre: 104, maximo: 106, minimo: 90, ahora: 105 })).cumple === false, 'en la pasada siguiente del mismo día, tampoco')
  ok(M.seCumple(pr2.alerta, ctx({ abre: 104, maximo: 106, minimo: 90, ahora: 90.5 })).cumple === true, 'si el precio de ahora llega a la línea (90,50 ≤ 91), salta')
  const otroDia = Dj.preparaAlertaDibujo(yaMovida, [movida], [...FECHAS, '2026-11-16'], '2026-11-16', 95, '2026-11-16T18:00:00Z')
  ok(otroDia.alerta.regla.nivel === 90 && M.seCumple(otroDia.alerta, { fecha: '2026-11-16', dia: { abre: 95, maximo: 96, minimo: 89, ahora: 95 }, cerrada: false, cierreAyer: 95 }).cumple === true, 'al día siguiente (línea en 90) cuenta otra vez el mínimo del día (89)')

  // ── Pantalla ──
  ok(Pt.resumenAlerta(guardada) === 'Toca tu línea (hoy 108,00)', 'el resumen corto')
  ok(/TOQUE tu línea/.test(Pt.asiSeLee(guardada)) && /hoy la línea está en 108,00, por encima/.test(Pt.asiSeLee(guardada)) && /No espera a la punta que dibujaste/.test(Pt.asiSeLee(guardada)) && /si la borras, se apaga/.test(Pt.asiSeLee(guardada)), '«Así se lee»: toca, alargada, no espera a la punta')
  ok(Pt.lineasDeAlertas([guardada, { ...guardada, id: 'a2', regla: { nivel: 120, sentido: 'sube' } }], 'AAPL').map(x => x.id).join() === 'a2', 'la de un dibujo no pinta otra línea en el gráfico (la línea es el dibujo)')
  const React = require('react'), RDS = require('react-dom/server')
  const PA = require(path.join(C0.RAIZ, 'components/PanelAlertas.js'))
  const h = RDS.renderToString(React.createElement(PA.VentanaAlerta, { inicial: nueva, ahora: 105, onGuardar: async () => {}, onCerrar: () => {} })).split('<!-- -->').join('')
  ok(h.includes('data-alerta-dibujo') && h.includes('El precio TOCA la línea') && h.includes('El precio CIERRA POR ENCIMA de la línea') && h.includes('El precio CIERRA POR DEBAJO de la línea') && h.includes('109,00') && !h.includes('data-campo="nivel"') && !h.includes('data-campo="tipo"') && h.includes('Crear alerta'), 'la ventana: «toca tu línea», sin campo de precio ni de tipo')

  // ── §390: «Cierra al otro lado de la línea» ──
  const cierra = Dj.cambiaFormaDibujo(nueva, 'cierra', 105)
  ok(cierra.tipo === 'cierra' && cierra.regla.lado === 'encima' && cierra.regla.nivel === 109 && cierra.regla.dibujo === 'L1' && cierra.regla.sentido === undefined && M.validaAlerta(cierra).length === 0, 'pasar a «cierra»: la línea (109) está por encima del precio (105) → avisa si CIERRA por encima')
  ok(Dj.cambiaFormaDibujo(cierra, 'toca', 105).regla.sentido === 'sube' && Dj.cambiaFormaDibujo(cierra, 'toca', 105).regla.lado === undefined, 'y volver a «toca»')
  ok(Dj.alertaDeDibujo('AAPL', horiz, FECHAS, 105, 'cierra').regla.lado === 'debajo', 'horizontal en 95 con el precio a 105: avisa si cierra por debajo')
  const cG = { ...cierra, id: 'c1', creada: '2026-11-01T12:00:00Z' }
  const prc = Dj.preparaAlertaDibujo(cG, [linea], FECHAS, HOY, 105, '2026-11-13T22:15:00Z')
  const ctxC = (ahora) => ({ fecha: HOY, dia: { abre: 104, maximo: 111, minimo: 103, ahora }, cerrada: true, cierreAyer: 104 })
  ok(M.seCumple(prc.alerta, ctxC(108)).cumple === false, 'el máximo pasa de la línea (111 > 109) pero cierra en 108: no salta')
  const rc = M.seCumple(prc.alerta, ctxC(110))
  ok(rc.cumple === true && rc.precio === 110 && M.fraseSalto(prc.alerta, rc, ctxC(110)).titulo === 'AAPL cerró por encima de tu línea (109,00)', 'cierra en 110 > 109: salta («AAPL cerró por encima de tu línea (109,00)»)')
  ok(M.seCumple(prc.alerta, { ...ctxC(110), cerrada: false }).cumple === null, 'sin cerrar, no se mira')
  const prcM = Dj.preparaAlertaDibujo(cG, [movida], FECHAS, HOY, 105, '2026-11-13T22:15:00Z')
  ok(prcM.alerta.regla.nivel === 91 && prcM.alerta.regla.lado === 'encima' && prcM.alerta.regla.espera === true && prcM.cambios.regla.espera === true, '§422: movida a 91 (por debajo del precio): SIGUE avisando si cierra por encima, y espera a que vuelva a cruzarla')
  // §422 · A mano: la línea movida baja 1 por sesión: jue 12/11 = 92, vie 13/11 = 91, lun 16 = 90, mar 17 = 89, mié 18 = 88.
  ok(M.seCumple(prcM.alerta, ctxC(105)).cumple === false, '§422: el viernes cierra en 105 > 91, pero el jueves (104 > 92) ya estaba por encima: no salta')
  const F2 = [...FECHAS, '2026-11-16', '2026-11-17', '2026-11-18'], eM = { ...cG, regla: prcM.cambios.regla }
  const paso = (al, k, ahora, ayer) => { const p = Dj.preparaAlertaDibujo(al, [movida], F2.slice(0, k + 1), F2[k], ahora, F2[k] + 'T22:15:00Z', ayer); return { al: { ...al, ...p.cambios }, cumple: M.seCumple(p.alerta, { fecha: F2[k], dia: { ahora }, cerrada: true, cierreAyer: ayer }).cumple } }
  const p10 = paso(eM, 10, 85, 105), p11 = paso(p10.al, 11, 93, 85)
  ok(p10.cumple === false && p10.al.regla.espera === true, '§422: el lunes cierra en 85 (< 90): no salta')
  ok(p11.cumple === true && p11.al.regla.espera === undefined && p11.al.regla.lado === 'encima', '§422: el martes cierra en 93 (> 89), tras cerrar el lunes por debajo: la ha roto → SALTA')
  const cerca = Dj.preparaAlertaDibujo(cG, [{ ...linea, puntos: [{ fecha: '2026-11-02', precio: 98 }, { fecha: '2026-11-06', precio: 102 }] }], FECHAS, HOY, 108, '2026-11-13T20:00:00Z', 104)
  ok(cerca.alerta.regla.nivel === 107 && cerca.alerta.regla.espera === undefined && M.seCumple(cerca.alerta, ctxC(108)).cumple === true, '§422: un retoque (109 → 107) el mismo día en que la rompe: ayer cerró en 104 (< 106) y hoy en 108 → SALTA, no se pierde')
  const aD = Dj.cambiaFormaDibujo(cierra, 'cierra', 105, 'debajo')
  ok(aD.regla.lado === 'debajo' && aD.regla.espera === true && M.validaAlerta(aD).length === 0 && Pt.enEspera(aD) && Pt.textoFalta(aD, 105).texto === 'espera a que vuelva a cruzarla' && /Ahora mismo espera: el precio ya estaba por debajo/.test(Pt.asiSeLee(aD)), '§422: el criterio lo eliges tú en la ventana («cierra por debajo»); si ya está a ese lado, lo dice y espera')
  ok(JSON.stringify(Pt.reglaArrastrada({ tipo: 'cierra', regla: { nivel: 110, lado: 'encima' } }, 90, 105)) === JSON.stringify({ nivel: 90, lado: 'encima', espera: true }) && JSON.stringify(Pt.reglaArrastrada({ tipo: 'cierra', regla: { nivel: 90, lado: 'encima', espera: true } }, 110, 105)) === JSON.stringify({ nivel: 110, lado: 'encima' }), '§422: lo mismo al arrastrar un «Cierra por encima» de un precio')
  ok(JSON.stringify(M.conEspera({ nivel: 90, lado: 'encima', espera: true }, 85)) === JSON.stringify({ nivel: 90, lado: 'encima' }), '§422: un cierre al otro lado quita la espera')
  ok(Pt.resumenAlerta(cG) === 'Cierra por encima de tu línea (hoy 109,00)' && /CIERRE por encima de tu línea/.test(Pt.asiSeLee(cG)) && /si la cruza durante el día pero cierra al mismo lado, no salta/.test(Pt.asiSeLee(cG)), 'resumen y «Así se lee» de «cierra»')
  ok(Pt.lineasDeAlertas([cG], 'AAPL').length === 0 && Dj.esAlertaDibujo(cG), 'tampoco pinta otra línea')

  console.log(fallos ? `\n${fallos} FALLOS de ${n}` : `\nTODO BIEN (${n})`)
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
