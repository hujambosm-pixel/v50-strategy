// lib/alertas/pantalla.js — lo que la PANTALLA de alertas necesita y no depende de React (docs/builder.md §218): la frase «Así se lee»,
// lo que le falta al precio para llegar, el resumen corto de cada alerta y las líneas del gráfico. Puro.
import { fmt, filasDe, sentidoToca, diaNY, avisaDe, yaPasado } from './motor'
import { fraseFilasRegla } from '../builder/reglasPesos'
import { SETUPS } from '../screener/oportunidades'
import { velasAlerta } from './horas'
import { desfaseZona } from '../velasHoras'

// §418: las alertas con velas de 15 min, 1 h y 4 h: cuándo se miran y su «Así se lee».
const VELA_DE = { '15m': 'de 15 minutos', '1h': 'de 1 hora', '4h': 'de 4 horas' }
export const cuandoSeMira = (a) => { const iv = velasAlerta(a); return iv ? `al cerrar cada vela ${VELA_DE[iv]}` : CUANDO_SE_MIRA[a?.tipo] }
function fraseHoras(a, iv) {
  const r = a.regla || {}, s = a.simbolo || '…', vela = `vela ${VELA_DE[iv]}`, linea = r.dibujo != null
  const fin = ' Se mira cada vez que cierra una vela, con la bolsa abierta.', sigue = ' La línea cuenta alargada, más allá de la punta que dibujaste, y se mira dónde está en cada vela. Si la mueves, la alerta la sigue; si la borras, se apaga.'
  if (linea && !num(r.nivel)) return 'La línea no tiene precio ahora.'
  if (a.tipo === 'toca') return `Avisa cuando el precio de ${s} TOQUE tu línea: basta con que el ${r.sentido === 'baja' ? 'mínimo' : 'máximo'} de una ${vela} llegue a ella (ahora está en ${fmt(r.nivel)}).${sigue}`
  if (a.tipo === 'cierra') return num(r.nivel) ? `Avisa cuando una ${vela} de ${s} CIERRE por ${r.lado === 'debajo' ? 'debajo' : 'encima'} de ${linea ? `tu línea (ahora está en ${fmt(r.nivel)})` : fmt(r.nivel)}: si lo pasa a mitad de la vela y cierra al otro lado, no salta.${fin}${linea ? sigue : ''}${fraseEspera(r)}` : 'Pon el precio.'
  if (a.tipo === 'estrategia') return r.estrategia != null ? (avisaDe(r) === 'salida' ? `Avisa cuando «${r.nombre || '…'}» VENDA en ${s} con velas ${VELA_DE[iv]}.` : `Avisa cuando EMPIECE la señal de compra de «${r.nombre || '…'}» en ${s} con velas ${VELA_DE[iv]}${avisaDe(r) === 'las_dos' ? ', y también cuando VENDA' : ''}.`) + (avisaDe(r) !== 'entrada' ? ' ' + SALIDA_LARGA : '') + fin : 'Elige la estrategia.'
  const mezcla = (r.filas || []).some(f => f.velas !== iv)
  return `Avisa al cerrar la ${vela} en que se cumpla: ${fraseFilasRegla(filasDe(a))}.${mezcla ? ' De las velas más grandes vale la última ya cerrada (las diarias, las de ayer hasta que cierra el día).' : ''}${fin}`
}

// §422: lo que se añade a «Así se lee».
const fraseEspera = (r) => (r.espera ? ` Ahora mismo espera: el precio ya estaba por ${r.lado === 'debajo' ? 'debajo' : 'encima'} de la línea cuando la pusiste ahí, así que avisará cuando cierre al otro lado y la vuelva a romper.` : '')
const SALIDA_LARGA = 'La salida es la venta de la operación de la estrategia, la hayas comprado tú o no: si se decide al cierre (deja de cumplirse su condición…), avisa entonces, porque vendería a la apertura siguiente; si vende con una orden en el mínimo de la vela, avisa al ponerla y al vender; si salta un stop o un objetivo, al cierre de esa misma vela.'
// §364: el nombre de la lista o la vista de una alerta de grupo (grupos = { listas: [{ id, name }], vistas: [{ id, nombre }] }).
export const esDeGrupo = (a) => a?.ambito === 'lista' || a?.ambito === 'vista'
// §369: la alerta de una señal de la Watchlist («🔔 Avisarme»; ambito_id '*' = todas tus listas). Se cambia desde la señal.
export const esAlertaSenal = (a) => a?.tipo === 'condicion' && a?.ambito === 'lista' && a?.regla?.senal != null
export function nombreGrupo(a, grupos) {
  if (!esDeGrupo(a)) return a?.simbolo || ''
  const id = String(a.ambito_id ?? '')
  if (a.ambito === 'lista' && id === '*') return 'Todas tus listas'
  const n = a.ambito === 'lista' ? (grupos?.listas || []).find(l => String(l.id) === id)?.name : (grupos?.vistas || []).find(v => String(v.id) === id)?.nombre
  return n ? `${a.ambito === 'lista' ? 'Lista' : 'Vista'} «${n}»` : a.ambito === 'lista' ? 'Una lista que ya no existe' : 'Una vista que ya no existe'
}
const setupsTexto = (r) => (r?.setups || []).map(s => SETUPS[s] || s).join(', ')
const listasTexto = (r) => { const l = r?.listas || []; return l.includes('rompe') && l.includes('aPunto') ? 'los que rompen y los que se ponen a punto' : l.includes('rompe') ? 'los que rompen' : 'los que se ponen a punto' }

const num = (x) => typeof x === 'number' && Number.isFinite(x)
const pct = (x) => (Number.isInteger(x) ? String(x) : fmt(x))
export const fechaEs = (f) => (typeof f === 'string' && /^\d{4}-\d{2}-\d{2}/.test(f) ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '')

// El resumen corto (lista de alertas): «Toca 235,00» · «Cierra por debajo de 205,00» · «Se mueve un 3 % en el día» · «Condición: …».
export function resumenAlerta(a) {
  const r = a?.regla || {}
  const hv = velasAlerta(a), ahoraL = hv ? 'ahora' : 'hoy'   // §418
  if (a?.tipo === 'toca') return r.dibujo != null ? `Toca tu línea (${ahoraL} ${fmt(r.nivel)})` : `Toca ${fmt(r.nivel)}`   // §388
  if (a?.tipo === 'cierra') return `Cierra por ${r.lado === 'debajo' ? 'debajo' : 'encima'} de ${r.dibujo != null ? `tu línea (${ahoraL} ${fmt(r.nivel)})` : fmt(r.nivel)}`
  if (a?.tipo === 'movimiento') return `${r.sentido === 'sube' ? 'Sube' : r.sentido === 'baja' ? 'Cae' : 'Se mueve'} un ${pct(r.pct)} % en el día`
  if (esAlertaSenal(a)) return `Señal «${r.nombre || '…'}»`
  if (a?.tipo === 'condicion') return fraseFilasRegla(filasDe(a)).replace(/^./, c => c.toUpperCase())
  if (a?.tipo === 'patron') return `Patrones: ${setupsTexto(r)} · ${(r.listas || []).length === 2 ? 'rompe o a punto' : (r.listas || [])[0] === 'rompe' ? 'rompe' : 'a punto'}${r.entradaAuto ? ' · alerta en la entrada' : ''}`
  if (a?.tipo === 'estrategia') return `${{ las_dos: 'Compra y venta', entrada: 'Señal de compra', salida: 'Señal de venta' }[avisaDe(r)]} de «${r.nombre || '…'}»${r.velas === 'semanal' ? ' · semanales' : r.velas === 'diario' ? ' · diarias' : ''}`   // §387 · §399
  return 'Alerta'
}
export const TEXTO_DESPUES = Object.freeze({ una_vez: 'una vez', una_al_dia: 'una vez al día', cada_vez: 'cada vez' })
export const CUANDO_SE_MIRA = Object.freeze({ toca: 'cada 5 min', movimiento: 'cada 5 min', cierra: 'al cierre', condicion: 'al cierre', estrategia: 'al cierre', patron: 'tras el cierre' })

// «Así se lee»: la frase que dice exactamente cuándo saltará.
export function asiSeLee(a, grupos = null) {
  const r = a?.regla || {}, s = a?.simbolo || '…'
  let t
  if (esAlertaSenal(a)) {   // §369
    const g = nombreGrupo(a, grupos).replace(/^Lista /, 'la lista ').replace(/^Todas /, 'todas ').replace(/^Una /, 'una ')
    return `Cada día, tras el cierre de Nueva York, mira los valores de ${g} y avisa de los que EMPIEZAN ese día a cumplir la señal «${r.nombre || '…'}» (los de «hace 0 velas»), en un solo aviso. Mientras un valor la siga cumpliendo no se repite; si la pierde y la vuelve a cumplir, avisa otra vez. Se cambia o se quita en la señal (Watchlist).`
  }
  if (a?.tipo === 'patron') {   // §364
    if (!esDeGrupo(a)) {   // §391: un patrón en un solo valor
      const auto1 = r.entradaAuto ? ' Además, si se pone a punto, pone una alerta «Toca el precio» en su orden de entrada (al subir, una vez): te avisa en el momento en que rompe, y entonces no se repite el aviso de «ha roto». Si la orden se mueve, la alerta la sigue; si el patrón se deshace, se quita.' : ''
      return `Cada día, tras el cierre de Nueva York, mira ${s} y avisa si ${(r.listas || []).length === 2 ? 'se pone a punto o rompe' : (r.listas || [])[0] === 'rompe' ? 'rompe' : 'se pone a punto'} un patrón de estos: ${setupsTexto(r) || '…'} (con velas diarias, como «Oportunidades»). Cada patrón avisa una vez al ponerse a punto y otra al romper (no se repite cada día mientras sigue igual).${auto1}`
    }
    const g = esDeGrupo(a) && a.ambito_id != null ? nombreGrupo(a, grupos).replace(/^(Lista|Vista) /, (x, t) => `la ${t.toLowerCase()} `).replace(/^Una /, 'una ') : (a?.ambito === 'vista' ? 'la vista' : 'la lista')
    const auto = r.entradaAuto ? ' Además, en cada valor que se ponga a punto pone una alerta «Toca el precio» en su orden de entrada (al subir, una vez): te avisa en el momento en que rompe, y entonces no se repite el aviso de «ha roto». Si la orden se mueve, la alerta la sigue; si el patrón se deshace, se quita.' : ''
    const filtros = a?.ambito === 'vista' ? ' Con los filtros ⚙ que tenga esa vista en «Oportunidades».' : ''
    return `Cada día, tras el cierre de Nueva York, mira los valores de ${g}${a?.ambito === 'vista' ? ' (los que pasan sus filtros ese día)' : ''} y avisa de ${listasTexto(r)} con ${setupsTexto(r) || '…'}, en un solo aviso. Cada patrón avisa una vez al ponerse a punto y otra al romper (no se repite cada día mientras sigue igual).${filtros}${auto}`
  }
  const iv = velasAlerta(a)
  if (iv) t = fraseHoras(a, iv)   // §418
  else if (a?.tipo === 'toca' && r.dibujo != null) t = num(r.nivel)   // §388
    ? `Avisa cuando el precio de ${s} TOQUE tu línea: basta con que el ${r.sentido === 'baja' ? 'mínimo' : 'máximo'} del día llegue a ella, aunque luego se aleje (hoy la línea está en ${fmt(r.nivel)}, ${r.sentido === 'baja' ? 'por debajo' : 'por encima'} del precio). No espera a la punta que dibujaste: la línea cuenta alargada, y cada 5 minutos, mientras cotiza, mira dónde está ese día. Si mueves la línea, la alerta la sigue; si la borras, se apaga.`
    : 'La línea no tiene precio hoy.'
  else if (a?.tipo === 'cierra' && r.dibujo != null) t = num(r.nivel)   // §390
    ? `Avisa cuando ${s} CIERRE por ${r.lado === 'debajo' ? 'debajo' : 'encima'} de tu línea (la ruptura confirmada: si la cruza durante el día pero cierra al mismo lado, no salta). Hoy la línea está en ${fmt(r.nivel)}. La línea cuenta alargada, más allá de la punta que dibujaste, y se mira al cierre dónde está ese día. Si mueves la línea, la alerta la sigue sin cambiar de criterio; si la borras, se apaga.${fraseEspera(r)}`
    : 'La línea no tiene precio hoy.'
  else if (a?.tipo === 'toca') t = num(r.nivel) ? `Avisa cuando ${s} ${r.sentido === 'baja' ? 'baje' : 'suba'} hasta ${fmt(r.nivel)} (basta con que el ${r.sentido === 'baja' ? 'mínimo' : 'máximo'} del día llegue a ese precio, aunque sea un momento). Se mira cada 5 minutos mientras cotiza.` : 'Pon el precio.'
  else if (a?.tipo === 'cierra') t = num(r.nivel) ? `Avisa cuando ${s} cierre por ${r.lado === 'debajo' ? 'debajo' : 'encima'} de ${fmt(r.nivel)} (cuenta solo el cierre: si lo pasa durante el día y cierra al otro lado, no salta). Se mira al cierre.` : 'Pon el precio.'
  else if (a?.tipo === 'movimiento') t = num(r.pct) ? `Avisa cuando ${s} ${r.sentido === 'sube' ? 'suba' : r.sentido === 'baja' ? 'caiga' : 'suba o caiga'} un ${pct(r.pct)} % o más desde el cierre de ayer (ej.: ayer cerró en 100,00 → salta a ${r.sentido === 'sube' ? fmt(100 + r.pct) : fmt(100 - r.pct)}${r.sentido === 'ambos' ? ` o a ${fmt(100 + r.pct)}` : ''}). Se mira cada 5 minutos mientras cotiza.` : 'Pon el %.'
  else if (a?.tipo === 'condicion') t = `Avisa al cierre del día en que se cumpla: ${fraseFilasRegla(filasDe(a))}.`
  else if (a?.tipo === 'estrategia') t = r.estrategia != null   // §387
    ? (avisaDe(r) === 'salida' ? `Avisa al cierre del día en que «${r.nombre || '…'}» VENDA en ${s} ${r.velas === 'semanal' ? 'con velas semanales (al cierre de la semana)' : r.velas === 'diario' ? 'con velas diarias' : 'con las velas de la estrategia'}.` : `Avisa al cierre del día en que EMPIECE la señal de compra de «${r.nombre || '…'}» en ${s} ${r.velas === 'semanal' ? 'con velas semanales (al cierre de la semana: el viernes, o el lunes si el viernes fue festivo)' : r.velas === 'diario' ? 'con velas diarias' : 'con las velas de la estrategia (si son semanales, al cierre de la semana: el viernes, o el lunes si el viernes fue festivo)'}: con una orden que se decide al cierre (a la apertura de mañana, al cierre…), el día en que se cumple la regla de compra estando fuera; con una orden en un nivel (ruptura, swing…), el día en que la estrategia compra. Usa la estrategia tal como esté guardada cada día (si la cambias, la alerta la sigue).`) + (avisaDe(r) === 'las_dos' ? ' Y avisa también cuando VENDA.' : '') + (avisaDe(r) !== 'entrada' ? ' ' + SALIDA_LARGA : '')
    : 'Elige la estrategia.'
  else t = 'Elige qué la hace saltar.'
  const d = a?.despues === 'cada_vez' ? ' Después vuelve a avisar cada vez que vuelva a pasar (primero tiene que dejar de cumplirse).'
    : a?.despues === 'una_al_dia' ? ' Después puede volver a avisar al día siguiente, si se sigue cumpliendo.'
    : a?.tipo === 'estrategia' && avisaDe(r) === 'las_dos' ? ' Avisa una vez, de la primera que llegue (compra o venta), y se apaga.' : ' Avisa una vez y se apaga.'
  const c = a?.caduca ? ` Caduca después del ${fechaEs(a.caduca)}.` : ''
  return t + d + c
}

// Lo que le falta al precio de ahora para llegar al nivel, en %: (nivel − ahora) ÷ ahora. null si no hay nivel o precio.
export function distancia(a, ahora) {
  const n = a?.regla?.nivel
  return (a?.tipo === 'toca' || a?.tipo === 'cierra') && num(n) && num(ahora) && ahora > 0 ? (n - ahora) / ahora * 100 : null
}
// Siempre con dos decimales (0,004 % → «0,00 %», sin signo).
export const textoDistancia = (d) => { if (d == null) return ''; const t = Math.abs(d).toFixed(2); return `${t === '0.00' ? '' : d > 0 ? '+' : '−'}${t.replace('.', ',')} %` }

// Las líneas del gráfico (CandleChart, prop priceAlarms): las alertas ENCENDIDAS de precio («toca» y «cierra») de ese valor, con la forma de
// las alarmas de siempre ({ id, symbol, price_level, condition_detail }). Verde si avisa al subir, roja al bajar.
// §420: `lejos` = a más de un 15 % del precio de ahora: el gráfico no se encoge para enseñarla (sale su etiqueta en el borde).
export const LEJOS_PCT = 15
export const lineasDeAlertas = (alertas, simbolo, ahora = null) => (alertas || [])
  .filter(a => a.activa && (a.tipo === 'toca' || a.tipo === 'cierra') && a.regla?.dibujo == null && num(a.regla?.nivel)   // §388: la de un dibujo no pinta otra línea: la línea es el dibujo
     && String(a.simbolo).toUpperCase() === String(simbolo || '').toUpperCase())
  .map(a => ({ id: a.id, symbol: a.simbolo, price_level: a.regla.nivel, condition_detail: (a.tipo === 'toca' ? a.regla.sentido === 'sube' : a.regla.lado === 'encima') ? 'price_above' : 'price_below', nueva: true,
    lejos: Math.abs(distancia(a, ahora) ?? 0) > LEJOS_PCT, arriba: (distancia(a, ahora) ?? 0) > 0 }))

// Al arrastrar la línea: el nivel nuevo; en «toca», si cruza al otro lado del precio de ahora, la dirección cambia sola.
export function reglaArrastrada(a, nivel, ahora) {
  if (a.tipo === 'toca') return { ...a.regla, nivel, sentido: sentidoToca(nivel, ahora) || a.regla.sentido }
  // §422: el lado no cambia; si el precio ya está a ese lado del nivel nuevo, espera a que vuelva a cruzarlo.
  const { espera, ...r } = a.regla
  return { ...r, nivel, ...(yaPasado(r.lado, ahora, nivel) ? { espera: true } : {}) }
}

// Una alerta nueva para la ventana: «Toca el precio» en el precio pulsado (sin precio, el campo vacío: «+ Nueva»), «una vez».
export function alertaNueva(simbolo, precio, ahora) {
  const nivel = num(precio) ? Math.round(precio * 100) / 100 : null
  return { simbolo: String(simbolo || '').toUpperCase(), tipo: 'toca', regla: { nivel, sentido: sentidoToca(nivel, ahora) || 'sube' }, despues: 'una_vez', activa: true, caduca: null, nota: null }
}

// ── §420: la pestaña «Alertas» por cercanía (boceto bocetos/alertas-panel.html, opción A) ──
export const CERCA_PCT = 2   // a menos de un 2 %, en ámbar
// Lo que le falta a una alerta de precio, en palabras: { texto, cerca } o null (sin nivel o sin precio). «Cierra» que ahora mismo ya está
// al otro lado: solo le falta que cierre la vela.
export const enEspera = (a) => (a?.despues === 'cada_vez' && a?.armada === false) || (a?.tipo === 'cierra' && !!a?.regla?.espera)   // el punto amarillo
export function textoFalta(a, ahora) {
  const d = distancia(a, ahora)
  if (d == null) return null
  const alSubir = a.tipo === 'toca' ? a.regla.sentido !== 'baja' : a.regla.lado !== 'debajo'
  if ((alSubir ? d <= 0 : d >= 0) && a.tipo === 'cierra' && a.regla.espera) return { texto: 'espera a que vuelva a cruzarla', cerca: false }   // §422
  if (alSubir ? d <= 0 : d >= 0) return { texto: a.tipo === 'toca' ? 'ya está ahí' : 'ya lo cumple, falta el cierre', cerca: true }
  const x = Math.abs(d)
  return { texto: x < 0.1 ? 'le falta menos de un 0,1 %' : `le falta un ${x.toFixed(1).replace('.', ',')} %`, cerca: x < CERCA_PCT }
}
// §422: el precio de ahora del valor de UNA alerta: el del gráfico si es el suyo; si no, el de la última comprobación (o null).
export const precioDeAlerta = (a, simbolo, ultimo, precios) => (!a?.simbolo || String(a.simbolo).toUpperCase() === String(simbolo || '').toUpperCase() ? ultimo : precios?.[String(a.simbolo).toUpperCase()] ?? null)
// Las encendidas en dos grupos: las de precio, de más cerca a más lejos (sin precio conocido, al final), y las que esperan una señal.
// precioDe(símbolo) → el último precio conocido o null.
export function ordenaPorCercania(alertas, precioDe) {
  const encendidas = (alertas || []).filter(a => a.activa), nombre = (a) => String(a.simbolo || '~')
  const lejania = (a) => { const f = textoFalta(a, precioDe(a.simbolo)); return !f ? Infinity : /^ya /.test(f.texto) ? 0 : Math.abs(distancia(a, precioDe(a.simbolo))) }
  const dePrecio = (a) => !esDeGrupo(a) && (a.tipo === 'toca' || a.tipo === 'cierra')
  const compara = (x, y) => (x < y ? -1 : x > y ? 1 : 0)
  return { precio: encendidas.filter(dePrecio).sort((x, y) => compara(lejania(x), lejania(y)) || nombre(x).localeCompare(nombre(y))),
    senal: encendidas.filter(a => !dePrecio(a)).sort((x, y) => nombre(x).localeCompare(nombre(y))) }
}
// Los avisos: los de una misma señal o lista del mismo día, en uno solo → [{ clave, titulo, texto, cuando, saltos, sinVer }], el más nuevo
// primero. Un aviso con un solo valor se queda como está.
// El texto de un aviso leído otro día: «Empieza hoy (…)» de una señal → «Empezó ese día».
export const textoSalto = (s) => String(s?.detalle?.texto || '').replace(/^Empieza hoy( \([^)]*\))?/, 'Empezó ese día')
export function agrupaSaltos(saltos, alertas = [], grupos = null) {
  const por = new Map()
  for (const s of [...(saltos || [])].sort((x, y) => String(y.cuando).localeCompare(String(x.cuando)))) {
    const t = s.detalle?.tipo, deGrupo = t === 'senal' || t === 'patron'
    const k = deGrupo ? `${s.alerta_id}|${s.detalle?.fecha || String(s.cuando).slice(0, 10)}` : 's' + s.id
    if (!por.has(k)) por.set(k, []); por.get(k).push(s)
  }
  return [...por].map(([clave, xs]) => {
    const s = xs[0], n = xs.length, base = { clave, cuando: s.cuando, saltos: xs, sinVer: xs.some(x => !x.visto) }
    if (n === 1) return { ...base, titulo: s.detalle?.titulo || s.simbolo, texto: textoSalto(s) }
    const madre = (alertas || []).find(a => a.id === s.alerta_id)
    const nombre = s.detalle.tipo === 'senal' ? (/«(.+)»/.exec(s.detalle?.titulo || '')?.[1] || madre?.regla?.nombre || 'Señal') : madre ? `Patrones · ${nombreGrupo(madre, grupos)}` : 'Patrones'
    return { ...base, titulo: nombre, texto: `${n} valores` }
  })
}
// La vela del gráfico en la que cayó un salto: fechas = las del gráfico ('AAAA-MM-DD', o segundos con la hora de España en velas de
// horas). La última que empieza antes o ese mismo día. null si cae antes de la primera.
export function velaDeSalto(fechas, s) {
  if (!fechas?.length || !s) return null
  const conHora = typeof fechas[0] === 'number', t = Date.parse(s.detalle?.vela?.desde || s.cuando) / 1000
  const x = conHora ? t + desfaseZona(t) : (s.detalle?.fecha || diaNY(s.detalle?.vela?.desde || s.cuando))
  let r = null
  for (const f of fechas) { if (f <= x) r = f; else break }
  return r
}
