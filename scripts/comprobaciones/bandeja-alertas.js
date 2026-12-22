// scripts/comprobaciones/bandeja-alertas.js — §385: la bandeja de la 🔔 de arriba (BandejaAlertas de components/PanelAlertas.js).
// Con saltos inventados: los no vistos arriba y en rojo, «Ver» marca el visto y abre el valor, «✓ Todos vistos», Esc cierra.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
;(async () => {
  D.pon(); await C0.prepara(); C0.registra(R)
  const React = require('react'), RDC = require('react-dom/client'), PA = require(R + '/components/PanelAlertas.js')
  const vistos = [], vistosLlamadas = [], ver = [], cierres = []
  const estado = { saltos: [
    { id: 1, simbolo: 'ALFA', cuando: '2026-12-10T21:15:00Z', visto: true, detalle: { titulo: 'ALFA tocó 52,40', texto: 'Toca el precio' } },
    { id: 2, simbolo: 'BETA', cuando: '2026-12-09T21:15:00Z', visto: false, detalle: { titulo: 'BETA rompió una base ajustada', texto: 'Vista «Poca deuda» · entrada 30,00' } },
    { id: 3, simbolo: 'GAMA', cuando: '2026-12-11T15:00:00Z', visto: false, detalle: { titulo: 'GAMA cerró bajo 20' } }],
    ultimaPasada: { cuando: new Date().toISOString(), texto: 'hoy' }, vistos: async (q) => { vistosLlamadas.push(q) } }
  const m = D.monta(React.createElement(PA.BandejaAlertas, { estado, onVer: (s) => ver.push(s), onGestionar: () => ver.push('gestionar'), onCierra: () => cierres.push(1) }), RDC); await D.espera(20)
  const filas = m.raiz.conAtributo('data-bandeja-salto').map(x => x.getAttribute('data-bandeja-salto') + ':' + x.getAttribute('data-visto'))
  ok(filas.join() === '3:0,2:0,1:1', `los no vistos arriba (el más nuevo primero) y luego los vistos (${filas.join()})`)
  ok(m.raiz.textContent.includes('2 sin ver') && m.raiz.textContent.includes('BETA rompió una base ajustada') && m.raiz.textContent.includes('Vista «Poca deuda»'), 'cabecera «2 sin ver», título y texto de cada aviso')
  D.pulsa(m.raiz.conAtributo('data-bandeja-salto', '2')[0]); await D.espera(10)
  ok(ver[0] === 'BETA' && JSON.stringify(vistosLlamadas[0]) === '{"ids":[2]}', 'pulsar el aviso abre el gráfico de BETA y lo marca como visto')
  D.pulsa(m.raiz.conAtributo('data-bandeja-salto', '1')[0]); await D.espera(10)
  ok(ver[1] === 'ALFA' && vistosLlamadas.length === 1, 'pulsar uno ya visto solo abre el gráfico')
  D.pulsa(m.raiz.conAtributo('data-bandeja-todos')[0]); await D.espera(10)
  ok(JSON.stringify(vistosLlamadas[1]) === '{"ids":[3,2]}', '«✓ Todos vistos» marca los dos no vistos')
  D.pulsa(m.raiz.conAtributo('data-bandeja-gestionar')[0]); await D.espera(10)
  ok(ver[2] === 'gestionar' && !!m.raiz.conAtributo('data-bandeja-comprobador')[0], '«Gestionar tus alertas ›» abre la pestaña; abajo, la última comprobación')
  D.pulsa(m.raiz.conAtributo('data-bandeja-fondo')[0]); await D.espera(10)
  ok(cierres.length >= 1, `pulsar fuera la cierra (${cierres.length})`)
  // §386: la alerta rellena de una vista o una lista (botones del screener y del menú de las listas)
  const M = require(R + '/lib/alertas/motor.js'), grupos = { listas: [{ id: 7, name: 'Degiro' }], vistas: [{ id: 12, nombre: 'Poca deuda' }] }
  for (const [amb, id, txt] of [['vista', 12, 'Vista «Poca deuda»'], ['lista', 7, 'Lista «Degiro»']]) {
    const ini = PA.alertaDeGrupo(amb, id)
    ok(!M.validaAlerta(ini).length && ini.tipo === 'patron' && ini.regla.setups.length === 9 && ini.ambito_id === String(id), amb + ': la alerta rellena es válida (patrones, los nueve: §404 triángulo, §406 estructura, §407 base plana, §409 VCP)')
    let guardada = null
    const w = D.monta(React.createElement(PA.VentanaAlerta, { inicial: ini, ahora: null, grupos, onGuardar: async (x) => { guardada = x }, onCerrar: () => {} }), RDC); await D.espera(20)
    ok(w.raiz.textContent.includes(txt), amb + ': la ventana se abre ya en «' + txt + '» (' + w.raiz.textContent.slice(0, 60) + ')')
    D.pulsa(w.raiz.busca(n => n.tagName === 'BUTTON' && n.textContent === 'Crear alerta')); await D.espera(30)
    ok(guardada && guardada.ambito === amb && guardada.ambito_id === String(id), amb + ': «Crear alerta» la guarda')
  }
  console.log(fallos ? `bandeja-alertas: ${fallos} fallo(s)` : 'bandeja-alertas: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
