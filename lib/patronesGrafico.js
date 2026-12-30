// lib/patronesGrafico.js — §384: «Patrones» en el gráfico (ventana «📈 Indicadores»; pedido por Sergi el 11/12). PURO.
// Dibuja sobre las velas cada patrón que la app ha encontrado, con LA MISMA regla que «Oportunidades» y el catálogo (mismos números por
// defecto: lib/condiciones/baseAjustada.js, setups.js, bandera.js, retroceso.js y triangulo.js). Como las condiciones, cada patrón se mira solo con
// las velas hasta su día: con las velas que se le pasan (en el Replay, las que van hasta hoy) nunca enseña el futuro.
//
// patronesDelGrafico(velas, op) → { segmentos, marcas }:
//   · segmentos: [{ desde, hasta, y0, y1, color, grosor, discontinuo }] (fechas de vela; desde < hasta), de los dibujos:
//       base     → la caja (su techo y su suelo, de la primera a la última vela de la caja);
//       taza     → la «U» (del borde al fondo y del fondo al asa) y la caja del asa;
//       bandera  → el mástil y las dos líneas del canal (hasta el día de la ruptura);
//       retroceso → la caída del techo al mínimo y la línea de los máximos más bajos (de Q a la vela de la señal);
//       triangulo → sus dos líneas, del techo a la vela de la señal (§404);
//       estructura → el zigzag máximo → mínimo más bajo → máximo más bajo → mínimo más alto y el nivel que rompe (§406);
//       plana    → la caja de la base (techo y fondo) y el techo, discontinuo, hasta la vela de la señal (§407);
//       vcp      → el zigzag de las contracciones (techo → suelo → techo…) y el pivote, discontinuo, hasta la vela de la señal (§409);
//       y, con `entradaStop`, la entrada (verde) y el stop (rojo) desde el día que rompe, 5 velas;
//   · marcas: [{ time, position, shape, color, text }] — ▲ bajo la vela el día que rompe, con el nombre corto del patrón.
// Además, si en la ÚLTIMA vela un patrón está «a punto» (formado o con la señal dada), se dibuja igual con una ○ y la orden hasta esa vela.
// Solo los `ultimos` patrones más recientes (cada uno son varias líneas: con muchos, el gráfico se haría lento).
// Ejemplo: base que rompe el 10/03 con caja del 24/02 al 07/03 entre 100 y 108 → dos rayas (108 y 100) del 24/02 al 07/03, «▲ Base» el
// 10/03 y, con entradaStop, una raya verde en 108 y otra roja en 100 del 10/03 a 5 velas después.
import { detalleBase } from './condiciones/baseAjustada'
import { detalleTaza, detallePivote } from './condiciones/setups'
import { detalleBandera } from './condiciones/bandera'
import { detalleRetroceso } from './condiciones/retroceso'
import { detalleTriangulo } from './condiciones/triangulo'
import { detalleEstructura } from './condiciones/estructura'
import { detalleBasePlana } from './condiciones/baseplana'
import { detalleVcp } from './condiciones/vcp'
import { lunesDeSemana } from './velasSemanales'

export const COLORES_PATRON = Object.freeze({ base: '#e3b341', taza: '#58a6ff', bandera: '#3fb9a8', retroceso: '#f0883e', triangulo: '#e87ac4', estructura: '#c6d84a', plana: '#b08968', vcp: '#56d4dd', pivote: '#a371f7' })
export const CORTOS_PATRON = Object.freeze({ base: 'Base', taza: 'Taza', bandera: 'Bandera', retroceso: 'Retroceso', triangulo: 'Triángulo', estructura: 'Estructura', plana: 'Base plana', vcp: 'VCP', pivote: 'Pivote' })
// §486: el dibujo de cada condición del catálogo.
export const SETUP_DE_CONDICION = Object.freeze({ baseAjustada: 'base', tazaConAsa: 'taza', banderaAlcista: 'bandera', rompeRetroceso: 'retroceso', trianguloAlcista: 'triangulo', cambioEstructura: 'estructura', basePlanaLarga: 'plana', vcp: 'vcp', pivoteEpisodico: 'pivote' })
export const PATRONES_GRAFICO = Object.freeze(Object.keys(COLORES_PATRON))
const VERDE = '#3fb950', ROJO = '#f0584d', VELAS_NIVEL = 5

export function patronesDelGrafico(velas, op = {}) {
  const v = (velas || []).filter(b => b && b.date)
  const n = v.length, out = { segmentos: [], marcas: [] }
  if (n < 30) return out
  const ver = (k) => op[k] !== false
  const ultimos = Math.max(1, Number(op.ultimos) || 30)
  const f = (k) => v[Math.max(0, Math.min(n - 1, k))].date
  const eventos = []   // { k (vela del dibujo: la ruptura o la última), setup, aPunto, dibuja: () => segmentos, entrada, stop }
  const seg = (setup, i0, i1, y0, y1, extra = {}) => i1 > i0 && Number.isFinite(y0) && Number.isFinite(y1) ? [{ desde: f(i0), hasta: f(i1), y0, y1, color: COLORES_PATRON[setup], grosor: 2, discontinuo: false, ...extra }] : []
  const caja = (setup, ini, fin, techo, suelo) => [...seg(setup, ini, fin, techo, techo), ...seg(setup, ini, fin, suelo, suelo)]
  const ult = n - 1
  // §486: `numeros`, los de la regla de una estrategia (sin ellos, los de siempre); `formadas`, dibuja también cada formación en su último
  // día (la regla «formada, sin romper»); `desde`, solo las que rompen o acaban desde esa fecha.
  const N = op.numeros || {}, lista = (d) => op.formadas ? v.map((_, t) => t).filter(t => t < ult && d.formada[t] && !d.formada[t + 1] && !d.rompe[t]) : []
  if (ver('base')) {
    const d = detalleBase(v, N)
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'base', entrada: x.entrada, stop: x.suelo, dibuja: () => caja('base', t - x.n, t - 1, x.techo, x.suelo) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'base', aPunto: true, entrada: fa.techo, stop: fa.suelo, dibuja: () => caja('base', u - fa.n + 1, u, fa.techo, fa.suelo) }) }
  }
  if (ver('taza')) {
    const d = detalleTaza(v, N)
    const dib = (x, fin) => [...seg('taza', x.iz, x.fo, x.borde, x.fondo, { grosor: 1 }), ...seg('taza', x.fo, fin - x.n + 1, x.fondo, x.techo, { grosor: 1 }), ...caja('taza', fin - x.n + 1, fin, x.techo, x.suelo)]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'taza', entrada: x.entrada, stop: x.suelo, dibuja: () => dib(x, t - 1) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'taza', aPunto: true, entrada: fa.entrada, stop: fa.suelo, dibuja: () => dib(fa, u) }) }
  }
  if (ver('bandera')) {
    const d = detalleBandera(v, N)
    const dib = (x, hasta) => [...seg('bandera', x.s, x.p, x.arranque, x.pico, { grosor: 1 }), ...seg('bandera', x.p, hasta, x.arriba.y0, x.arriba.y1), ...seg('bandera', x.p + 1, hasta, x.abajo.y0, x.abajo.y1)]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'bandera', entrada: x.entrada, stop: x.suelo, dibuja: () => dib(x, t) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]
    if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'bandera', aPunto: true, entrada: fa.entrada, stop: fa.suelo, dibuja: () => {
      // «a punto»: el canal llega hasta hoy (la línea, llevada a mañana, va en y1: aquí se corta en la última vela)
      const r = (y) => y.y0 + (y.y1 - y.y0) * fa.n / (fa.n + 1)   // y0 es el pico (k = −1) e y1, mañana (k = n): hoy es k = n − 1
      return [...seg('bandera', fa.s, fa.p, fa.arranque, fa.pico, { grosor: 1 }), ...seg('bandera', fa.p, u, fa.arriba.y0, r(fa.arriba)), ...seg('bandera', fa.p + 1, u, fa.abajo.y0, fa.abajo.y1 - (fa.abajo.y1 - fa.abajo.y0) / fa.n)] } }) }
  }
  if (ver('retroceso')) {
    const d = detalleRetroceso(v, N)
    const dib = (x) => [...seg('retroceso', x.P, x.iLow, x.techo, x.suelo, { grosor: 1, discontinuo: true }), ...seg('retroceso', x.Q, x.t, x.linea - x.b * (x.t - x.Q), x.linea)]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'retroceso', entrada: x.entrada, stop: x.stop, dibuja: () => dib(x) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'retroceso', aPunto: true, entrada: fa.entrada, stop: fa.stop, dibuja: () => dib(fa) }) }
  }
  if (ver('triangulo')) {   // §404
    const d = detalleTriangulo(v, N)
    const dib = (x) => [...seg('triangulo', x.P, x.t, x.au, x.linea), ...seg('triangulo', x.P + 1, x.t, x.al + x.bl, x.al + x.bl * (x.t - x.P))]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'triangulo', entrada: x.entrada, stop: x.stop, dibuja: () => dib(x) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'triangulo', aPunto: true, entrada: fa.entrada, stop: fa.stop, dibuja: () => dib(fa) }) }
  }
  if (ver('estructura')) {   // §406
    const d = detalleEstructura(v, N)
    const dib = (x) => [...seg('estructura', x.A, x.X, x.techoA, x.sueloX, { grosor: 1 }), ...seg('estructura', x.X, x.B, x.sueloX, x.nivel, { grosor: 1 }), ...seg('estructura', x.B, x.Y, x.nivel, x.stop, { grosor: 1 }), ...seg('estructura', x.B, x.t, x.nivel, x.nivel, { discontinuo: true })]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'estructura', entrada: x.entrada, stop: x.stop, dibuja: () => dib(x) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'estructura', aPunto: true, entrada: fa.entrada, stop: fa.stop, dibuja: () => dib(fa) }) }
  }
  if (ver('plana')) {   // §407
    const d = detalleBasePlana(v, N)
    const dib = (x) => [...caja('plana', x.s, x.f, x.techo, x.suelo), ...seg('plana', x.f, x.t, x.techo, x.techo, { discontinuo: true })]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'plana', entrada: x.entrada, stop: x.stop, dibuja: () => dib(x) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'plana', aPunto: true, entrada: fa.entrada, stop: fa.stop, dibuja: () => dib(fa) }) }
  }
  if (ver('vcp')) {   // §409
    const d = detalleVcp(v, N)
    const dib = (x) => [...x.C.flatMap((c, i) => [...seg('vcp', c.h, c.l, v[c.h].high, v[c.l].low, { grosor: 1 }), ...(i + 1 < x.C.length ? seg('vcp', c.l, x.C[i + 1].h, v[c.l].low, v[x.C[i + 1].h].high, { grosor: 1 }) : [])]),
      ...seg('vcp', x.C[x.C.length - 1].h, x.t, x.pivote, x.pivote, { discontinuo: true })]
    for (let t = 0; t < n; t++) { const x = d.rompe[t]; if (x) eventos.push({ k: t, setup: 'vcp', entrada: x.entrada, stop: x.stop, dibuja: () => dib(x) }) }
    for (const u of [...lista(d), ult]) { const fa = d.formada[u]; if (fa && !d.rompe[u]) eventos.push({ k: u, setup: 'vcp', aPunto: true, entrada: fa.entrada, stop: fa.stop, dibuja: () => dib(fa) }) }
  }
  if (ver('pivote')) {
    const d = detallePivote(v, N)
    for (let t = 0; t < n; t++) { const x = d.salta[t]; if (x) eventos.push({ k: t, setup: 'pivote', entrada: x.entrada, stop: x.stop, dibuja: () => [] }) }
  }
  eventos.sort((a, b) => a.k - b.k)
  for (const e of (op.desde ? eventos.filter(x => v[x.k].date >= op.desde) : eventos).slice(-ultimos)) {
    out.segmentos.push(...e.dibuja())
    if (op.entradaStop !== false) {
      const i0 = e.aPunto ? Math.max(0, e.k - VELAS_NIVEL) : e.k, i1 = e.aPunto ? e.k : Math.min(ult, e.k + VELAS_NIVEL)
      out.segmentos.push(...seg(e.setup, i0, i1, e.entrada, e.entrada, { color: VERDE, grosor: 1, discontinuo: true }), ...seg(e.setup, i0, i1, e.stop, e.stop, { color: ROJO, grosor: 1, discontinuo: true }))
    }
    out.marcas.push(e.aPunto
      ? { time: v[e.k].date, position: 'aboveBar', shape: 'circle', color: COLORES_PATRON[e.setup], text: `${CORTOS_PATRON[e.setup]} a punto` }
      : { time: v[e.k].date, position: 'belowBar', shape: 'arrowUp', color: COLORES_PATRON[e.setup], text: CORTOS_PATRON[e.setup] })
  }
  return out
}

// §400: los patrones en el gráfico SEMANAL. Las reglas de los patrones están hechas para velas diarias (p. ej. «a ≤ 3 % del máximo de
// 52 semanas» son 252 velas diarias), así que se buscan en las DIARIAS y se dibujan sobre las semanas: cada fecha pasa a la vela de su
// semana (la del lunes). semanales = las velas del gráfico (fechas en lunes); diarias = las del valor. Solo cuentan las diarias hasta la
// última sesión de la última semana del gráfico (en el Replay, nunca el futuro). Una raya que empieza y acaba en la misma semana no se
// dibuja (no tendría largo); lo que cae antes de la primera semana del gráfico, tampoco. El ▲ va en la semana en que rompió.
// Ejemplo: base del 24/02 (lunes) al 07/03 (viernes) que rompe el miércoles 12/03 → caja de la semana del 24/02 a la del 03/03 y
// «▲ Base» en la semana del 10/03.
export function patronesDelGraficoSemanal(semanales, diarias, op = {}) {
  const w = (semanales || []).filter(b => b && b.date)
  const out = { segmentos: [], marcas: [] }
  if (!w.length || !Array.isArray(diarias) || !diarias.length) return out
  const hay = new Set(w.map(b => b.date))
  const ultLunes = w[w.length - 1].date
  const d = diarias.filter(b => b && b.date && lunesDeSemana(b.date) <= ultLunes)
  const p = patronesDelGrafico(d, op)
  for (const s of p.segmentos) {
    const desde = lunesDeSemana(s.desde), hasta = lunesDeSemana(s.hasta)
    if (desde < hasta && hay.has(desde) && hay.has(hasta)) out.segmentos.push({ ...s, desde, hasta })
  }
  for (const m of p.marcas) { const t = lunesDeSemana(m.time); if (hay.has(t)) out.marcas.push({ ...m, time: t }) }
  return out
}

// §400: ¿la regla usa algún patrón del catálogo («Rupturas»)? → sus nombres (para avisar en una estrategia semanal: sus números están
// pensados para velas diarias). def = definición de tarjetas.
export const CONDICIONES_PATRON = Object.freeze({ baseAjustada: 'base ajustada', tazaConAsa: 'taza con asa', banderaAlcista: 'bandera alcista', rompeRetroceso: 'rompe el retroceso', trianguloAlcista: 'triángulo o cuña alcista', cambioEstructura: 'cambio de estructura alcista', basePlanaLarga: 'base plana larga', vcp: 'VCP', pivoteEpisodico: 'pivote episódico' })
export function patronesDeRegla(def) {
  const vistos = new Set()
  const mira = (x) => { if (Array.isArray(x)) x.forEach(mira); else if (x && typeof x === 'object') { if (CONDICIONES_PATRON[x.c]) vistos.add(x.c); Object.values(x).forEach(mira) } }
  mira(def)
  return Object.keys(CONDICIONES_PATRON).filter(k => vistos.has(k)).map(k => CONDICIONES_PATRON[k])
}
