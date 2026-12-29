// lib/alertas/motor.js — el MOTOR de las alertas nuevas (docs/builder.md §216; boceto bocetos/alertas-desde-cero.html, aceptado por Sergi el
// 20/11). PURO: no lee la base ni Yahoo. Recibe la alerta (una fila de public.alertas, sql/alertas.sql) y lo que se sabe del día, y dice si
// se cumple y qué cambia en la alerta. Lo usará el comprobador de Windows (parte 3) y la pantalla (partes 4 y 5).
//
// LO QUE SE SABE DEL DÍA (ctx):
//   { fecha: 'AAAA-MM-DD' (la sesión, en la hora de su bolsa), zona (la hora de su bolsa, p. ej. 'Europe/Madrid'; por defecto Nueva York),
//     dia: { abre, maximo, minimo, ahora } (el máximo y el mínimo del día HASTA ESE MOMENTO; ahora = el último precio),
//     cerrada: true solo en la pasada de las 22:15 (la vela del día ya está cerrada: ahora = el cierre),
//     cierreAyer: el cierre de la sesión anterior,
//     velasDe: (símbolo) → velas diarias { date, open, high, low, close, volume } HASTA HOY INCLUIDO (solo «condicion») }
//
// CUÁNDO SALTA CADA TIPO (regla = el jsonb de la alerta):
//   toca        { nivel, sentido }   sube: el máximo del día llega al nivel (≥) · baja: el mínimo baja a él (≤). Se mira en cada pasada.
//                                    Si se crea el día de la sesión (o después: un sábado con la vela del viernes) solo cuenta el precio de
//                                    ahora (el máximo de antes de crearla no vale: si AAPL tocó 232 a las 16:00 y a las 17:00 creas «Toca 231»
//                                    con AAPL a 230, no salta por lo de las 16:00). Igual en «movimiento».
//   cierra      { nivel, lado }      encima: cierre > nivel · debajo: cierre < nivel. Solo con la vela cerrada (22:15).
//                                    §422: con espera: true (la línea se movió, o se puso, donde el precio ya estaba a ese lado) no salta
//                                    hasta que un cierre vuelva al otro lado (conEspera la quita entonces).
//   movimiento  { pct, sentido }     desde el cierre de ayer: sube: máximo ≥ ayer × (1 + pct) · baja: mínimo ≤ ayer × (1 − pct) · ambos. Cada pasada.
//   condicion   { filas }            filas del catálogo, como los filtros del plan (quien 'valor' = el símbolo de la alerta). Solo al cierre.
//   estrategia  { estrategia: id, nombre }  §387: la señal de compra de una estrategia de tarjetas (diarias) en el símbolo, con el MISMO
//                                    motor que «Señales de la Watchlist» y el screener (lib/screener/senales.js senalDe / senalConVelas). Solo al cierre.
//                                    Salta el día en que la señal EMPIEZA (hace 0 velas): al cierre si la orden se decide al cierre;
//                                    con una orden en un nivel (ruptura, swing…), el día en que la estrategia compró. La estrategia se
//                                    lee de la base en cada pasada (ctx.estrategias[id] = { name, definition, params }): si la cambias,
//                                    la alerta usa la de ahora.
//                                    §392: una estrategia SEMANAL se mira con sus velas semanales (hechas con las diarias, como en
//                                    el resto de la app) y solo el día en que cierra la semana: el viernes; si el viernes fue festivo,
//                                    el lunes siguiente (la semana cerró el jueves, pero hasta el lunes no se sabe). Los demás días, no.
//                                    §399: regla.velas ('diario' | 'semanal') = con qué velas se mira; sin ella, las de la estrategia
//                                    (sin velas por defecto, diarias). Mismo cálculo que la Watchlist y el screener (senalConVelas).
//                                    §422: regla.avisa = 'entrada' (o nada: como antes) | 'salida' | 'las_dos'. La SALIDA: si la venta se decide
//                                    al cierre (condición, tope de velas), esa misma noche (vendería a la apertura siguiente); si es dentro de
//                                    la vela (stop, objetivo), al cierre de ese día. Es la operación de la estrategia, la tengas tú o no.
//                                    §470: si vende con una orden en el mínimo de la vela de la señal, avisa al ponerla (o subirla) y al vender.
//                                    La entrada se rearma cuando deja de darse (armada); la salida, una vez por vela (regla.ultimaSalida).
//   Si un dato falta, «no se sabe» (null): la alerta no cambia.
//
// DESPUÉS DE SALTAR (alerta.despues):
//   una_vez     salta y se apaga (activa = false).
//   una_al_dia  salta como mucho una vez por sesión (mira el día de ultimo_salto, en la hora de Nueva York).
//   cada_vez    salta y se desarma (armada = false); se rearma en cuanto una pasada ve que ya no se cumple; y vuelve a saltar.
//   caduca      'AAAA-MM-DD' incluido: después de ese día se apaga sin saltar.
import { validaFilas, serieFilas } from '../planes/pesos'
import { validaPatron as validaPatronMotor } from './patrones'
import { senalConVelas } from '../screener/senales'
import { tickersDe } from '../fotoEstrategia'
import { lunesDeSemana } from '../velasSemanales'

export const TIPOS = Object.freeze(['toca', 'cierra', 'movimiento', 'condicion', 'estrategia', 'patron'])   // §364: «patron», solo de una lista o una vista (lib/alertas/patrones.js)
export const TIPOS_LISTOS = Object.freeze(['toca', 'cierra', 'movimiento', 'condicion', 'estrategia'])   // «patron» (de una lista, una vista o, §391, un valor) va aparte: tras el cierre
export const DESPUES = Object.freeze(['una_vez', 'una_al_dia', 'cada_vez'])
// En qué pasadas se mira: 'sesion' = en todas (cada 5 min, §418); 'cierre' = solo con la sesión cerrada. Las de velas de horas, en lib/alertas/horas.js.
export const CUANDO = Object.freeze({ toca: 'sesion', movimiento: 'sesion', cierra: 'cierre', condicion: 'cierre', estrategia: 'cierre' })

// §418: velas de horas en las alertas de un valor (lib/alertas/horas.js).
export const VELAS_HORAS = Object.freeze(['15m', '1h', '4h'])
// §422: de qué avisa la señal de una estrategia. Sin elegir (las de antes): solo de la entrada.
export const AVISA = Object.freeze(['las_dos', 'entrada', 'salida'])
export const avisaDe = (r) => (AVISA.includes(r?.avisa) ? r.avisa : 'entrada')
// Lo que da senalDe (con conSalida) en la vela que se mira → como seCumple. cierre = el de esa vela; clave = su fecha.
export function resultadoEstrategia(r, s, { entra, cierre, nombre, clave, semanal = false }) {
  const de = avisaDe(r), x = de !== 'entrada' ? s.salida : null, extra = semanal ? { semanal: true } : {}
  const e = entra && de !== 'salida' ? { precio: s.tipo === 'nivel' ? s.precio : cierre, tipoSenal: s.tipo } : null
  if (de === 'entrada') return e ? { cumple: true, ...e, nombre, ...extra } : { cumple: false }
  if (!e && !x) return { cumple: false, entrada: false }
  return { cumple: true, ...(e || { precio: x.precio ?? cierre }), nombre, ...extra, entrada: !!e, ...(x ? { salida: { ...x, precio: x.precio ?? cierre }, clave } : {}) }
}
export const esHoras = (v) => VELAS_HORAS.includes(v)
const num = (x) => typeof x === 'number' && Number.isFinite(x)
const positivo = (x) => num(x) && x > 0
const FECHA = /^\d{4}-\d{2}-\d{2}$/

// Las filas con «valor» cambiado por el símbolo de la alerta (así las entiende el motor de las filas del plan).
export const filasDe = (alerta) => (alerta?.regla?.filas || []).map(f => (f?.quien === 'valor' ? { ...f, quien: alerta.simbolo } : f))

export function validaAlerta(a) {
  const e = []
  if (!a || typeof a !== 'object') return ['La alerta no es válida.']
  const deGrupo = a.ambito === 'lista' || a.ambito === 'vista'   // §364: de una lista o una vista: sin símbolo
  if (deGrupo) { if (a.ambito_id == null || String(a.ambito_id) === '') e.push(a.ambito === 'lista' ? 'Elige la lista.' : 'Elige la vista.') }
  else if (typeof a.simbolo !== 'string' || !/^[A-Z0-9.^=-]{1,30}$/.test(a.simbolo)) e.push('El símbolo no es válido (AAPL, ^GSPC, GC=F, BTC-USD…).')
  if (!TIPOS.includes(a.tipo)) { e.push('El tipo de alerta no es válido.'); return e }
  if (!DESPUES.includes(a.despues ?? 'una_vez')) e.push('«Después de saltar»: una vez, una vez al día o cada vez.')
  if (a.caduca != null && !FECHA.test(a.caduca)) e.push('«Caduca»: una fecha.')
  const r = a.regla || {}
  if (a.tipo === 'toca') {
    if (!positivo(r.nivel)) e.push('El precio tiene que ser mayor que 0.')
    if (!['sube', 'baja'].includes(r.sentido)) e.push('Falta si avisa al subir o al bajar hasta el precio.')
    if (r.velas != null && !(r.dibujo != null && esHoras(r.velas))) e.push('Las velas de esta alerta no son válidas.')
  } else if (a.tipo === 'cierra') {
    if (!positivo(r.nivel)) e.push('El precio tiene que ser mayor que 0.')
    if (!['encima', 'debajo'].includes(r.lado)) e.push('Falta si es al cerrar por encima o por debajo.')
    if (r.velas != null && !esHoras(r.velas)) e.push('Las velas: 15 minutos, 1 hora, 4 horas o diarias.')
  } else if (a.tipo === 'movimiento') {
    if (!(positivo(r.pct) && r.pct < 100)) e.push('El % tiene que ser mayor que 0 y menor que 100.')
    if (!['sube', 'baja', 'ambos'].includes(r.sentido)) e.push('Falta si avisa al subir, al bajar o en los dos sentidos.')
  } else if (a.tipo === 'condicion' && deGrupo) {   // §369: la alerta de una SEÑAL de la Watchlist («🔔 Avisarme»): la regla es la señal
    if (r.senal == null || String(r.senal) === '') e.push('Falta la señal de la Watchlist.')
    if (a.ambito !== 'lista') e.push('La alerta de una señal va con tus listas.')
  } else if (a.tipo === 'condicion') {
    const fs = filasDe(a)
    e.push(...validaFilas(fs.map(f => (esHoras(f?.velas) ? { ...f, velas: 'diarias' } : f)), 'La alerta'))
    if (fs.some((f, k) => k > 0 && f?.union !== 'Y')) e.push('La alerta: todas sus condiciones van con «Y».')
  } else if (a.tipo === 'patron') {
    e.push(...validaPatronMotor(r))
  } else if (a.tipo === 'estrategia') {   // §387
    if (deGrupo) e.push('La señal de una estrategia, de momento, en un valor.')
    if (r.estrategia == null || String(r.estrategia) === '') e.push('Elige la estrategia.')
    if (r.velas != null && r.velas !== 'diario' && r.velas !== 'semanal' && !esHoras(r.velas)) e.push('Las velas: de 15 minutos, 1 hora o 4 horas, diarias o semanales.')
    if (r.avisa != null && !AVISA.includes(r.avisa)) e.push('Elige si avisa de la entrada, de la salida o de las dos.')
  } else e.push('El tipo de alerta no es válido.')
  return e
}

// «Toca el precio» no pregunta: si el nivel está por encima del precio de ahora, avisa al subir; si está por debajo, al bajar.
export const sentidoToca = (nivel, ahora) => (num(nivel) && num(ahora) ? (nivel >= ahora ? 'sube' : 'baja') : null)

// §422: ¿ese precio ya está al lado del nivel que hace saltar un «cierra»? Y la regla con su «espera» al día: sigue solo mientras el último
// cierre conocido (el de antes) siga a ese lado.
export const yaPasado = (lado, precio, nivel) => num(precio) && num(nivel) && (lado === 'debajo' ? precio < nivel : precio > nivel)
export function conEspera(regla, cierreAnterior, nivelAnterior = regla.nivel) {
  if (!regla.espera || yaPasado(regla.lado, cierreAnterior, nivelAnterior)) return regla
  const { espera, ...r } = regla
  return r
}

// ¿Se cumple hoy? → { cumple: true | false | null, precio?, motivo? }. precio = a qué precio saltó (el nivel, o la apertura si abrió más allá).
export function seCumple(alerta, ctx) {
  const a = alerta, r = a?.regla || {}, d = ctx?.dia || {}
  const no = (motivo) => ({ cumple: null, motivo })
  if (esHoras(r.velas) || (a?.tipo === 'condicion' && (r.filas || []).some(f => esHoras(f?.velas)))) return no('va con velas de horas')   // §418
  if (CUANDO[a?.tipo] === 'cierre' && !ctx?.cerrada) return no('se mira al cierre')
  const hoyCreada = !!a?.creada && (diaNY(a.creada, ctx?.zona) || '') >= ctx?.fecha
  if (a.tipo === 'toca') {
    const alto = hoyCreada ? d.ahora : d.maximo, bajo = hoyCreada ? d.ahora : d.minimo
    if (r.sentido === 'sube') {
      if (!num(alto)) return no('falta el precio')
      if (alto < r.nivel) return { cumple: false }
      return { cumple: true, precio: !hoyCreada && num(d.abre) && d.abre > r.nivel ? d.abre : hoyCreada ? d.ahora : r.nivel }
    }
    if (!num(bajo)) return no('falta el precio')
    if (bajo > r.nivel) return { cumple: false }
    return { cumple: true, precio: !hoyCreada && num(d.abre) && d.abre < r.nivel ? d.abre : hoyCreada ? d.ahora : r.nivel }
  }
  if (a.tipo === 'cierra') {
    if (!num(d.ahora)) return no('falta el cierre')
    const si = yaPasado(r.lado, d.ahora, r.nivel)
    if (si && r.espera) return { cumple: false, motivo: 'ya estaba a ese lado: espera a que vuelva a cruzarla' }
    return si ? { cumple: true, precio: d.ahora } : { cumple: false }
  }
  if (a.tipo === 'movimiento') {
    if (!positivo(ctx.cierreAyer)) return no('falta el cierre de ayer')
    const arriba = ctx.cierreAyer * (1 + r.pct / 100), abajo = ctx.cierreAyer * (1 - r.pct / 100)
    const alto = hoyCreada ? d.ahora : d.maximo, bajo = hoyCreada ? d.ahora : d.minimo, abre = hoyCreada ? null : d.abre
    const sube = r.sentido !== 'baja' && num(alto) && alto >= arriba
    const baja = r.sentido !== 'sube' && num(bajo) && bajo <= abajo
    if (!sube && !baja && !num(alto) && !num(bajo)) return no('falta el precio')
    // Si en el mismo día tocó los dos (con «ambos»), cuenta el que está más cerca del precio de ahora.
    const cual = sube && baja ? (num(d.ahora) && Math.abs(d.ahora - arriba) <= Math.abs(d.ahora - abajo) ? 'sube' : 'baja') : sube ? 'sube' : baja ? 'baja' : null
    if (!cual) return { cumple: false }
    const nivel = cual === 'sube' ? arriba : abajo
    const precio = hoyCreada ? d.ahora : num(abre) && (cual === 'sube' ? abre > nivel : abre < nivel) ? abre : nivel
    return { cumple: true, precio, sentido: cual }
  }
  if (a.tipo === 'condicion') {
    const fs = filasDe(a)
    if (typeof ctx.velasDe !== 'function') return no('faltan las velas')
    if (fs.some(f => { const v = ctx.velasDe(f.quien); return !v?.length || v[v.length - 1].date !== ctx.fecha })) return no('faltan las velas de hoy')
    const si = serieFilas(fs, ctx.velasDe, [ctx.fecha])[0] === true
    return si ? { cumple: true, precio: d.ahora ?? null } : { cumple: false }
  }
  if (a.tipo === 'estrategia') {   // §387
    const e = ctx?.estrategias?.[String(r.estrategia)]
    if (!e) return no('la estrategia ya no existe')
    if (typeof ctx.velasDe !== 'function') return no('faltan las velas')
    const velas = ctx.velasDe(a.simbolo)
    if (!velas?.length || velas[velas.length - 1].date !== ctx.fecha) return no('faltan las velas de hoy')
    const p = typeof e.params === 'string' ? JSON.parse(e.params || '{}') : (e.params || {})
    let refs = {}
    try { refs = Object.fromEntries(tickersDe(e.definition).map(t => [t, ctx.velasDe(t) || []])) } catch (_) {}
    const intervalo = r.velas || (p.intervalo === 'semanal' ? 'semanal' : 'diario')   // §399
    if (intervalo === 'semanal') {   // §392
      const w = cierreSemanal(velas, ctx.fecha)
      if (!w) return { cumple: false }   // hoy no cierra ninguna semana
      const s = senalConVelas({ def: e.definition, params: p, velas: velas.filter(v => v.date <= w.ultimo), referencias: refs, intervalo: 'semanal', ultimaCerrada: true, conSalida: avisaDe(r) !== 'entrada' })
      if (!s) return no('faltan las velas')
      if (s.error) return no(s.error)
      return resultadoEstrategia(r, s, { entra: s.hace === 0, cierre: w.cierre, nombre: e.name, clave: w.ultimo, semanal: true })
    }
    const s = senalConVelas({ def: e.definition, params: p, velas, referencias: refs, conSalida: avisaDe(r) !== 'entrada' })
    if (!s) return no('faltan las velas')
    if (s.error) return no(s.error)
    return resultadoEstrategia(r, s, { entra: s.hace === 0 && s.fecha === ctx.fecha, cierre: d.ahora ?? null, nombre: e.name, clave: ctx.fecha })
  }
  return no('todavía no')
}

// §392: ¿cierra hoy una semana? velas = diarias hasta hoy (la de hoy, cerrada). → { ultimo (última sesión de esa semana), cierre } o null.
//   Viernes → cierra la de hoy. Primera sesión de la semana con la sesión anterior que no fue viernes (viernes festivo) → cerró la
//   semana pasada (ultimo = esa sesión). Cualquier otro día → null.
export function cierreSemanal(velas, fecha) {
  const n = velas?.length || 0
  if (!n || velas[n - 1].date !== fecha) return null
  const dia = (f) => new Date(f + 'T00:00:00Z').getUTCDay()
  if (dia(fecha) === 5) return { ultimo: fecha, cierre: velas[n - 1].close }
  const ayer = velas[n - 2]
  if (ayer && lunesDeSemana(ayer.date) !== lunesDeSemana(fecha) && dia(ayer.date) !== 5) return { ultimo: ayer.date, cierre: ayer.close }
  return null
}

// El día de un instante en la hora de una bolsa ('AAAA-MM-DD'; por defecto Nueva York: una sesión de Wall Street es un solo día allí).
export function diaNY(ts, zona = 'America/New_York') {
  const t = new Date(ts)
  if (Number.isNaN(t.getTime())) return null
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: zona || 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(t)
  const v = (k) => p.find(x => x.type === k)?.value
  return `${v('year')}-${v('month')}-${v('day')}`
}

// Qué hacer con la alerta tras una pasada → { salta, cambios: { activa?, armada?, ultimo_salto? }, precio?, motivo? }.
// ahora = el instante de la pasada (texto ISO o Date), para ultimo_salto. Nada que cambiar → cambios = {}.
export function decide(alerta, resultado, ctx, ahora) {
  const a = alerta, cambios = {}
  if (!a?.activa) return { salta: false, cambios, motivo: 'apagada' }
  if (a.caduca && ctx?.fecha && ctx.fecha > a.caduca) return { salta: false, cambios: { activa: false }, motivo: 'caducada' }
  const c = resultado?.cumple
  if (c == null) return { salta: false, cambios, motivo: resultado?.motivo || 'no se sabe' }
  const despues = a.despues || 'una_vez'
  // §422: una estrategia que avisa de la salida: la entrada y la salida se cuentan por separado (vender el día después de comprar avisa).
  if (typeof resultado.entrada === 'boolean') {
    const armada = a.armada !== false, nuevaE = resultado.entrada && (despues !== 'cada_vez' || armada), nuevaS = !!resultado.salida && a.regla?.ultimaSalida !== resultado.clave
    if (despues === 'cada_vez' && armada === resultado.entrada) cambios.armada = !resultado.entrada
    if (!nuevaE && !nuevaS) return { salta: false, cambios, ...(c ? { motivo: 'ya avisó' } : {}) }
    if (despues === 'una_al_dia' && a.ultimo_salto && diaNY(a.ultimo_salto, ctx?.zona) === ctx.fecha) return { salta: false, cambios, motivo: 'ya saltó hoy' }
    const res = { ...resultado, entrada: nuevaE, salida: nuevaS ? resultado.salida : null, precio: nuevaE ? resultado.precio : resultado.salida.precio }
    return { salta: true, resultado: res, precio: res.precio, cambios: { ...cambios, ...(nuevaS ? { regla: { ...a.regla, ultimaSalida: resultado.clave } } : {}), ...(despues === 'una_vez' ? { activa: false } : {}), ultimo_salto: iso(ahora) } }
  }
  if (despues === 'cada_vez') {
    const armada = a.armada !== false
    if (!c) return { salta: false, cambios: armada ? {} : { armada: true } }
    if (!armada) return { salta: false, cambios, motivo: 'esperando a que deje de cumplirse' }
    return { salta: true, cambios: { armada: false, ultimo_salto: iso(ahora) }, precio: resultado.precio }
  }
  if (!c) return { salta: false, cambios }
  if (despues === 'una_al_dia' && a.ultimo_salto && diaNY(a.ultimo_salto, ctx?.zona) === ctx.fecha) return { salta: false, cambios, motivo: 'ya saltó hoy' }
  return { salta: true, cambios: { ...(despues === 'una_vez' ? { activa: false } : {}), ultimo_salto: iso(ahora) }, precio: resultado.precio }
}
const iso = (t) => new Date(t).toISOString()

// Las dos cosas a la vez (lo que hará el comprobador con cada alerta).
export const pasada = (alerta, ctx, ahora) => { const r = seCumple(alerta, ctx); return { resultado: r, ...decide(alerta, r, ctx, ahora) } }

// ── El texto del aviso (la notificación de Windows y, después, «Saltaron») ──
// Números a la española: 1.234,56 (dos decimales; cuatro si el precio es menor que 1).
export function fmt(n) {
  if (!num(n)) return '—'
  const dec = Math.abs(n) < 1 ? 4 : 2, [e, d] = Math.abs(n).toFixed(dec).split('.')
  return (n < 0 ? '−' : '') + e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d
}
// §422: el título y el texto de la señal de una estrategia. cola = « (semanal)», « (1 h)»…; al = «Al cierre de hoy», «Vela de 17:30 a 18:30»…;
// dentro = «Hoy», «Esta semana» o el tramo de la vela.
export function fraseEstrategia(simbolo, nombre, res, { cola = '', al, dentro, cierre = null, separa = ' ' }) {
  const conE = res.entrada !== false, x = res.salida, c = num(cierre ?? res.precio) ? `cierre ${fmt(cierre ?? res.precio)}` : ''
  const tE = res.tipoSenal === 'nivel' ? `${dentro}${separa}tocó el nivel de compra: ${fmt(res.precio)}` : [al, c].filter(Boolean).join(' · ')
  const tS = !x ? '' : x.tipo === 'nivel' ? `${dentro}${separa}vendió a ${fmt(x.precio)}` : x.tipo === 'orden' ? [al, `orden de venta en ${fmt(x.precio)}, el mínimo de la vela`].join(' · ') : [al, `cierre ${fmt(x.precio)}`, 'vendería a la apertura siguiente'].join(' · ')
  const que = conE && x ? 'señales de compra y de venta' : x ? 'señal de venta' : 'señal de compra'
  return { titulo: `${simbolo}: ${que} de «${nombre}»${cola}`, texto: conE && x ? `Compra: ${tE}. Venta: ${tS}` : x ? tS : tE }
}
// → { titulo, texto }. Ej.: «CRDO tocó 111,12» · «Mínimo del día 110,40 · ahora 112,05».
export function fraseSalto(alerta, resultado, ctx) {
  const a = alerta, r = a.regla || {}, d = ctx?.dia || {}, p = resultado?.precio
  const ahora = num(d.ahora) ? `ahora ${fmt(d.ahora)}` : ''
  const junta = (...xs) => xs.filter(Boolean).join(' · ')
  if (a.tipo === 'toca') return { titulo: r.dibujo != null ? `${a.simbolo} tocó tu línea (${fmt(r.nivel)})` : `${a.simbolo} tocó ${fmt(r.nivel)}`, texto: junta(r.sentido === 'sube' ? `Máximo del día ${fmt(d.maximo)}` : `Mínimo del día ${fmt(d.minimo)}`, ahora) }
  if (a.tipo === 'cierra') return { titulo: `${a.simbolo} cerró por ${r.lado === 'encima' ? 'encima' : 'debajo'} de ${r.dibujo != null ? `tu línea (${fmt(r.nivel)})` : fmt(r.nivel)}`, texto: `Cierre ${fmt(p)}` }
  if (a.tipo === 'movimiento') {
    const sube = resultado?.sentido === 'sube'
    return { titulo: `${a.simbolo} ${sube ? 'sube' : 'cae'} un ${Number.isInteger(r.pct) ? r.pct : fmt(r.pct)} % en el día`, texto: junta(`Cierre de ayer ${fmt(ctx?.cierreAyer)}`, sube ? `máximo ${fmt(d.maximo)}` : `mínimo ${fmt(d.minimo)}`, ahora) }
  }
  if (a.tipo === 'condicion') return { titulo: `${a.simbolo}: se cumple tu condición`, texto: junta('Al cierre', num(p) ? `cierre ${fmt(p)}` : '') }
  if (a.tipo === 'estrategia') {   // §387
    const n = resultado?.nombre || r.nombre || 'tu estrategia'
    const sem = resultado?.semanal
    return fraseEstrategia(a.simbolo, n, resultado || {}, { cola: sem ? ' (semanal)' : '', al: sem ? 'Al cierre de la semana' : 'Al cierre de hoy', dentro: sem ? 'Esta semana' : 'Hoy' })
  }
  return { titulo: `${a.simbolo}: alerta`, texto: '' }
}
