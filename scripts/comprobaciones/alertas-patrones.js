// scripts/comprobaciones/alertas-patrones.js — §364: alertas de una LISTA o una VISTA con los patrones de «Oportunidades»
// (lib/alertas/patrones.js). Las corre comunes.sh. Termina en 0 si todo da lo esperado. Cifras a mano.
//
// FILAS INVENTADAS (como las da oportunidadesDe, ya con su símbolo):
//   ALFA bandera «a punto»: pico el 01/12, orden 52,40, stop 49,80 (riesgo (52,40 − 49,80) / 52,40 = 4,96 %).
//   BETA base «ha roto»: techo 30, entrada 30,00, stop 28,50, volumen al romper ×1,8.
//   GAMA base «a punto» con riesgo 2 % → quitada (posible OPA): no cuenta nunca.
//   DELTA taza «a punto» (borde 10/11): solo cuenta si la alerta mira la taza.
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arnes.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'clave-arnes'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso'), path = require('path')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }

;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/alertas/patrones.js'), M = require(R + '/lib/alertas/motor.js')
  const alfa = { simbolo: 'ALFA', setup: 'bandera', lista: 'aPunto', entrada: 52.4, stop: 49.8, riesgo: (52.4 - 49.8) / 52.4, bandera: { fechaPico: '2026-12-01' }, ultima: '2026-12-09' }
  const beta = { simbolo: 'BETA', setup: 'base', lista: 'rompe', entrada: 30, stop: 28.5, riesgo: 0.05, caja: { techo: 30 }, vol: { ruptura: 1.8 }, ultima: '2026-12-09' }
  const gama = { simbolo: 'GAMA', setup: 'base', lista: 'aPunto', entrada: 20, stop: 19.6, riesgo: 0.02, quitado: 'riesgo', caja: { techo: 20 } }
  const delta = { simbolo: 'DELTA', setup: 'taza', lista: 'aPunto', entrada: 80, stop: 74, riesgo: 0.075, taza: { fechaBorde: '2026-11-10' } }
  const filas = [alfa, beta, gama, delta]
  const regla = { setups: ['base', 'bandera'], listas: ['rompe', 'aPunto'], entradaAuto: true }
  const madre = { id: 'm1', ambito: 'vista', ambito_id: '12', simbolo: null, tipo: 'patron', regla, despues: 'cada_vez' }

  // 1) La validación
  ok(!M.validaAlerta(madre).length, 'una alerta de vista con patrones es válida (sin símbolo)')
  ok(M.validaAlerta({ ...madre, ambito_id: null }).join(' ').includes('Elige la vista'), 'sin decir qué vista, no')
  ok(M.validaAlerta({ ...madre, regla: { ...regla, setups: [] } }).join(' ').includes('al menos un patrón'), 'sin patrones, no')
  ok(M.validaAlerta({ ...madre, regla: { ...regla, listas: [] } }).join(' ').includes('de qué avisa'), 'sin «de qué avisa», no')
  ok(M.validaAlerta({ ...madre, ambito: 'valor', ambito_id: null, simbolo: 'AAPL' }).length === 0, '§391: un patrón de un solo valor, ahora sí')
  ok(!M.validaAlerta({ simbolo: 'AAPL', tipo: 'toca', regla: { nivel: 1, sentido: 'sube' } }).length, 'las de un valor siguen igual')

  // 2) Qué cuenta: sus patrones, sin las quitadas
  const cuentan = P.filasQueCuentan(filas, regla)
  ok(cuentan.map(o => o.simbolo).join(',') === 'ALFA,BETA', 'cuentan ALFA (bandera) y BETA (base); GAMA quitada por riesgo y DELTA (taza) no se mira')
  // Con el filtro ⚙ de volumen al romper ≥ ×2 en la base, BETA (×1,8) se va.
  const conVol = P.filasQueCuentan(filas, regla, { base: { vol: { on: true, v: 2 } } })
  ok(conVol.map(o => o.simbolo).join(',') === 'ALFA', 'con «volumen al romper ×2» en la base, BETA (×1,8) no cuenta')

  // 3) Los avisos: nuevos, y sin repetir
  const n1 = P.nuevosAvisos(cuentan, regla)
  ok(n1.length === 2 && n1[0].clave === 'bandera|2026-12-01' && n1[1].clave === 'base|30', 'primer día: 2 avisos, con su clave (pico de la bandera, techo de la base)')
  ok(P.textoAviso(n1[0]) === 'ALFA a punto · Bandera alcista · orden 52,40, stop 49,80', 'texto del «a punto»: ' + P.textoAviso(n1[0]))
  ok(P.textoAviso(n1[1]) === 'BETA ha roto · Base ajustada (×1,8) · entrada 30,00, stop 28,50', 'texto del «ha roto»: ' + P.textoAviso(n1[1]))
  const f = P.fraseAvisos('Empresas con poca deuda', n1)
  ok(f.titulo === 'Empresas con poca deuda · 1 a punto: ALFA · 1 ha roto: BETA', 'título del aviso (§377): ' + f.titulo)
  ok(f.simbolos.join() === 'ALFA,BETA', 'el aviso lleva sus valores (la notificación lleva a ellos): ' + f.simbolos.join())
  const saltos = n1.map(o => ({ detalle: { avisos: [{ simbolo: o.simbolo, clave: o.clave, lista: o.lista }] } }))
  const ya = P.yaAvisados(saltos)
  // Al día siguiente la línea de la bandera baja a 52,10 y ALFA ROMPE: misma bandera (pico 01/12) → no se repite.
  const alfa2 = { ...alfa, lista: 'rompe', entrada: 52.1 }
  ok(P.nuevosAvisos([{ ...alfa, entrada: 52.1 }, beta], regla, ya).length === 0, 'al día siguiente, la misma bandera aún a punto y la misma base: sin aviso')
  ok(P.nuevosAvisos([alfa2, beta], regla, ya).length === 0, 'la bandera de ALFA rompe, con «alertas en la entrada»: sin aviso (lo da su alerta «toca»)')
  const sinAuto = { ...regla, entradaAuto: false }
  ok(P.nuevosAvisos([alfa2, beta], sinAuto, ya).map(o => `${o.simbolo} ${o.lista}`).join() === 'ALFA rompe', 'sin «alertas en la entrada»: avisa «ALFA ha roto» (la base de BETA no se repite)')
  const alfa3 = { ...alfa, bandera: { fechaPico: '2026-12-15' } }
  ok(P.nuevosAvisos([alfa3], regla, ya).length === 1, 'una bandera NUEVA del mismo valor (otro pico) sí avisa')
  ok(P.nuevosAvisos(cuentan, { ...regla, listas: ['rompe'] }).map(o => o.simbolo).join(',') === 'BETA', 'si solo avisa de «ha roto», solo BETA')

  // 4) Las alertas automáticas en la entrada
  ok(!P.caducada({ ...madre, caduca: '2026-12-14' }, '2026-12-14') && P.caducada({ ...madre, caduca: '2026-12-14' }, '2026-12-15') && !P.caducada(madre, '2030-01-01'), '§365: con «Caduca 14/12» vale el 14 y se apaga el 15; sin fecha, nunca')
  const p1 = P.planHijas(madre, cuentan, [])
  ok(p1.crear.length === 1 && p1.crear[0].simbolo === 'ALFA' && p1.crear[0].regla.nivel === 52.4 && p1.crear[0].regla.sentido === 'sube' && p1.crear[0].padre === 'm1' && p1.crear[0].despues === 'una_vez', 'crea una «toca 52,40 al subir» en ALFA (solo los «a punto»)')
  ok(p1.crear[0].nota === 'Entrada de Bandera alcista (stop 49,80, riesgo 5,0 %)', 'su nota: ' + p1.crear[0].nota)
  const hija = { id: 'h1', simbolo: 'ALFA', regla: { nivel: 52.4, sentido: 'sube', clave: 'bandera|2026-12-01' }, activa: true }
  const p2 = P.planHijas(madre, [{ ...alfa, entrada: 52.1 }], [hija])
  ok(!p2.crear.length && p2.cambiar.length === 1 && p2.cambiar[0].regla.nivel === 52.1 && !p2.quitar.length, 'la línea baja a 52,10: se cambia el nivel de la hija, no se crea otra')
  ok(!P.planHijas(madre, [alfa], [hija]).cambiar.length, 'mismo nivel: nada que cambiar')
  ok(P.planHijas(madre, [beta], [hija]).quitar.join() === 'h1', 'la bandera de ALFA ya no sale (se deshizo): se quita su hija')
  ok(!P.planHijas(madre, [beta], [{ ...hija, activa: false }]).quitar.length, 'una hija que ya saltó (apagada) se queda en el historial')
  const tazaAlfa = { ...alfa, setup: 'taza', taza: { fechaBorde: '2026-11-20' } }
  const p3 = P.planHijas(madre, [alfa, tazaAlfa], [])
  ok(p3.crear.length === 1, 'bandera y taza de ALFA con la misma orden 52,40: una sola alerta en ese precio')
  ok(!P.planHijas({ ...madre, regla: { ...regla, entradaAuto: false } }, cuentan, []).crear.length, 'sin «alertas en la entrada», no crea ninguna')

  // 5) La pantalla: panel y ventana
  const React = require(path.join(R, 'node_modules', 'react')), RDS = require(path.join(R, 'node_modules', 'react-dom', 'server')), RDC = require(path.join(R, 'node_modules', 'react-dom', 'client'))
  const PA = require(R + '/components/PanelAlertas.js'), Pa = require(R + '/lib/alertas/pantalla.js')
  const grupos = { listas: [{ id: 'l1', name: 'Degiro' }], vistas: [{ id: 12, nombre: 'Rentabilidad y poca deuda' }] }
  const madreF = { ...madre, id: 'm1', ambito_id: '12', activa: true, creada: '2026-12-09T10:00:00Z' }
  const hijaF = { id: 'h1', simbolo: 'ALFA', tipo: 'toca', regla: { nivel: 52.4, sentido: 'sube', clave: 'bandera|2026-12-01' }, despues: 'una_vez', activa: true, padre: 'm1', nota: 'Entrada de Bandera alcista (stop 49,80, riesgo 5,0 %)' }
  const estado = { alertas: [madreF, hijaF], saltos: [{ id: 3, alerta_id: 'm1', simbolo: 'BETA', cuando: '2026-12-09T22:20:00Z', visto: false, detalle: { titulo: 'BETA: ha roto · Base ajustada', texto: '«Rentabilidad y poca deuda» · BETA ha roto' } }], grupos, disponible: true, cambiar: async () => {}, borrar: async () => {}, vistos: async () => {} }
  const hp = RDS.renderToString(React.createElement(PA.PanelAlertas, { simbolo: 'AAPL', ahora: 228.4, estado: { ...estado, saltos: [], precios: { ALFA: 50 } }, onNueva: () => {}, onEditar: () => {} })).split('<!-- -->').join('')
  const hs = RDS.renderToString(React.createElement(PA.PanelAlertas, { simbolo: 'AAPL', ahora: 228.4, estado, onNueva: () => {}, onEditar: () => {} })).split('<!-- -->').join('')
  ok(hp.includes('Esperan una señal') && hp.includes('Vista «Rentabilidad y poca deuda»') && hp.includes('Patrones: Base ajustada, Bandera alcista · rompe o a punto · alerta en la entrada'), 'el panel: en «Esperan una señal», la vista y su resumen')
  ok(hp.includes('tras el cierre · 1 alerta en la entrada ahora') && hp.includes('le falta un 4,8 %') && hp.includes('puesta sola por Vista «Rentabilidad y poca deuda»'), 'cuántas alertas puso en la entrada, y la hija (ALFA: 52,40 con el precio de la última pasada en 50 → le falta un 4,8 %) dice quién la puso')
  ok(hs.includes('BETA: ha roto · Base ajustada'), 'el salto de la vista sale arriba, sin ver')
  ok(Pa.asiSeLee(madreF, grupos).startsWith('Cada día, tras el cierre de Nueva York, mira los valores de la vista «Rentabilidad y poca deuda» (los que pasan sus filtros ese día) y avisa de los que rompen y los que se ponen a punto con Base ajustada, Bandera alcista'), '«Así se lee» de la alerta de vista')
  ok(Pa.nombreGrupo({ ambito: 'lista', ambito_id: 'zz' }, grupos) === 'Una lista que ya no existe', 'una lista borrada se dice')
  // Clics: «+ Nueva» en AAPL → «Una vista del screener» → elige patrones → Crear.
  let guardada = null
  const m = D.monta(React.createElement(PA.VentanaAlerta, { inicial: Pa.alertaNueva('AAPL', null, 228.4), ahora: 228.4, grupos, onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC); await D.espera(20)
  const q = (k, v) => m.raiz.busca(n => n.getAttribute(k) != null && (v == null || n.getAttribute(k) === String(v)))
  ok(!!q('data-ambito', 'valor') && q('data-ambito', 'valor').textContent === 'Solo AAPL', 'la ventana pregunta «De qué valores»: Solo AAPL / Una lista / Una vista')
  D.pulsa(q('data-ambito', 'vista')); await D.espera(20)
  ok(!!q('data-patron-alerta') && m.raiz.textContent.includes('Nueva alerta · Vista «Rentabilidad y poca deuda»'), 'al pulsar «Una vista del screener», elige la primera vista y enseña los patrones')
  D.propsDe(q('data-setup-alerta', 'pivote')).onChange(); await D.espera(10); D.propsDe(q('data-lista-alerta', 'aPunto')).onChange(); await D.espera(20)
  const crear = m.raiz.busca(n => n.tagName === 'BUTTON' && n.textContent === 'Crear alerta')
  D.pulsa(crear); await D.espera(30)
  ok(guardada && guardada.ambito === 'vista' && guardada.ambito_id === '12' && guardada.simbolo === null && guardada.tipo === 'patron' && guardada.regla.setups.join() === 'base,taza,bandera,retroceso,triangulo,estructura,plana,vcp' && guardada.regla.listas.join() === 'rompe' && guardada.regla.entradaAuto === true && !M.validaAlerta(guardada).length, 'guarda la alerta de la vista: sin el pivote (§382: con el retroceso; §404: con el triángulo; §406: con la estructura), solo «ha roto», con alertas en la entrada')
  m.quita()
  const m2 = D.monta(React.createElement(PA.VentanaAlerta, { inicial: Pa.alertaNueva('AAPL', null, 228.4), ahora: 228.4, grupos, onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC); await D.espera(20)
  const q2 = (k, v) => m2.raiz.busca(n => n.getAttribute(k) != null && (v == null || n.getAttribute(k) === String(v)))
  D.pulsa(q2('data-ambito', 'lista')); await D.espera(20); D.pulsa(q2('data-ambito', 'valor')); await D.espera(20)
  ok(!q2('data-patron-alerta') && m2.raiz.textContent.includes('Valor ahora') && m2.raiz.textContent.includes('Nueva alerta · AAPL'), 'ida y vuelta a «Solo AAPL»: vuelve la alerta de AAPL de siempre')
  m2.quita()
  // §391: «Un patrón» con «Solo AAPL».
  const m3 = D.monta(React.createElement(PA.VentanaAlerta, { inicial: Pa.alertaNueva('AAPL', null, 228.4), ahora: 228.4, grupos, onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC); await D.espera(20)
  const q3 = (k, v) => m3.raiz.busca(n => n.getAttribute(k) != null && (v == null || n.getAttribute(k) === String(v)))
  D.propsDe(q3('data-campo', 'tipo')).onChange({ target: { value: 'patron' } }); await D.espera(20)
  ok(!!q3('data-patron-alerta') && !!q3('data-setup-alerta', 'bandera') && !m3.raiz.textContent.includes('Después de saltar') && m3.raiz.textContent.includes('Nueva alerta · AAPL'), '«Un patrón» en AAPL: sus casillas, sin «Después de saltar»')
  ok(/mira AAPL y avisa si se pone a punto o rompe un patrón de estos/.test(q3('data-asi-se-lee').textContent), '«Así se lee» del patrón en un valor')
  guardada = null
  D.pulsa(m3.raiz.busca(n => n.tagName === 'BUTTON' && n.textContent === 'Crear alerta')); await D.espera(30)
  ok(guardada && guardada.tipo === 'patron' && guardada.simbolo === 'AAPL' && (guardada.ambito || 'valor') === 'valor' && guardada.despues === 'cada_vez' && guardada.regla.listas.length === 2 && !M.validaAlerta(guardada).length, 'guarda el patrón de AAPL (cada vez, rompe y a punto)')
  m3.quita()
  // §391: la lista se elige con un buscador (escribir filtra).
  const m4 = D.monta(React.createElement(PA.VentanaAlerta, { inicial: Pa.alertaNueva('AAPL', null, 228.4), ahora: 228.4, grupos, onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC); await D.espera(20)
  const q4 = (k, v) => m4.raiz.busca(n => n.getAttribute(k) != null && (v == null || n.getAttribute(k) === String(v)))
  D.pulsa(q4('data-ambito', 'lista')); await D.espera(20)
  const caja = q4('data-buscar', 'grupo-alerta')
  ok(!!caja && caja.value === grupos.listas[0].name, `la lista, con buscador y la primera ya escrita («${caja && caja.value}»)`)
  m4.quita()

  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
