// scripts/comprobaciones/alertas-panel.js — §420: la pestaña «Alertas» por cercanía, los avisos agrupados y lo que se marca en el gráfico.
// Cuentas a mano, sin red ni base. Termina en 0 si todo va bien. La corre comunes.sh.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://falso.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'clave-falsa-de-la-prueba'
const C0 = require('./cargador'), R = C0.RAIZ, D = require('./domFalso')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'MAL '} ${t}`); if (!c) fallos++ }
const igual = (a, b, t) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, x === y ? t : `${t} → ${x} ≠ ${y}`) }
;(async () => {
  D.pon(); document.querySelector = document.querySelector || (() => null); await C0.prepara(); C0.registra(R)
  const P = require(R + '/lib/alertas/pantalla.js'), PA = require(R + '/components/PanelAlertas.js'), React = require('react'), RDC = require('react-dom/client')
  const al = (id, simbolo, tipo, regla, c = {}) => ({ id, simbolo, tipo, regla, despues: 'una_vez', activa: true, armada: true, caduca: null, ...c })
  const toca = (id, s, nivel, sentido, c) => al(id, s, 'toca', { nivel, sentido }, c), cierra = (id, s, nivel, lado, c) => al(id, s, 'cierra', { nivel, lado }, c)

  // Lo que falta: (nivel − precio) ÷ precio.
  igual(P.textoFalta(toca('a', 'X', 101.2, 'sube'), 100), { texto: 'le falta un 1,2 %', cerca: true }, '101,20 con el precio a 100: le falta un 1,2 %, cerca')
  igual(P.textoFalta(toca('a', 'X', 96, 'baja'), 100), { texto: 'le falta un 4,0 %', cerca: false }, '96 al bajar: le falta un 4,0 %')
  igual(P.textoFalta(cierra('a', 'X', 50, 'encima'), 76), { texto: 'ya lo cumple, falta el cierre', cerca: true }, 'cierra por encima de 50 con el precio a 76: ya lo cumple, falta el cierre')
  igual(P.textoFalta(cierra('a', 'X', 50, 'debajo'), 76), { texto: 'le falta un 34,2 %', cerca: false }, 'cierra por debajo de 50 con el precio a 76: 26 ÷ 76 = 34,2 %')
  igual([P.textoFalta(toca('a', 'X', 100.05, 'sube'), 100).texto, P.textoFalta(toca('a', 'X', 99, 'sube'), 100).texto, P.textoFalta(toca('a', 'X', 99, 'baja'), null)], ['le falta menos de un 0,1 %', 'ya está ahí', null], 'casi, ya está y sin precio')

  // Orden: ALFA 1 %, BETA 5 %, DELTA 20 %, GAMA sin precio; las señales, aparte.
  const pr = { ALFA: 100, BETA: 100, DELTA: 100 }, lista = [toca('d', 'DELTA', 120, 'sube'), toca('g', 'GAMA', 10, 'sube'), toca('b', 'BETA', 95, 'baja'), toca('a', 'ALFA', 101, 'sube'), al('e', 'ALFA', 'estrategia', { estrategia: 1, nombre: 'Cruce' }, { despues: 'cada_vez' }), toca('z', 'ALFA', 100, 'sube', { activa: false })]
  const o = P.ordenaPorCercania(lista, s => pr[s] ?? null)
  igual([o.precio.map(a => a.id).join(''), o.senal.map(a => a.id).join('')], ['abdg', 'e'], 'de más cerca a más lejos, sin precio al final, la señal aparte y la apagada fuera')
  const l = P.lineasDeAlertas([toca('d', 'DELTA', 120, 'sube'), cierra('m', 'DELTA', 80, 'encima'), toca('c', 'DELTA', 110, 'sube')], 'delta', 100)
  igual(l.map(x => [x.id, x.lejos, x.arriba]), [['d', true, true], ['m', true, false], ['c', false, true]], 'a más de un 15 %: lejos, arriba o abajo según el precio (no según el sentido)')

  // Avisos: 3 valores de una señal el mismo día = 1; otro día, otro; los de un valor, sueltos.
  const sa = (id, simbolo, cuando, visto, detalle, alerta_id = 's') => ({ id, simbolo, cuando, visto, detalle, alerta_id })
  const sen = (f, s) => ({ tipo: 'senal', fecha: f, titulo: `${s}: «Cierre sobre EMA20»`, texto: 'Empieza hoy' })
  const saltos = [sa(1, 'AAA', '2026-12-21T21:15:01Z', true, sen('2026-12-21', 'AAA')), sa(2, 'BBB', '2026-12-21T21:15:02Z', false, sen('2026-12-21', 'BBB')), sa(3, 'CCC', '2026-12-21T21:15:03Z', false, sen('2026-12-21', 'CCC')),
    sa(4, 'AAA', '2026-12-18T21:15:00Z', true, sen('2026-12-18', 'AAA')), sa(5, 'ALFA', '2026-12-22T15:00:00Z', true, { tipo: 'toca', fecha: '2026-12-22', titulo: 'ALFA tocó 101,00', texto: 'Máximo 101,30' }, 'a')]
  const g = P.agrupaSaltos(saltos)
  igual(g.map(x => [x.titulo, x.texto, x.saltos.length, x.sinVer]), [['ALFA tocó 101,00', 'Máximo 101,30', 1, false], ['Cierre sobre EMA20', '3 valores', 3, true], ['AAA: «Cierre sobre EMA20»', 'Empezó ese día', 1, false]], 'los avisos agrupados, el más nuevo primero')

  // La vela de un salto: diarias, semanales (la del lunes) y de 1 h (hora de España: 17:45 UTC = 18:45 → vela de 18:30).
  igual(P.velaDeSalto(['2026-12-18', '2026-12-21', '2026-12-22'], saltos[1]), '2026-12-21', 'en diarias, la de su día')
  igual(P.velaDeSalto(['2026-12-07', '2026-12-14', '2026-12-21'], saltos[3]), '2026-12-14', 'en semanales, la de su semana')
  const es = (h, m) => Date.UTC(2026, 11, 22, h, m) / 1000
  igual(P.velaDeSalto([es(16, 30), es(17, 30), es(18, 30)], sa(6, 'X', '2026-12-22T17:45:20Z', false, { vela: { desde: '2026-12-22T16:30:00Z' } })), es(17, 30), 'en 1 h, la vela con la que saltó (17:30 a 18:30), no la de la hora del aviso')
  igual(P.velaDeSalto(['2026-12-22'], saltos[3]), null, 'antes de la primera vela: ninguna')

  // La pestaña, a clics.
  const llamadas = [], elegidas = []
  const estado = { alertas: lista, saltos: saltos.map(s => ({ ...s, visto: true })), precios: { ...pr, ALFA: 1 }, disponible: true, cambiar: async (id, c) => { llamadas.push([id, c]) }, borrar: async (id) => { llamadas.push(['borra', id]) }, vistos: async (q) => { llamadas.push(q.ids.join()) } }
  const crea = (mas = {}) => D.monta(React.createElement(PA.PanelAlertas, { simbolo: 'ALFA', ahora: 100, estado, onNueva() {}, onEditar() {}, onElegir: a => elegidas.push(a.id), onElegirSalto: s => elegidas.push('s' + s.id), ...mas }), RDC)
  let m = crea(); await D.espera(20)
  const ids = () => m.raiz.conAtributo('data-alerta').map(x => x.getAttribute('data-alerta')).join('')
  ok(ids() === 'abdge', `en pantalla, el mismo orden; en el valor abierto manda el precio del gráfico (${ids()})`)
  igual(m.raiz.conAtributo('data-falta').map(x => x.textContent), ['le falta un 1,0 %', 'le falta un 5,0 %', 'le falta un 20,0 %'], 'cuánto le falta a cada una, también en los otros valores')
  igual(m.raiz.conAtributo('data-estado').map(x => x.getAttribute('data-estado')), ['cerca', 'vigilando', 'vigilando', 'vigilando', 'vigilando'], 'el punto: ámbar la que está cerca, verdes las demás')
  D.propsDe(m.raiz.conAtributo('data-alerta', 'b')[0]).onClick({ target: { closest: () => null } }); ok(elegidas.join() === 'b', 'pulsar una alerta la enseña en su gráfico')
  D.pulsa(m.raiz.conAtributo('data-pausar-alerta', 'a')[0]); D.pulsa(m.raiz.conAtributo('data-borrar-alerta', 'd')[0]); await D.espera(10)
  igual(llamadas, [['a', { activa: false }], ['borra', 'd']], 'Pausar y Borrar')
  D.propsDe(m.raiz.conAtributo('data-busca-alerta')[0]).onChange({ target: { value: 'béta' } }); await D.espera(10); ok(ids() === 'b', 'buscar «béta» (sin mirar acentos): BETA')
  D.pulsa(m.raiz.conAtributo('data-limpia-busca')[0]); await D.espera(10); ok(ids() === 'abdge', 'la ✕ limpia')
  D.pulsa(m.raiz.conAtributo('data-pest-alertas', 'apagadas')[0]); await D.espera(10); ok(ids() === 'z', '«Apagadas»')
  m.quita(); llamadas.length = 0; elegidas.length = 0
  m = crea({ estado: { ...estado, saltos } }); await D.espera(20)
  ok(m.raiz.conAtributo('data-aviso').map(x => x.getAttribute('data-aviso')).join() === '3,5,4', 'con avisos sin ver se abre en «Saltaron», y esos van primero')
  D.pulsa(m.raiz.conAtributo('data-aviso', '3')[0]); await D.espera(10)
  igual(m.raiz.conAtributo('data-valor-aviso').map(x => x.getAttribute('data-valor-aviso')), ['CCC', 'BBB', 'AAA'], 'pulsar el de la señal despliega sus valores')
  D.pulsa(m.raiz.conAtributo('data-valor-aviso', 'BBB')[0]); await D.espera(10)
  igual([elegidas, llamadas], [['s2'], ['2']], 'pulsar BBB lo enseña en su gráfico y lo da por visto')
  m.quita()
  m = crea({ estado: { ...estado, saltos }, elegida: 'z' }); await D.espera(60); ok(ids() === 'z', 'una alerta elegida lleva a su pestaña (la apagada, a «Apagadas»)'); m.quita()

  ok(P.precioDeAlerta({ simbolo: 'BETA' }, 'alfa', 100, { BETA: 7 }) === 7 && P.precioDeAlerta({ simbolo: 'ALFA' }, 'alfa', 100, {}) === 100 && P.precioDeAlerta({ simbolo: 'GAMA' }, 'alfa', 100, {}) === null, '§422: al cambiar la alerta de otro valor, su precio y no el del gráfico')
  // §421: la cabecera va fuera de la lista que se desplaza, con ⚙ y «+ Nueva»; ⚙ abre el estilo de las líneas ahí mismo.
  m = crea({ estado, estiloLineas: PA.ESTILO_LINEAS_DEFECTO, onEstiloLineas: c => llamadas.push(c) }); await D.espera(20); llamadas.length = 0
  const cab = () => m.raiz.conAtributo('data-cabecera-alertas')[0], lis = m.raiz.conAtributo('data-lista-alertas')[0]
  ok(['data-pest-alertas', 'data-busca-alerta', 'data-nueva-alerta', 'data-ver-lineas'].every(a => cab().conAtributo(a).length && !lis.conAtributo(a).length) && lis.conAtributo('data-alerta').length === 5 && !cab().conAtributo('data-estilo-lineas').length, 'cabecera fija: pestañas, buscador, «+ Nueva» y ⚙ fuera de la lista')
  D.pulsa(cab().conAtributo('data-ver-lineas')[0]); await D.espera(10); ok(cab().conAtributo('data-estilo-lineas').length === 1, '⚙ abre el estilo de las líneas en la cabecera'); m.quita()

  // La tarjeta del gráfico y la ventana.
  const RDS = require('react-dom/server'), html = (c, p) => RDS.renderToString(React.createElement(c, p)).split('<!-- -->').join('')
  const t1 = html(PA.TarjetaAlerta, { alerta: lista[3], ahora: 100, onCerrar() {} }), t2 = html(PA.TarjetaAlerta, { salto: saltos[4], onCerrar() {} })
  ok(t1.includes('Toca 101,00') && t1.includes('le falta un 1,0 % · cada 5 min · aún no ha saltado') && t1.includes('data-estado="cerca"') && t2.includes('ALFA tocó 101,00') && t2.includes('Saltó el 22/12 16:00 · Máximo 101,30') && html(PA.TarjetaAlerta, { onCerrar() {} }) === '', 'la tarjeta: la alerta con lo que le falta, o el aviso con su hora')
  const v = (inicial) => html(PA.VentanaAlerta, { inicial, ahora: 100, onGuardar: async () => {}, onCerrar() {} })
  const v0 = v(P.alertaNueva('ALFA', null, 100)), v1 = v(toca('a', 'ALFA', 101, 'sube', { nota: 'Rompe el máximo' }))
  ok(v0.includes('▸ Más opciones') && !v0.includes('Nota (') && v0.includes('Falta el precio.') && v1.includes('▾ Más opciones') && v1.includes('Rompe el máximo'), 'la ventana: caducidad y nota plegadas (abiertas si ya tienen algo) y dice qué falta')
  console.log(fallos ? `alertas-panel: ${fallos} FALLOS` : 'alertas-panel: todo bien')
  process.exit(fallos ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
