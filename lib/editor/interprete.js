// lib/editor/interprete.js — el INTÉRPRETE de las definiciones del editor (docs/editor-visual.md, E2–E3; motor 1). Puro.
//
// interpreta(definicion, bars, params, ctx) devuelve EXACTAMENTE lo que devuelve run() de un code_js:
//   { trades, indicators, openPosition, grafico }
// con trades { entryDate, exitDate, entryPrice, exitPrice, exitReason, stopPx, stopHistory }, para que el motor, el
// multibacktest, el azar, el guardián y los lotes funcionen sin cambios. bars: las velas CERRADAS (con calentamiento) que
// el motor da a run(); params: los valores guardados; ctx.referencias: { ticker: velas } para el filtro de mercado.
//
// LA REGLA DE LA VELA CERRADA, por construcción. Para cada vela i (t = i − 1 es la última cerrada):
//   FUERA, sin orden: si la señal se cumple al cierre de t (y el filtro de mercado), se arma la orden con los datos de t.
//     · apertura: se compra a la apertura de i.      · cierre: se compra al cierre de t (la decisión es con ese cierre).
//     · stop / límite: nivel = el máximo (o el campo pedido) de las N velas hasta t; rige en i.
//   FUERA, con orden viva: si la cancelación se cumple al cierre de t, se cancela y no se hace nada más en la vela. Si no,
//     el nivel se ajusta con t (soloBaja / soloSube) y, si la vela i lo alcanza, se llena (abre más allá: a la apertura).
//     Con la venta ya cumplida al cierre de t (su condición, o el stop por encima de ese cierre) no se compra (§469).
//   DENTRO: los stops, en su orden (un trailing primero sube con t y luego se comprueba en i; uno fijo se comprueba y, si
//     otro lo supera, se retira); después las salidas (por condición, a la apertura de i; objetivo en R; tope de velas, a la
//     apertura de la vela N + 1). Una salida termina la vela: no se vuelve a entrar en la misma vela.
//     §470: con def.ordenVenta, la condición de venta no vende a la apertura: pone una orden en el mínimo de su vela, que rige desde la
//     siguiente (se vende si el precio baja hasta ahí; si abre por debajo, a la apertura). Nunca baja. Con un stop, vende el más alto.
// «Sin dato» no dispara nada (decisión 1): una condición vale si es true, nunca si es null.
import { CONDICIONES_EDITOR, valoresDe, resuelve, activa } from './definicion'
import { Y, O, NO, cruza, histeresis, seguidas } from '../condiciones/nucleo'
import { media, atr, maximoPrevio, minimoPrevio, swings, swingPrevio, ordenSwing, lineasSwing, supertrend, supertrendPrevio, lineaBajista, minimoBajoMedia } from '../condiciones/indicadores'
import { enReferencia } from '../condiciones/catalogo'
import { semanalesDesdeDiarias, precioAlSubir, precioAlBajar, velaDesdeElSalto } from '../velasSemanales'
import { proyectarSemanal } from '../filtros'
import { filaPatron, quitaPatron, nivelesPatron } from '../condiciones/patronOrden'

// La serie de tres valores de una condición (el catálogo ya guarda en caché cada indicador por serie).
export function serieCond(c, bars, v, ctx = {}) {
  if (!c) return bars.map(() => null)
  if (c.c === 'cierto') return bars.map(() => true)   // §402: la fila del patrón, con la orden en su entrada (lib/condiciones/patronOrden.js)
  if (c.c === 'Y') return Y(...c.de.map(x => serieCond(x, bars, v, ctx)))
  if (c.c === 'O') return O(...c.de.map(x => serieCond(x, bars, v, ctx)))
  if (c.c === 'NO') return NO(serieCond(c.de, bars, v, ctx))
  if (c.c === 'cruza') return cruza(serieCond(c.de, bars, v, ctx))
  if (c.c === 'seguidas') return seguidas(serieCond(c.de, bars, v, ctx), resuelve(c.n, v))   // §373
  if (c.c === 'histeresis') return histeresis(serieCond(c.entra, bars, v, ctx), serieCond(c.sale, bars, v, ctx))
  return CONDICIONES_EDITOR[c.c].serie(bars, resuelve(c.p || {}, v), ctx)
}
// Las medias que aparecen en la definición (para las series del gráfico).
export function mediasDe(x, out = new Map()) {   // §234: también la usa el Replay (indicadores de la señal)
  if (Array.isArray(x)) x.forEach(y => mediasDe(y, out))
  else if (x && typeof x === 'object') {
    if (x.c === 'precioVsMedia' && x.p) out.set(`${x.p.tipo}|${x.p.periodo}`, { tipo: x.p.tipo, periodo: x.p.periodo })
    if (x.c === 'mediaVsMedia' && x.p) { out.set(`${x.p.tipoRapida}|${x.p.periodoRapida}`, { tipo: x.p.tipoRapida, periodo: x.p.periodoRapida }); out.set(`${x.p.tipoLenta}|${x.p.periodoLenta}`, { tipo: x.p.tipoLenta, periodo: x.p.periodoLenta }) }
    if (x.media) out.set(`${x.media.tipo}|${x.media.periodo}`, { tipo: x.media.tipo, periodo: x.media.periodo })
    for (const [k, y] of Object.entries(x)) if (k !== 'p' && k !== 'media') mediasDe(y, out)
  }
  return out
}

// V9.1059: los swings que usa una definición, sin repetir: [{ lado: 'max' | 'min', L, R }] (las condiciones del valor —no las del
// filtro de mercado, que son de otro ticker—, la orden en el último máximo de swing y el stop bajo el último mínimo de swing).
const LADO_SWING = { minimosCrecientes: 'min', maximosCrecientes: 'max', cierreSobreSwing: 'max', cierreBajoSwing: 'min', estructuraAlcista: 'min' }
// V9.1062: el stop activo en cada vela con una operación abierta, como lo dibuja el gráfico: de la compra a la venta, el último nivel
// de su historial con fecha hasta esa vela (antes del primero, el primero); la abierta, su nivel actual. null sin operación.
export function stopPorVela(bars, trades, openPosition) {
  const out = bars.map(() => null)
  const pinta = (desde, hasta, hist, fijo) => {
    const h = (hist || []).filter(x => x.stopPx != null).sort((a, b) => a.date.localeCompare(b.date))
    bars.forEach((b, k) => { if (b.date < desde || b.date > hasta) return; let x = h.length ? h[0].stopPx : fijo; for (const y of h) if (y.date <= b.date) x = y.stopPx; out[k] = x ?? null })
  }
  for (const t of trades) pinta(t.entryDate, t.exitDate, t.stopHistory, t.stopPx)
  if (openPosition) pinta(openPosition.entryDate, bars[bars.length - 1]?.date, null, openPosition.stopPx)
  return out
}
export function swingsDe(def, v) {
  const out = new Map(), pon = (lado, L, R) => { if (Number.isInteger(L) && Number.isInteger(R)) out.set(`${lado}|${L}|${R}`, { lado, L, R }) }
  const hojas = (x) => { if (Array.isArray(x)) x.forEach(hojas); else if (x && typeof x === 'object') { if (LADO_SWING[x.c] && x.p) { const p = resuelve(x.p, v); pon(LADO_SWING[x.c], p.izquierda, p.derecha) } for (const [k, y] of Object.entries(x)) if (k !== 'p') hojas(y) } }
  hojas({ senal: def.entrada?.senal, cancelar: def.entrada?.cancelar, salidas: def.salidas, ordenVenta: def.ordenVenta, stops: def.stops })
  const o = resuelve(def.entrada?.orden || {}, v)
  if (o.tipo === 'swing') pon('max', o.nivel?.izquierda, o.nivel?.derecha)
  for (const s of resuelve((def.stops || []).filter(s => activa(s.activa, v)), v)) if (s.tipo === 'swingMinimo') pon('min', s.izquierda, s.derecha)
  return [...out.values()]
}
// V9.1064: los SuperTrend que usa una definición, sin repetir: [{ N, M }] (sus condiciones y el stop en su línea).
const CONDS_SUPERTREND = ['supertrendAlcista', 'supertrendCambiaAlcista', 'supertrendCambiaBajista']
export function supertrendsDe(def, v) {
  const out = new Map(), pon = (N, M) => { if (Number.isInteger(N) && typeof M === 'number' && Number.isFinite(M)) out.set(`${N}|${M}`, { N, M }) }
  const hojas = (x) => { if (Array.isArray(x)) x.forEach(hojas); else if (x && typeof x === 'object') { if (CONDS_SUPERTREND.includes(x.c) && x.p) { const p = resuelve(x.p, v); pon(p.periodo, p.k) } for (const [k, y] of Object.entries(x)) if (k !== 'p') hojas(y) } }
  hojas({ senal: def.entrada?.senal, cancelar: def.entrada?.cancelar, salidas: def.salidas, ordenVenta: def.ordenVenta, stops: def.stops })
  for (const s of resuelve((def.stops || []).filter(s => activa(s.activa, v)), v)) if (s.tipo === 'supertrend') pon(s.periodo, s.k)
  const o = resuelve(def.entrada?.orden || {}, v)
  if (o.tipo === 'supertrend') pon(o.nivel?.periodo, o.nivel?.k)   // V9.1067: y la orden en su línea
  return [...out.values()]
}

export function interpreta(def, bars, params = {}, ctx = {}) {
  const v = valoresDe(def, params), n = bars.length
  const en = def.entrada, o = resuelve(en.orden, v)
  // Copias al azar (lib/buscadorServidor.js): ctx.entradasForzadas (algo con .has(i), p. ej. un Set de índices de vela) sustituye
  // a TODA la entrada: sin posición, se compra a la apertura de cada vela i que esté en el conjunto, sin mirar la señal, la orden, la
  // cancelación ni el filtro de mercado; los stops y las salidas, los de la definición. Sin la opción, todo es como siempre.
  const forzadas = ctx.entradasForzadas || null
  // V9.1055: con la orden en el nivel de ruptura la señal es opcional (sin ella, la orden está siempre puesta).
  // V9.1059: lo mismo con la orden en el último máximo de swing.
  // V9.1076: y con la orden en la línea de tendencia bajista.
  // §402: la orden «En la entrada del patrón» y el stop «En el stop del patrón» usan la PRIMERA fila de patrón de la señal (lib/condiciones/
  // patronOrden.js). Con la orden, esa fila decide el día de la compra (el de «Han roto hoy») y no entra en la señal: las demás filas
  // (los filtros) se miran al cierre de la víspera, como con las otras órdenes en un nivel. Sin las dos piezas, todo es como antes.
  const usaPatron = o.tipo === 'patron' || (def.stops || []).some(s => s?.tipo === 'patron' && activa(s.activa, v))
  const filaPat = usaPatron ? filaPatron(en.senal) : null
  const pat = filaPat ? nivelesPatron(bars, filaPat.c, resuelve(filaPat.p, v)) : null
  const senalSinPatron = o.tipo === 'patron' && filaPat && !forzadas ? quitaPatron(en.senal, filaPat.c) : en.senal
  const sSenal = forzadas ? null : (o.tipo === 'ruptura' || o.tipo === 'swing' || o.tipo === 'supertrend' || o.tipo === 'lineaBajista') && !en.senal ? bars.map(() => true) : serieCond(senalSinPatron, bars, v, ctx), sCancel = en.cancelar && !forzadas ? serieCond(en.cancelar, bars, v, ctx) : null
  const masAlto = def.stopsModo === 'masAlto'
  // Filtro de mercado (decisión 8): la condición en el ticker de referencia, en sus sesiones, llevada a las fechas del valor.
  const fm = forzadas ? null : def.filtroMercado
  const sFm = fm ? enReferencia({ id: `fm|${JSON.stringify(fm.si)}`, serie: (vs) => serieCond(fm.si, vs, v) }, bars, ctx.referencias?.[fm.ticker] || [], {}) : null
  // §149: filas de filtro EXTRA (def.filtrosExtra: [{ quien: 'valor' | ticker, si, velas?: 'semanal' }]; las pone el plan). Todas tienen
  // que cumplirse al cierre de t, junto a la señal, igual que el filtro de mercado: forman parte de la señal (una señal «de un momento»
  // bloqueada se pierde; una «de estado» compra cuando el filtro deja de bloquear). Cada fila se mira en las velas de su símbolo (o en
  // las del valor); con velas: 'semanal' sobre una estrategia de velas diarias, en las SEMANAS hechas con esas diarias y con el valor
  // de la última semana ya cerrada (proyectarSemanal: el dato de una semana vale desde el lunes siguiente). Sin velas del símbolo,
  // «sin dato»: no se entra. Sin el campo, todo es exactamente como antes (sMercado es la misma serie).
  const sExtras = forzadas ? [] : (def.filtrosExtra || []).map(f => {
    const deValor = f.quien === 'valor', base = deValor ? bars : (ctx.referencias?.[f.quien] || [])
    if (f.velas === 'semanal') {
      if (!base.length) return bars.map(() => null)
      const sem = semanalesDesdeDiarias(base)
      return proyectarSemanal(serieCond(f.si, sem, v, {}), sem.map(b => b.date), bars.map(b => b.date))
    }
    return deValor ? serieCond(f.si, bars, v, ctx) : enReferencia({ id: `fx|${JSON.stringify(f.si)}`, serie: (vs) => serieCond(f.si, vs, v) }, bars, base, {})
  })
  const sMercado0 = !sExtras.length ? sFm : bars.map((_, t) => (!sFm || sFm[t] === true) && sExtras.every(s => s[t] === true))
  // §274: ctx.puedeEntrar(fecha) (lo pone el Backtesting con una vista del screener como valores del plan): el valor solo puede ENTRAR
  // si ese día está en la lista. Forma parte de la señal, como los filtros: se mira en la fecha de la vela en que se haría la compra
  // (la vela t con la orden «al cierre»; si no, la siguiente). Sin la opción, sMercado es la misma serie de siempre.
  // §433: ctx.desde (el primer día del periodo): la estrategia EMPIEZA SIN NADA. Ve las velas de antes (medias, órdenes y filtros llegan bien
  // calculados), pero no puede comprar en ellas: la primera compra es la primera que se podría hacer desde ese día.
  const peCtx = typeof ctx.puedeEntrar === 'function' ? ctx.puedeEntrar : null
  const pe = forzadas ? null : ctx.desde ? (d) => d >= ctx.desde && (!peCtx || peCtx(d) === true) : peCtx
  const sMercado1 = !pe ? sMercado0 : bars.map((_, t) => (!sMercado0 || sMercado0[t] === true) && pe(o.tipo === 'cierre' || (o.tipo === 'patron' && pat?.alCierre) ? bars[t].date : (bars[t + 1]?.date ?? bars[t].date)) === true)
  const revisaEntrada = en.revisaSalidasEnLaVelaDeEntrada !== false
  const stops = (def.stops || []).filter(s => activa(s.activa, v)).map(s => ({ ...resuelve(s, v), _si: s.tipo === 'trailing' ? serieCond(s.si, bars, v, ctx) : null }))
  const salidas = (def.salidas || []).filter(s => activa(s.activa, v)).map(s => ({ ...resuelve(s, v), _si: s.tipo === 'condicion' ? serieCond(s.si, bars, v, ctx) : null }))
  const valor = (campo, t) => bars[t]?.[campo]
  const extremo = (campo, desde, hasta, max) => { let m = null; for (let j = Math.max(0, desde); j <= hasta; j++) { const x = valor(campo, j); if (x == null) return null; if (m === null || (max ? x > m : x < m)) m = x } return m }
  // El nivel de la orden con los datos de la vela t.
  // high: el máximo de las N velas hasta t; low: el mínimo; close: el cierre de t.
  const nivelOrden = (t) => o.nivel.campo === 'high' ? extremo('high', t - o.nivel.velas + 1, t, true)
    : o.nivel.campo === 'low' ? extremo('low', t - o.nivel.velas + 1, t, false) : valor('close', t)
  // Los stops que se fijan con la vela de la señal (o con la que mueve la orden).
  const fijaConVela = (s, t) => {
    if (s.tipo === 'nivel') { const xs = s.de.map(x => x.campo ? valor(x.campo, t) : media(bars, x.media.tipo, x.media.periodo)[t]); return xs.some(x => x == null) ? null : Math.min(...xs) }
    if (s.tipo === 'minimoVelas') return extremo('low', t - s.n + 1, t, false)
    return undefined
  }
  // V9.1055: el stop activo con «manda el más alto»: el mayor nivel (el primero, si empatan), o null.
  const maxNiveles = (niveles) => { let m = null; for (const s of stops) { const x = niveles[s.id]; if (x != null && (m === null || x > m.nivel)) m = { nivel: x, s } } return m }
  // V9.1055: el nivel de ruptura de la vela i (el máximo de las N anteriores, sin ella).
  const nivelRuptura = o.tipo === 'ruptura' ? maximoPrevio(bars, o.nivel.velas) : null
  // V9.1059: el nivel de la orden en el último máximo de swing en la vela i (null si no hay o si ese swing ya se superó).
  const nivelSwing = o.tipo === 'swing' ? ordenSwing(bars, o.nivel.izquierda, o.nivel.derecha) : null
  // V9.1067: el nivel de la orden en la línea del SuperTrend en la vela i: su línea al cierre de la anterior si entonces era bajista.
  const nivelST = o.tipo === 'supertrend' ? (() => { const s = supertrend(bars, o.nivel.periodo, o.nivel.k); return bars.map((_, i) => i >= 1 && s.tendencia[i - 1] === -1 ? s.linea[i - 1] : null) })() : null
  // V9.1076: el nivel de la orden en la línea de tendencia bajista en la vela i (null si no hay línea o si ya se superó).
  const nivelLinea = o.tipo === 'lineaBajista' ? lineaBajista(bars, o.nivel.izquierda, o.nivel.derecha, o.nivel.velas, o.nivel.siSube === 'invalidar').orden : null
  // V9.1059: los stops que suben: el mínimo de las n velas anteriores, o el último mínimo de swing confirmado hasta la anterior.
  // V9.1064: y la línea del SuperTrend al cierre de la anterior.
  const serieSube = (s) => s.tipo === 'minimoMovil' ? minimoPrevio(bars, s.n) : s.tipo === 'swingMinimo' ? swingPrevio(bars, 'min', s.izquierda, s.derecha) : s.tipo === 'supertrend' ? supertrendPrevio(bars, s.periodo, s.k)
    : s.tipo === 'emaMinimo' ? minimoBajoMedia(bars, 'EMA', s.periodo) : null   // V9.1076
  // §469: no se compra con la venta YA cumplida. Si al cierre de t se cumple una condición de venta, o el stop que tendría la compra ya se
  // conoce y está por encima de ese cierre, comprar a la apertura siguiente (o a ese cierre) sería vender en el acto. Forma parte de la señal,
  // como los filtros. No se mira con las órdenes en un nivel (compran más tarde, a otro precio: §376) ni en la entrada forzada del azar. Un
  // hueco que abre bajo el stop no se sabe la víspera: esa compra y su venta siguen.
  const compraConElCierre = !forzadas && (o.tipo === 'apertura' || o.tipo === 'cierre' || (o.tipo === 'patron' && !!pat?.alCierre))
  const ventas = salidas.filter(s => s.tipo === 'condicion')
  // §470: «Cómo vendo» con una orden en el mínimo de la vela de la señal. Sin def.ordenVenta, ov es null y todo es como siempre.
  const ov = def.ordenVenta && ventas.length ? def.ordenVenta : null
  const sCancelVenta = ov?.cancelar ? serieCond(ov.cancelar, bars, v, ctx) : null
  const stopsPrevios = !compraConElCierre ? [] : stops.map(s => s.tipo === 'nivel' || s.tipo === 'minimoVelas' ? (t) => fijaConVela(s, t) : s.tipo === 'patron' ? (t) => pat?.marca[t]
    : ['minimoMovil', 'swingMinimo', 'supertrend'].includes(s.tipo) ? ((serie) => (t) => serie[t + 1])(serieSube(s)) : null).filter(Boolean)
  const ventaCumplida = (t) => ventas.some(s => s._si[t] === true) || stopsPrevios.some(f => { const x = f(t); return x != null && x > bars[t].close })
  const sMercadoSinPanel = !compraConElCierre || (!ventas.length && !stopsPrevios.length) ? sMercado1 : bars.map((_, t) => (!sMercado1 || sMercado1[t] === true) && !ventaCumplida(t))
  // §474: ctx.filtro { deja(fecha), motivo(fecha) } (los filtros del Backtesting y del botón ⚙ del gráfico, lib/filtros.js): parte de la señal,
  // como las filas del plan (filtrosExtra). Una señal «de un momento» bloqueada se pierde; una «de estado» compra cuando el filtro deja.
  const sPanel = ctx.filtro && !forzadas ? bars.map(b => ctx.filtro.deja(b.date) === true) : null
  const sMercado = !sPanel ? sMercadoSinPanel : bars.map((_, t) => sPanel[t] && (!sMercadoSinPanel || sMercadoSinPanel[t] === true))
  let ultBloqueada = -2
  const trades = [], eventos = [], ordenes = []
  let orden = null, pos = null
  const nuevaOrden = (t) => {
    const nivel = o.tipo === 'stop' || o.tipo === 'limite' ? nivelOrden(t) : null
    const fijos = {}; for (const s of stops) { const x = fijaConVela(s, t); if (x !== undefined) fijos[s.id] = x }
    eventos.push({ date: bars[t].date, tipo: 'senal', panel: 'precio', precio: nivel ?? bars[t].close, texto: 'Señal: orden' })
    return { senal: t, nivel, fijos, patronStop: pat?.marca[t] ?? null, g: nivel != null ? { id: 'o' + bars[t].date, lado: 'compra', clase: o.tipo === 'limite' ? 'limite' : 'stop', niveles: [], fin: 'abierta' } : null }
  }
  const nuevaOrdenRuptura = (t, lvl, texto = 'Ruptura: compra') => {
    const fijos = {}; for (const s of stops) { const x = fijaConVela(s, t); if (x !== undefined) fijos[s.id] = x }
    eventos.push({ date: bars[t + 1].date, tipo: 'senal', panel: 'precio', precio: lvl, texto })
    return { senal: t, nivel: lvl, fijos, patronStop: pat?.marca[t] ?? null, g: null }
  }
  const entra = (precio, fecha, e, ord) => {
    const niveles = {}
    for (const s of stops) {
      if (s.tipo === 'nivel' || s.tipo === 'minimoVelas') niveles[s.id] = ord.fijos[s.id] ?? null
      else if (s.tipo === 'porcentaje') niveles[s.id] = precio * (1 - s.pct / 100)
      else if (s.tipo === 'atr') { const a = atr(bars, s.periodo)[ord.senal]; niveles[s.id] = a == null ? null : precio - s.k * a }
      // V9.1055: con el ATR de la vela anterior a la de la compra (sin mirar el futuro), una sola vez.
      else if (s.tipo === 'atrCompra') { const a = e >= 1 ? atr(bars, s.periodo)[e - 1] : null; niveles[s.id] = a == null ? null : precio - s.k * a }
      // §301 (P5): al entrar, el precio de compra − k × ATR de la vela anterior; luego sube con el máximo desde la compra.
      else if (s.tipo === 'atrMaximo') { const a = e >= 1 ? atr(bars, s.periodo)[e - 1] : null; niveles[s.id] = a == null ? null : precio - s.k * a }
      // V9.1055: el mínimo de las n velas anteriores a la de la compra; dentro, sube con cada vela.
      else if (s.tipo === 'minimoMovil') niveles[s.id] = e >= 1 ? minimoPrevio(bars, s.n)[e] : null
      // V9.1059: el último mínimo de swing confirmado hasta el cierre de la vela anterior a la compra; dentro, sube con cada vela.
      else if (s.tipo === 'swingMinimo') niveles[s.id] = swingPrevio(bars, 'min', s.izquierda, s.derecha)[e] ?? null
      // V9.1064: la línea del SuperTrend al cierre de la vela anterior a la compra; dentro, sube con cada vela.
      else if (s.tipo === 'supertrend') niveles[s.id] = supertrendPrevio(bars, s.periodo, s.k)[e] ?? null
      // §402: el stop del patrón (el suelo de la caja o del asa, el mínimo de la bandera o de la vela de la señal), fijo.
      else if (s.tipo === 'patron') niveles[s.id] = ord.patronStop ?? null
      else niveles[s.id] = null
    }
    const hist = []
    // V9.1055: con «manda el más alto», el historial y el riesgo inicial (el del objetivo en R) son los del stop activo.
    if (masAlto) {
      const m = maxNiveles(niveles); if (m) hist.push({ date: fecha, stopPx: m.nivel })
      pos = { entrada: precio, fecha, e, niveles, hist, riesgo: m ? precio - m.nivel : null, activo: m ? m.nivel : null }
      return
    }
    for (const s of stops) if (s.historialAlEntrar && niveles[s.id] != null) hist.push({ date: fecha, stopPx: niveles[s.id] })
    const inicial = stops.map(s => niveles[s.id]).find(x => x != null) ?? null
    pos = { entrada: precio, fecha, e, niveles, hist, riesgo: inicial != null ? precio - inicial : null }
  }
  // V9.1055: el stop que sube con el mínimo de las n velas anteriores (las cerradas hasta t): solo sube; cada subida, al historial.
  // V9.1059: y el que sube con el último mínimo de swing confirmado.
  // §376: la posición se compró EN esta vela i con una ORDEN EN UN NIVEL (máximo de la vela, ruptura, swing, línea, SuperTrend, límite),
  // a mitad de sesión o a la apertura por un hueco. La decisión de vender «a la apertura de i» se tomó al cierre de t, cuando no había
  // nada que vender: no cuenta en esta vela; si la condición sigue al cierre de i, vende a la apertura de i + 1 (lo que se haría en la
  // realidad). Las compras «a la apertura» y «al cierre» y la entrada forzada del azar siguen como siempre.
  const compradaDentro = (i) => pos && pos.e === i && o.tipo !== 'apertura' && o.tipo !== 'cierre' && !forzadas
  const subeStop = (s, t, b) => {
    // §301 (P5, «chandelier»): el máximo desde la compra (el de las velas cerradas hasta t, o el cierre más alto; nunca menos que el
    // precio de compra) − k × ATR de la vela t. Se mira desde la vela de la compra; solo sube.
    if (s.tipo === 'atrMaximo') {
      if (t < pos.e) return
      const x = s.desde === 'close' ? bars[t].close : bars[t].high
      pos.maxA = pos.maxA || {}
      const m = Math.max(pos.maxA[s.id] ?? pos.entrada, x); pos.maxA[s.id] = m
      const a = atr(bars, s.periodo)[t]
      if (a == null) return
      const cand = m - s.k * a, actual = pos.niveles[s.id]
      if (actual == null || cand > actual) { pos.niveles[s.id] = cand; if (!masAlto) pos.hist.push({ date: b.date, stopPx: cand }) }
      return
    }
    const serie = serieSube(s)
    if (!serie) return
    if (s.tipo === 'emaMinimo' && t < pos.e) return   // V9.1076: solo las velas con la operación abierta (la de la compra, sí)
    const cand = serie[t + 1], actual = pos.niveles[s.id]
    if (cand != null && (actual == null || cand > actual)) { pos.niveles[s.id] = cand; if (!masAlto) pos.hist.push({ date: b.date, stopPx: cand }) }
  }
  // El trailing: cuando su condición se cumple al cierre de t, pasa al nivel de t (el mínimo de las N velas hasta t, o cierre − k × ATR),
  // nunca hacia abajo. V9.1079: lo mismo con «manda el más alto» (antes, ahí no se movía nunca); entonces el historial es el del stop
  // activo (lo anota la rama de «manda el más alto»), no el del trailing.
  const subeTrailing = (s, t, b) => {
    if (s._si[t] !== true) return
    const cand = s.nivel.atr ? (() => { const a = atr(bars, s.nivel.atr.periodo)[t]; return a == null || bars[t].close == null ? null : bars[t].close - s.nivel.atr.k * a })()
      : extremo(s.nivel.campo || 'low', t - (s.nivel.velas || 1) + 1, t, false)
    const valido = cand != null && (!s.soloSobreEntrada || cand > pos.entrada)
    const fecha = s.fechaHistorial === 'anterior' ? bars[t].date : b.date
    const actual = pos.niveles[s.id]
    if (valido && (s.historial ?? 'siSube') === 'cadaVez') { pos.niveles[s.id] = actual === null ? cand : Math.max(actual, cand); if (!masAlto) pos.hist.push({ date: fecha, stopPx: pos.niveles[s.id] }) }
    else if (valido && (actual === null || cand > actual)) { pos.niveles[s.id] = cand; if (!masAlto) pos.hist.push({ date: fecha, stopPx: cand }) }
  }
  // §470: la orden de venta al cierre de t (con la operación ya abierta en t), para la vela i. Como la de compra: con la orden viva, si se
  // cumple la cancelación se quita y no se hace nada más; si no, una señal la pone en el mínimo de su vela (o la sube, si es más alto) y con
  // «soloSube» sube además al mínimo de cada vela cerrada.
  const cierraOrdenVenta = (fin, date, motivo) => { const g = pos.venta.g; g.fin = fin; g.finDate = date; if (motivo) g.motivo = motivo; else g.entryDate = date; ordenes.push(g); pos.venta = null }
  const mueveOrdenVenta = (t, b) => {
    if (t < pos.e) return
    if (pos.venta && sCancelVenta?.[t] === true) return cierraOrdenVenta('cancelada', bars[t].date, 'Cancelada')
    const s = ventas.find(x => x._si[t] === true), low = bars[t].low
    if (s && !pos.venta) pos.venta = { nivel: low, motivo: s.motivo, g: { id: 'v' + bars[t].date, lado: 'venta', clase: 'stop', niveles: [], fin: 'abierta' } }
    else if (pos.venta && (s || ov.ajuste === 'soloSube') && low > pos.venta.nivel) { pos.venta.nivel = low; if (s) pos.venta.motivo = s.motivo }
    if (pos.venta) pos.venta.g.niveles.push({ date: b.date, precio: pos.venta.nivel, decididaEn: bars[t].date })
  }
  // §489: una venta en un nivel, con los huecos de dentro de la semana (velas semanales). En la vela de la compra no se miran: no se
  // sabe si el hueco fue antes o después de comprar.
  const bajaA = (b, i, nivel) => pos.e === i ? Math.min(b.open, nivel) : precioAlBajar(b, nivel)
  // ¿Se llena en la vela i? Antes va lo que vende a la apertura (el tope de velas, o un objetivo que abre ya por encima).
  const llenaOrdenVenta = (b, i) => {
    if (!pos.venta || !(b.low <= pos.venta.nivel)) return false
    if (salidas.some(s => (s.tipo === 'tope' && i - pos.e >= s.velas) || (s.tipo === 'objetivo' && pos.riesgo > 0 && b.open >= pos.entrada + s.multiploR * pos.riesgo))) return false
    const { nivel, motivo } = pos.venta
    cierraOrdenVenta('ejecutada', b.date)
    sale(b, bajaA(b, i, nivel), motivo, null)
    return true
  }
  const sale = (b, precio, motivo, stopPx) => {
    if (pos.venta) {
      // Un stop salta en esta vela, pero la orden de venta está más arriba: el precio pasa antes por ella.
      if (stopPx != null && pos.venta.nivel > stopPx) { precio = pos.fecha === b.date ? Math.min(b.open, pos.venta.nivel) : precioAlBajar(b, pos.venta.nivel); motivo = pos.venta.motivo; stopPx = null; cierraOrdenVenta('ejecutada', b.date) }
      else cierraOrdenVenta('cancelada', b.date, 'Vendida antes por otra salida')
    }
    trades.push({ entryDate: pos.fecha, exitDate: b.date, entryPrice: pos.entrada, exitPrice: precio, exitReason: motivo, stopPx, stopHistory: [...pos.hist] })
    pos = null
  }

  for (let i = 1; i < n; i++) {
    let b = bars[i]
    const t = i - 1
    // ── FUERA ──
    if (!pos && forzadas) {
      // Entrada forzada: a la apertura de i; los stops que se fijan con la vela de la señal, con t (como una orden a la apertura).
      if (!forzadas.has(i)) continue
      const fijos = {}; for (const s of stops) { const x = fijaConVela(s, t); if (x !== undefined) fijos[s.id] = x }
      entra(b.open, b.date, i, { senal: t, fijos, patronStop: pat?.marca[t] ?? null })
      if (!revisaEntrada) continue
    }
    else if (!pos) {
      if (orden && sCancel && sCancel[t] === true) {
        if (orden.g) { orden.g.fin = 'cancelada'; orden.g.finDate = bars[t].date; orden.g.motivo = 'Cancelada'; ordenes.push(orden.g) }
        orden = null
        continue
      }
      // V9.1055: la orden en el nivel de ruptura. Se rehace en cada vela con las N anteriores; compra si el máximo de la vela lo
      // SUPERA (a ese nivel, o a la apertura si abre ya por encima). No hay orden viva entre velas.
      if (o.tipo === 'ruptura') {
        const lvl = nivelRuptura[i]
        if (sSenal[t] === true && (!sMercado || sMercado[t] === true) && lvl != null && b.high > lvl) {
          const ord = nuevaOrdenRuptura(t, lvl)
          entra(precioAlSubir(b, lvl), b.date, i, ord)
          if (!revisaEntrada) continue
        }
      }
      // V9.1059: la orden en el último máximo de swing: igual, con el nivel del último swing confirmado y aún sin superar.
      else if (o.tipo === 'swing') {
        const lvl = nivelSwing[i]
        if (sSenal[t] === true && (!sMercado || sMercado[t] === true) && lvl != null && b.high > lvl) {
          const ord = nuevaOrdenRuptura(t, lvl, 'Swing: compra')
          entra(precioAlSubir(b, lvl), b.date, i, ord)
          if (!revisaEntrada) continue
        }
      }
      // V9.1076: la orden en la línea de tendencia bajista: compra si el máximo de la vela SUPERA la línea vigente al cierre de la
      // anterior, proyectada a esta vela (a ese nivel, o a la apertura si abre ya por encima); cada línea, una vez.
      else if (o.tipo === 'lineaBajista') {
        const lvl = nivelLinea[i]
        if (sSenal[t] === true && (!sMercado || sMercado[t] === true) && lvl != null && b.high > lvl) {
          const ord = nuevaOrdenRuptura(t, lvl, 'Línea bajista: compra')
          entra(precioAlSubir(b, lvl), b.date, i, ord)
          if (!revisaEntrada) continue
        }
      }
      // V9.1067: la orden en la línea del SuperTrend: con el SuperTrend bajista al cierre de la anterior, compra si el máximo de la vela
      // TOCA su línea (a ese nivel, o a la apertura si abre ya por encima).
      else if (o.tipo === 'supertrend') {
        const lvl = nivelST[i]
        if (sSenal[t] === true && (!sMercado || sMercado[t] === true) && lvl != null && b.high >= lvl) {
          const ord = nuevaOrdenRuptura(t, lvl, 'SuperTrend: compra')
          entra(precioAlSubir(b, lvl), b.date, i, ord)
          if (!revisaEntrada) continue
        }
      }
      // §402: la orden en la entrada del patrón: compra el día en que el patrón rompe (a su nivel, o a la apertura si abre ya por
      // encima) con las demás filas cumplidas al cierre de la víspera; el pivote episódico, al cierre del día del hueco (filas de ese día).
      else if (o.tipo === 'patron') {
        if (pat?.alCierre) {
          const x = pat.rompe[t]
          if (x && sSenal[t] === true && (!sMercado || sMercado[t] === true)) {
            const ord = { senal: t, fijos: {}, patronStop: x.stop }
            for (const s of stops) { const y = fijaConVela(s, t); if (y !== undefined) ord.fijos[s.id] = y }
            eventos.push({ date: bars[t].date, tipo: 'senal', panel: 'precio', precio: x.entrada, texto: 'Patrón: compra al cierre' })
            entra(x.entrada, bars[t].date, t, ord)
          }
        } else {
          const x = pat?.rompe[i]
          if (x && sSenal[t] === true && (!sMercado || sMercado[t] === true)) {
            const ord = nuevaOrdenRuptura(t, x.entrada, 'Patrón: compra'); ord.patronStop = x.stop
            entra(precioAlSubir(b, x.entrada), b.date, i, ord)
            if (!revisaEntrada) continue
          }
        }
      }
      else if (!orden && sSenal[t] === true && (!sMercado || sMercado[t] === true)) {
        orden = nuevaOrden(t)
        if (o.tipo === 'cierre') { entra(bars[t].close, bars[t].date, t, orden); orden = null }
        else if (o.tipo === 'apertura') { entra(b.open, b.date, i, orden); orden = null; if (!revisaEntrada) continue }
      }
      // §474: la orden que se habría puesto y el filtro no deja: se anota para el gráfico (⊘), una por racha de velas seguidas.
      else if (!orden && sPanel && !sPanel[t] && (o.tipo === 'stop' || o.tipo === 'limite') && sSenal[t] === true && (!sMercadoSinPanel || sMercadoSinPanel[t] === true)) {
        const nivel = nivelOrden(t)
        if (ultBloqueada !== t - 1 && nivel != null) ordenes.push({ id: 'b' + bars[t].date, lado: 'compra', clase: o.tipo === 'limite' ? 'limite' : 'stop', niveles: [{ date: b.date, precio: nivel, decididaEn: bars[t].date }],
          fin: 'bloqueada', finDate: b.date, entryDate: b.date, motivo: ctx.filtro.motivo?.(bars[t].date) || 'Filtro en rojo' })
        ultBloqueada = t
      }
      if (orden && orden.nivel != null) {
        // Ajuste con la vela t (la última cerrada): soloBaja / soloSube; y los stops que se fijan con la vela que la mueve.
        const cand = nivelOrden(t)
        if (cand != null && ((o.ajuste === 'soloBaja' && cand < orden.nivel) || (o.ajuste === 'soloSube' && cand > orden.nivel))) {
          orden.nivel = cand
          for (const s of stops) { const x = fijaConVela(s, t); if (x !== undefined) orden.fijos[s.id] = x }
        }
        if (orden.g) orden.g.niveles.push({ date: b.date, precio: orden.nivel, decididaEn: bars[t].date })
        const lim = o.tipo === 'limite'
        const llena = lim ? (b.open <= orden.nivel || b.low <= orden.nivel) : (b.open >= orden.nivel || b.high >= orden.nivel)
        if (llena) {
          const precio = lim ? precioAlBajar(b, orden.nivel) : precioAlSubir(b, orden.nivel)
          if (orden.g) { orden.g.fin = 'ejecutada'; orden.g.finDate = b.date; orden.g.entryDate = b.date; ordenes.push(orden.g) }
          const ord = orden; orden = null
          entra(precio, b.date, i, ord)
          if (!revisaEntrada) continue
        }
      }
    }
    // ── DENTRO ──
    if (pos && pos.e === i && b.saltos) b = velaDesdeElSalto(b, pos.entrada)   // §489
    // §481: ctx.salidasForzadas (Set de índices de vela; el «Vende» del Replay con una condición): vende a la apertura de esa vela. Sin la opción, nada cambia.
    if (pos && ctx.salidasForzadas && i > pos.e && ctx.salidasForzadas.has(i)) { sale(b, b.open, 'venta_condicion', null); continue }
    if (pos && ov) mueveOrdenVenta(t, b)
    if (pos && masAlto) {
      // V9.1055: «manda el más alto». Primero suben los stops que se mueven (con las velas cerradas); después, el stop activo es
      // el mayor de todos: salta dentro de la vela a su precio, o a la apertura si abre ya por debajo.
      for (const s of stops) { subeStop(s, t, b); if (s.tipo === 'trailing') subeTrailing(s, t, b) }   // V9.1079: y el trailing
      const m = maxNiveles(pos.niveles)
      if (m && m.nivel !== pos.activo) { pos.hist.push({ date: b.date, stopPx: m.nivel }); pos.activo = m.nivel }
      let salio = false
      if (m) {
        if (b.open <= m.nivel) { sale(b, b.open, m.s.motivo, m.nivel); salio = true }
        else if (b.low <= m.nivel) { sale(b, bajaA(b, i, m.nivel), m.s.motivo, m.nivel); salio = true }
      }
      if (salio || (ov && llenaOrdenVenta(b, i))) continue
      for (const s of salidas) {
        if (s.tipo === 'condicion' && !ov && s._si[t] === true && !compradaDentro(i)) { sale(b, b.open, s.motivo, null); salio = true; break }
        if (s.tipo === 'objetivo' && pos.riesgo != null && pos.riesgo > 0) {
          const obj = pos.entrada + s.multiploR * pos.riesgo
          if (b.open >= obj) { sale(b, b.open, s.motivo, null); salio = true; break }
          if (b.high >= obj) { sale(b, pos.e === i ? obj : precioAlSubir(b, obj), s.motivo, null); salio = true; break }
        }
        if (s.tipo === 'tope' && i - pos.e >= s.velas) { sale(b, b.open, s.motivo, null); salio = true; break }
      }
      if (salio) continue
    }
    else if (pos) {
      let salio = false
      for (const s of stops) {
        if (s.tipo === 'minimoMovil' || s.tipo === 'swingMinimo' || s.tipo === 'supertrend' || s.tipo === 'emaMinimo' || s.tipo === 'atrMaximo') subeStop(s, t, b)
        if (s.tipo === 'trailing') subeTrailing(s, t, b)
        const lvl = pos.niveles[s.id]
        if (lvl != null) {
          if (b.open <= lvl) { sale(b, b.open, s.motivo, lvl); salio = true; break }
          if (b.low <= lvl) { sale(b, bajaA(b, i, lvl), s.motivo, lvl); salio = true; break }
          if (s.retiraSiSupera) { const otro = pos.niveles[s.retiraSiSupera]; if (otro !== null && otro !== undefined && otro > lvl) pos.niveles[s.id] = null }
        }
      }
      if (salio || (ov && llenaOrdenVenta(b, i))) continue
      for (const s of salidas) {
        if (s.tipo === 'condicion' && !ov && s._si[t] === true && !compradaDentro(i)) { sale(b, b.open, s.motivo, null); salio = true; break }
        if (s.tipo === 'objetivo' && pos.riesgo != null && pos.riesgo > 0) {
          const obj = pos.entrada + s.multiploR * pos.riesgo
          if (b.open >= obj) { sale(b, b.open, s.motivo, null); salio = true; break }
          if (b.high >= obj) { sale(b, pos.e === i ? obj : precioAlSubir(b, obj), s.motivo, null); salio = true; break }
        }
        if (s.tipo === 'tope' && i - pos.e >= s.velas) { sale(b, b.open, s.motivo, null); salio = true; break }
      }
      if (salio) continue
    }
  }

  // §422: solo si se pide (ctx.senalVenta, las alertas): ¿la última vela da la venta? «cierre»: con la operación abierta, su condición de
  // venta (o el tope de velas) se cumple al cierre de la última vela → vendería a la apertura siguiente. «nivel»: vendió dentro de la
  // última vela (stop, objetivo). Si la venta ya estaba decidida al cierre de la anterior, no cuenta (el aviso fue entonces), aunque
  // en la última se anote por un stop.
  const senalVenta = !ctx.senalVenta || n < 2 ? null : (() => {
    const decide = (s, t, e) => (s.tipo === 'condicion' && !ov && s._si[t] === true) || (s.tipo === 'tope' && t + 1 - e >= s.velas)
    if (pos) {
      const s = salidas.find(x => decide(x, n - 1, pos.e)); if (s) return { tipo: 'cierre', precio: null, motivo: s.motivo ?? null }
      // §470: «orden»: al cierre de la última vela hay que poner la orden de venta en su mínimo (o subirla, si ya estaba más abajo).
      const x = ov && !(pos.venta && sCancelVenta?.[n - 1] === true) && ventas.find(y => y._si[n - 1] === true), low = bars[n - 1].low
      return x && low > (pos.venta?.nivel ?? -Infinity) ? { tipo: 'orden', precio: low, motivo: x.motivo ?? null } : null
    }
    const u = trades[trades.length - 1], b = bars[n - 1]
    if (!u || u.exitDate !== b.date) return null
    const e = bars.findIndex(x => x.date === u.entryDate)
    if (e <= n - 2 && salidas.some(s => decide(s, n - 2, e))) return null
    return { tipo: 'nivel', precio: u.exitPrice, motivo: u.exitReason ?? null }
  })()

  const openPosition = pos ? { entryDate: pos.fecha, entryPrice: pos.entrada, stopPx: masAlto ? (maxNiveles(pos.niveles)?.nivel ?? null) : stops.map(s => pos.niveles[s.id]).find(x => x != null) ?? null } : null
  // V9.1066: solo si se pide (ctx.historialAbierta, «Señales en el gráfico»), el historial del stop de la posición abierta, para
  // dibujarlo vela a vela como el de las cerradas. Sin pedirlo, openPosition es la de siempre (byte a byte).
  if (openPosition && ctx.historialAbierta) openPosition.stopHistory = [...pos.hist]
  // Las medias de la definición, como series del gráfico.
  const ms = [...mediasDe(resuelve({ entrada: def.entrada, stops: def.stops, salidas: def.salidas, ordenVenta: def.ordenVenta }, v)).values()].filter(m => ['EMA', 'SMA'].includes(m.tipo) && Number.isInteger(m.periodo))
  const indicators = {}, series = []
  ms.forEach((m, k) => { const clave = `m${k + 1}`; indicators[clave] = media(bars, m.tipo, m.periodo); series.push({ clave, nombre: `${m.tipo}${m.periodo}`, panel: 'precio', tipo: 'linea', equivale: { tipo: 'medias', tipoMA: m.tipo.toLowerCase(), periodo: m.periodo } }) })
  // V9.1055: el canal de compra de la ruptura (verde) y el mínimo de los stops que suben con él (naranja), sobre el precio.
  if (o.tipo === 'ruptura') { indicators.ruptura = nivelRuptura; series.push({ clave: 'ruptura', nombre: `Máximo de ${o.nivel.velas} velas`, panel: 'precio', tipo: 'linea', color: '#3fb950' }) }
  for (const s of stops) if (s.tipo === 'minimoMovil' && !indicators[`minimo${s.n}`]) { indicators[`minimo${s.n}`] = minimoPrevio(bars, s.n); series.push({ clave: `minimo${s.n}`, nombre: `Mínimo de ${s.n} velas`, panel: 'precio', tipo: 'linea', color: '#f0883e' }) }
  // V9.1059: los swings que usa la regla: un punto en la vela de cada swing (los máximos arriba, los mínimos abajo).
  // V9.1062: y su nivel en tramos horizontales (lineasSwing): punteado y tenue de la vela del swing a la confirmación, sólido desde
  // la vela siguiente hasta la rotura o el swing siguiente. El sólido de los mínimos no se pinta donde coincide con el stop activo
  // (se ve solo el rojo).
  const stop = swingsDe(def, v).some(s => s.lado === 'min') ? stopPorVela(bars, trades, openPosition) : null
  for (const { lado, L, R } of swingsDe(def, v)) {
    const clave = `swing${lado === 'max' ? 'Max' : 'Min'}${L}_${R}`, que = lado === 'max' ? 'máximo' : 'mínimo', { punteada, solida } = lineasSwing(bars, lado, L, R)
    indicators[`${clave}p`] = punteada
    indicators[clave] = lado === 'min' ? solida.map((x, t) => x != null && stop[t] === x ? null : x) : solida
    series.push({ clave: `${clave}p`, nombre: `${que[0].toUpperCase()}${que.slice(1)} de swing (${L}/${R}), sin confirmar`, panel: 'precio', tipo: 'linea', color: lado === 'max' ? 'rgba(63,185,80,0.55)' : 'rgba(240,136,62,0.55)', tramos: true, punteada: true })
    series.push({ clave, nombre: `${que[0].toUpperCase()}${que.slice(1)} de swing (${L}/${R}), en vigor`, panel: 'precio', tipo: 'linea', color: lado === 'max' ? '#3fb950' : '#f0883e', tramos: true })
    for (const s of swings(bars, lado, L, R).lista) eventos.push({ date: bars[s.v].date, tipo: lado === 'max' ? 'swingMax' : 'swingMin', panel: 'precio', precio: s.precio, texto: `${lado === 'max' ? 'Máximo' : 'Mínimo'} de swing (${L}/${R}), confirmado al cierre del ${bars[s.conf].date}` })
  }
  // V9.1064: la línea del SuperTrend, sobre el precio: verde (la banda inferior) en tendencia alcista y roja (la superior) en bajista,
  // en dos series que se cortan en cada cambio (tramos de velas seguidas: lib/graficoPaneles.js tramosLinea).
  for (const { N, M } of supertrendsDe(def, v)) {
    const st = supertrend(bars, N, M), clave = `supertrend${N}_${String(M).replace('.', '_')}`, nombre = `SuperTrend (${N}, ${String(M).replace('.', ',')})`
    indicators[`${clave}a`] = st.linea.map((x, t) => st.tendencia[t] === 1 ? x : null)
    indicators[`${clave}b`] = st.linea.map((x, t) => st.tendencia[t] === -1 ? x : null)
    series.push({ clave: `${clave}a`, nombre: `${nombre} alcista`, panel: 'precio', tipo: 'linea', color: '#3fb950', tramos: true, seguidos: true })
    series.push({ clave: `${clave}b`, nombre: `${nombre} bajista`, panel: 'precio', tipo: 'linea', color: '#f85149', tramos: true, seguidos: true })
  }
  return {
    trades, indicators, openPosition,
    grafico: { version: 1, series, eventos, ordenes: orden?.g ? [...ordenes, orden.g] : pos?.venta?.g?.niveles.length ? [...ordenes, pos.venta.g] : ordenes,
      motivosPosibles: { cancelacion: sCancel ? ['Cancelada'] : [], salida: [...new Set([...stops.map(s => s.motivo), ...salidas.map(s => s.motivo)])] } },
    // Screener, «Da señal de compra con…» (docs/screener.md §11): solo si se pide (ctx.senalCompra), en cada vela si se cumplen la
    // señal de compra y el filtro de mercado (sin mirar si hay operación abierta). Sin pedirlo, el resultado es el de siempre.
    ...(ctx.senalCompra && sSenal ? { senalCompra: bars.map((_, k) => sSenal[k] === true && (!sMercado || sMercado[k] === true)) } : {}),
    ...(ctx.senalVenta ? { senalVenta } : {}),
  }
}
