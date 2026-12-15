// lib/builder/planPantalla.js — lo que pinta la pantalla «Convertirla en plan» del paso 3 (components/BuilderPlan.js; docs/builder.md,
// §48): los ajustes de la pantalla y el plan que salen de ellos (el formato 1 de lib/planes/plan.js con la pieza «estrategia»), las
// cifras que se leen de la respuesta de /api/plan, los tramos, el estado de la prueba del paso 2, los textos de los «?», el texto de
// «Copiar para Claude» y el temporizador que recalcula tras ~600 ms. Puro: no toca la red ni React. No calcula nada del plan: todas las
// cifras salen del motor (lib/planes/), tal cual.
import { fotoDe, reglaDeFoto } from '../pruebaAzar'
import { twrAnual } from '../planes/medidas'
import { LISTA_DEFECTO, mergeLista } from '../planes/lista'
import { nombreUniverso, nDeUniverso, reglaDeUniverso } from '../universoMc'
import { esUniversoVista } from '../planes/vistaUniverso'
import { esPlanCartera, planParaMotor } from '../planes/cartera'   // §335
// §335: un plan de una sola cartera (formato 2) se mira como lo calcula el motor (formato 1); si aún no se puede, sin piezas.
export const comoMotor = (plan) => esPlanCartera(plan) ? (planParaMotor(plan) || { ...plan, piezas: [] }) : plan
import { ociosoReglaDelPlan, reparteOciosoRegla, conY } from './ociosoReglaPantalla'
import { normasMotor, normasDePieza, cuentaNormas, nombreNorma, textoHace } from './normasPesos'   // §318

export const ESPERA_CALCULO = 600
export const PERIODOS_PLAN = [
  { id: 'todo', nombre: '2016–2025', desde: '2016-01-01', hasta: '2025-12-31' },
  { id: 'p1', nombre: 'Solo 2016–2020', desde: '2016-01-01', hasta: '2020-12-31' },
  { id: 'p2', nombre: 'Solo 2021–2025', desde: '2021-01-01', hasta: '2025-12-31' },
  { id: 'otras', nombre: 'Otras fechas' },
]
// Los tramos de «¿Es estable?»: los mismos dos periodos del paso 2.
export const TRAMOS_PLAN = [{ nombre: '2016–2020', desde: '2016-01-01', hasta: '2020-12-31' }, { nombre: '2021–2025', desde: '2021-01-01', hasta: '2025-12-31' }]
export const OCIOSOS_FIJOS = [['LIQUIDEZ', 'Liquidez al 0 %'], ['QQQ', 'QQQ'], ['GLD', 'Oro (GLD)']]
export const SUBIDA_DEFECTO = 3
export const AJUSTES_PLAN = Object.freeze({
  activo: '', periodo: 'todo', desde: '2016-01-01', hasta: '2025-12-31', capital: 10000, aportacion: 0, sube: false, subePct: SUBIDA_DEFECTO,
  ocioso: 'LIQUIDEZ', aportacionDentro: 'espera', apalancamiento: 1, impuestos: 'ES-ahorro', comision: 0.1,
  // §49: la comisión, de tres formas (con los campos del motor: comisionPct y comisionMinEur; cada orden paga el mayor de los dos):
  // 'pct' (comision %, sin mínimo), 'fija' (comisionFija € por orden: comisionPct 0) y 'pctMin' (comision % con un mínimo de comisionMin €).
  comisionTipo: 'pct', comisionFija: 2, comisionMin: 1,
  // §80: dónde se aplica el bloque: 'accion' (activo) o 'lista' (lista: lib/planes/lista.js). Con 'accion', el plan es el de siempre.
  donde: 'accion', lista: LISTA_DEFECTO,
  // §145: las velas con que el plan calcula la estrategia: null = las de la estrategia; 'diarias' o 'semanales' = las que manda el plan.
  velas: null,
  // §150: los filtros del plan: null = ninguno (se respetan los de la estrategia y no se añade nada); { propios, filas } si el plan cambia algo.
  filtros: null,
  // §204: la regla del dinero ocioso: null = siempre dentro (lo de siempre); { filas, siNo } = «Solo cuando lo diga una regla» (lib/builder/ociosoReglaPantalla.js).
  ociosoRegla: null,
})
export const TIPOS_COMISION = [['pct', '%'], ['fija', '€ fijos por orden'], ['pctMin', '% con mínimo']]
export const esSemanal = (fila) => fotoDe(fila).params?.intervalo === 'semanal'
// §145: las velas en que está creada una estrategia y las que usa el plan (las suyas, salvo que el plan mande otras).
export const sinVelasDe = (fila) => !!fila && fotoDe(fila).params?.sinVelas === true   // §397
export const velasDeEstrategia = (fila) => fila && esSemanal(fila) ? 'semanales' : 'diarias'
export const velasDelPlan = (a, estrategia) => a?.velas === 'diarias' || a?.velas === 'semanales' ? a.velas : velasDeEstrategia(estrategia)
// §150: los filtros del plan tal como se guardan en la pieza: null si el plan no cambia nada (así un plan sin filtros es el de siempre).
export function filtrosDelPlan(a) {
  const f = a?.filtros, filas = Array.isArray(f?.filas) ? f.filas : [], propios = f?.propios !== false
  return propios && !filas.length ? null : { ...(propios ? {} : { propios: false }), filas: filas.map(r => ({ quien: r.quien, si: r.si, ...(r.velas === 'semanal' ? { velas: 'semanal' } : {}) })) }
}
export const fechasDe = (a) => { const p = PERIODOS_PLAN.find(x => x.id === a.periodo); return p?.desde ? { desde: p.desde, hasta: p.hasta } : { desde: a.desde, hasta: a.hasta } }

// §187: VARIOS BLOQUES en los ajustes. El bloque 1 son los campos de siempre (activo, donde, lista, velas, filtros y la estrategia de la
// pantalla) con a.peso (su %, 100 si no hay más); los demás, en a.bloques: [{ id, peso (%), estId, foto (la estrategia guardada con el plan;
// null si se eligió otra en la pantalla), activo, donde, lista, velas, filtros }]. Con varios bloques, el dinero ocioso (a.ocioso) es de la
// cuenta y a.dineroLibre ('tope' | 'prioridad') dice cómo se reparte el dinero libre entre bloques. Sin a.bloques (o vacío), el plan de siempre.
export const bloquesDe = (a) => Array.isArray(a?.bloques) ? a.bloques : []
export const hayBloques = (a) => bloquesDe(a).length > 0
// §279: un plan sin el bloque 1 de estrategia (a.sinBloque1: true): solo sus bloques 2, 3… (p. ej. un solo bloque «Con pesos» al 100 %).
// Cuántos bloques tiene el plan de verdad.
export const sinBloque1 = (a) => !!a?.sinBloque1 && bloquesDe(a).length > 0
export const cuantosBloques = (a) => (sinBloque1(a) ? 0 : 1) + bloquesDe(a).length
export const pesoDe = (pct) => (Number(pct) || 0) / 100
const pctDe = (peso) => Math.round(peso * 100 * 1e6) / 1e6
// La estrategia de un bloque extra: la guardada con el plan si sigue siendo la elegida; si no, la de ahora (estrategiaDe(id)).
export const estrategiaBloque = (b, estrategiaDe) => (b?.foto && String(b.foto.id) === String(b.estId) ? b.foto : estrategiaDe?.(b?.estId)) || null
const piezaDe = (id, b, estrategia, peso, ocioso, extra = {}) => ({ id, tipo: 'estrategia', estrategia: estrategia ? fotoDe(estrategia) : null, activo: b.activo, peso, ocioso, aportacionDentro: 'espera', apalancamiento: 1, velas: velasDelPlan(b, estrategia),
  ...(b.donde === 'lista' ? { donde: 'lista', lista: mergeLista(b.lista) } : {}), ...(filtrosDelPlan(b) ? { filtros: filtrosDelPlan(b) } : {}), ...extra })
// Un bloque extra nuevo («+ Añadir bloque»): de entrada, la estrategia y el valor del bloque 1 (así el plan se calcula ya; luego se cambian).
export const bloqueNuevo = (id, peso, activo = '', estId = '') => ({ id, peso, estId: String(estId ?? ''), foto: null, activo, donde: 'accion', lista: LISTA_DEFECTO, velas: null, filtros: null })
// §197: un bloque «Con pesos» en los ajustes: { id, peso (%), tipo: 'pesos', pesos: [{ simbolo, peso (%) }], volver: { cada, puntos },
// aportaciones, reglas? (se guardan tal cual; las edita la pantalla de reglas) }. Nuevo: en blanco (un activo sin elegir al 100 %), sin reglas.
export const esBloquePesos = (b) => b?.tipo === 'pesos'
export const PUNTOS_BANDA_DEFECTO = 10
// §318: con las reglas únicas (b.normas, formato del motor): una parte nueva, sin reglas.
export const bloquePesosNuevo = (id, peso) => ({ id, peso, tipo: 'pesos', pesos: [{ simbolo: '', peso: 100 }], aportaciones: 'ahora', normas: [] })
// La pieza del motor (lib/planes/pesos.js) de un bloque «Con pesos» de la pantalla: los % pasan a fracciones; «puntos», solo con «banda».
const piezaPesosDe = (b, peso) => Array.isArray(b.normas) ? ({ id: b.id, tipo: 'pesos', peso, pesos: (b.pesos || []).map(p => ({ simbolo: String(p.simbolo || '').trim().toUpperCase(), peso: (Number(p.peso) || 0) / 100 })),
  aportaciones: b.aportaciones || 'ahora', normas: normasMotor(b.normas) }) : ({ id: b.id, tipo: 'pesos', peso, pesos: (b.pesos || []).map(p => ({ simbolo: String(p.simbolo || '').trim().toUpperCase(), peso: (Number(p.peso) || 0) / 100 })),
  volver: { ...(b.volver?.cada === 'banda' ? { cada: 'banda', puntos: Number(b.volver.puntos) } : b.volver?.cada === 'condicion' ? { cada: 'condicion', filas: conY(b.volver.filas || []) } : { cada: b.volver?.cada || 'nunca' }), ...(b.volver?.soloTrasEscalon && b.escalones && b.volver?.cada !== 'nunca' ? { soloTrasEscalon: true } : {}) }, aportaciones: b.aportaciones || 'ahora',
  ...(Array.isArray(b.reglas) && b.reglas.length ? { reglas: b.reglas } : {}), ...(b.escalones ? { escalones: escalonesMotor(b.escalones) } : {}) })   // §307
// §307: los escalones de pantalla al motor: los símbolos en mayúsculas, sin espacios.
const mayus = (s) => String(s || '').trim().toUpperCase()
const escalonesMotor = (E) => ({ ...E, mide: { ...E.mide, quien: mayus(E.mide?.quien) }, pasos: (E.pasos || []).map(p => ({ ...p, pesos: (p.pesos || []).map(q => ({ ...q, simbolo: mayus(q.simbolo) })), ...(p.dar ? { dar: { ...p.dar, de: mayus(p.dar.de), activo: mayus(p.dar.activo) } } : {}) })), ...(E.confirma ? { confirma: { ...E.confirma, filas: conY(E.confirma.filas || []) } } : {}) })
// Y al revés (al abrir un plan guardado).
// §318: lo de antes (volver, reglas, escalones) se abre convertido en reglas únicas (lib/planes/normas.js normasDesdeViejo).
const bloquePesosDe = (p) => ({ id: p.id, peso: pctDe(p.peso), tipo: 'pesos', pesos: (p.pesos || []).map(x => ({ simbolo: x.simbolo, peso: pctDe(x.peso) })), aportaciones: p.aportaciones || 'ahora', normas: normasDePieza(p) })
// Lo que suman los pesos de un bloque «Con pesos» (en %).
export const sumaPesosBloque = (b) => Math.round((b?.pesos || []).reduce((s, p) => s + (Number(p.peso) || 0), 0) * 1e6) / 1e6
// Resumen de una línea: «80 % SPY + 20 % TQQQ» (+ « · 1 regla»). Sin símbolo elegido: «elige un activo».
export function resumenPesos(b) {
  const ps = (b?.pesos || []).map(p => `${numero(Number(p.peso) || 0, Number.isInteger(Number(p.peso)) ? 0 : 2)} % ${p.simbolo === 'LIQUIDEZ' ? 'liquidez' : (p.simbolo || '¿?')}`)
  if (Array.isArray(b?.normas)) { const t = cuentaNormas(b.normas); return `${ps.join(' + ') || 'sin activos'}${t ? ` · ${t}` : ''}` }   // §318
  const n = Array.isArray(b?.reglas) ? b.reglas.length : 0
  const e = b?.escalones?.pasos?.length || 0
  return `${ps.join(' + ') || 'sin activos'}${n ? ` · ${n === 1 ? '1 regla' : `${n} reglas`}` : ''}${e ? ` · ${e === 1 ? '1 escalón' : `${e} escalones`}` : ''}`   // §307
}
// Lo que suman los % de todos los bloques.
export const sumaPesos = (a) => Math.round(([...(sinBloque1(a) ? [] : [Number(a?.peso) || 0]), ...bloquesDe(a).map(b => Number(b.peso) || 0)].reduce((s, x) => s + x, 0)) * 1e6) / 1e6
// «+ Añadir bloque»: el nuevo se lleva la mitad del bloque más grande (con uno solo: 50 % y 50 %). §197: tipo 'pesos' = un bloque «Con pesos».
export function anadeBloque(a, estId, tipo = 'estrategia') {
  const bs = bloquesDe(a), id = idBloqueNuevo(a)
  // §279: sin el bloque 1, «Con una estrategia» lo vuelve a poner (con la mitad del bloque más grande); «Con pesos», uno más detrás.
  if (sinBloque1(a)) {
    const g = bs.reduce((m, b) => (Number(b.peso) || 0) > (Number(m.peso) || 0) ? b : m), mitad = Math.round((Number(g.peso) || 0) / 2 * 100) / 100, resto = Math.round(((Number(g.peso) || 0) - mitad) * 100) / 100
    const conMitad = bs.map(b => b.id === g.id ? { ...b, peso: resto } : b)
    if (tipo !== 'pesos') { const { sinBloque1: _s, ...x } = a; return { ...x, peso: mitad, bloques: conMitad } }
    return { ...a, dineroLibre: a.dineroLibre === 'prioridad' ? 'prioridad' : 'tope', bloques: [...conMitad, bloquePesosNuevo(id, mitad)] }
  }
  const nuevo = (peso) => tipo === 'pesos' ? bloquePesosNuevo(id, peso) : bloqueNuevo(id, peso, '', estId)
  if (!bs.length) return { ...a, peso: 50, dineroLibre: a.dineroLibre === 'prioridad' ? 'prioridad' : 'tope', bloques: [nuevo(50)] }
  const todos = [{ id: 'e', peso: Number(a.peso) || 0 }, ...bs.map(b => ({ id: b.id, peso: Number(b.peso) || 0 }))], g = todos.reduce((m, t) => t.peso > m.peso ? t : m)
  const mitad = Math.round(g.peso / 2 * 100) / 100, resto = Math.round((g.peso - mitad) * 100) / 100
  return { ...a, ...(g.id === 'e' ? { peso: resto } : {}), bloques: [...bs.map(b => b.id === g.id ? { ...b, peso: resto } : b), nuevo(mitad)] }
}
// Quitar un bloque extra: su % pasa al bloque 1. Sin bloques extra, los ajustes vuelven a ser los de un plan de un bloque.
export function quitaBloque(a, id) {
  const bs = bloquesDe(a), b = bs.find(x => x.id === id), quedan = bs.filter(x => x.id !== id)
  if (!b) return a
  // §279: sin el bloque 1, su % pasa al primero que queda (el último bloque no se puede quitar).
  if (sinBloque1(a)) { if (!quedan.length) return a; return { ...a, bloques: quedan.map((x, k) => k === 0 ? { ...x, peso: Math.round(((Number(x.peso) || 0) + (Number(b.peso) || 0)) * 1e6) / 1e6 } : x) } }
  if (quedan.length) return { ...a, peso: Math.round(((Number(a.peso) || 0) + (Number(b.peso) || 0)) * 1e6) / 1e6, bloques: quedan }
  const { peso: _p, bloques: _b, dineroLibre: _d, ...resto } = a
  return resto
}
// §279: quitar el bloque 1 (el de estrategia): su % pasa al primer bloque que queda. Hace falta al menos otro bloque.
export function quitaBloque1(a) {
  const bs = bloquesDe(a)
  if (!bs.length || sinBloque1(a)) return a
  return { ...a, sinBloque1: true, bloques: bs.map((x, k) => k === 0 ? { ...x, peso: Math.round(((Number(x.peso) || 0) + (Number(a.peso) || 0)) * 1e6) / 1e6 } : x) }
}
// «Repartir el resto»: los % en proporción para que sumen 100 (con 2 decimales; lo que sobre o falte por redondeo, al bloque 1).
export function repartirResto(a) {
  if (sinBloque1(a)) {   // §279: solo los bloques que hay
    const bs = bloquesDe(a), ps = bs.map(b => Number(b.peso) || 0), s = ps.reduce((t, x) => t + x, 0)
    const n = s > 0 ? ps.map(p => Math.round(p * 100 / s * 100) / 100) : ps.map(() => Math.round(100 / ps.length * 100) / 100)
    n[0] = Math.round((n[0] + 100 - n.reduce((t, x) => t + x, 0)) * 100) / 100
    return { ...a, bloques: bs.map((b, k) => ({ ...b, peso: n[k] })) }
  }
  const bs = bloquesDe(a), ps = [Number(a.peso) || 0, ...bs.map(b => Number(b.peso) || 0)], s = ps.reduce((t, x) => t + x, 0)
  const n = s > 0 ? ps.map(p => Math.round(p * 100 / s * 100) / 100) : ps.map(() => Math.round(100 / ps.length * 100) / 100)
  n[0] = Math.round((n[0] + 100 - n.reduce((t, x) => t + x, 0)) * 100) / 100
  return { ...a, peso: n[0], bloques: bs.map((b, k) => ({ ...b, peso: n[k + 1] })) }
}
// §283: el plan en una sola tarjeta «Cartera» con PARTES (boceto bocetos/plan-una-tarjeta.html). Por dentro, lo de siempre: la parte
// 1 con estrategia es el bloque 1 (los ajustes de a), y una parte «Buy&Hold» es un bloque «Con pesos». partesDe(a): las partes en orden,
// [{ id ('e' = el bloque 1), tipo ('estrategia' | 'pesos'), b }].
export const partesDe = (a) => [...(sinBloque1(a) ? [] : [{ id: 'e', tipo: 'estrategia', b: a }]), ...bloquesDe(a).map(b => ({ id: b.id, tipo: esBloquePesos(b) ? 'pesos' : 'estrategia', b }))]
// Cambiar cómo se invierte una parte (id de partesDe) a 'pesos' (Buy&Hold) o 'estrategia'. La parte 1 con estrategia es siempre el
// bloque 1: pasarla a Buy&Hold pone sinBloque1 (sus ajustes se quedan en a) y un bloque «Con pesos» delante; volver a estrategia la
// primera parte de un plan sin bloque 1 lo vuelve a poner. Las demás se cambian en su sitio, con su id y su %. previo: lo que tenía esa
// parte con el otro tipo (para recuperarlo al volver; su id solo si sigue libre). Una parte nueva Buy&Hold empieza con un activo vacío al 100 %.
export function cambiaTipoParte(a, id, tipo, estId = '', previo = null) {
  const ps = partesDe(a), k = ps.findIndex(p => p.id === id)
  if (k < 0 || ps[k].tipo === tipo) return a
  const libre = (x) => !!x && !['e', ...bloquesDe(a).map(b => b.id)].includes(x)
  const pesoParte = k === 0 && id === 'e' ? Number(a.peso) || 0 : Number(ps[k].b.peso) || 0
  if (id === 'e') {   // la parte 1 (bloque 1) a Buy&Hold
    const bs = bloquesDe(a), idN = previo && libre(previo.id) ? previo.id : idBloqueNuevo(a)
    const nuevo = { ...(previo && esBloquePesos(previo) ? previo : bloquePesosNuevo(idN, 0)), id: idN, peso: bs.length ? pesoParte : 100 }
    return { ...a, sinBloque1: true, ...(bs.length ? { dineroLibre: a.dineroLibre === 'prioridad' ? 'prioridad' : 'tope' } : {}), bloques: [nuevo, ...bs] }
  }
  if (k === 0 && sinBloque1(a) && tipo === 'estrategia') {   // la primera parte (Buy&Hold, sin bloque 1) vuelve a ser el bloque 1
    const { sinBloque1: _s, ...x } = a, quedan = bloquesDe(a).filter(b => b.id !== id)
    if (quedan.length) return { ...x, peso: pesoParte, bloques: quedan }
    const { peso: _p, bloques: _b, dineroLibre: _d, ...solo } = x
    return solo
  }
  const nuevo = tipo === 'pesos' ? { ...(previo && esBloquePesos(previo) ? previo : bloquePesosNuevo(id, 0)), id, peso: ps[k].b.peso }
    : { ...(previo && !esBloquePesos(previo) ? previo : bloqueNuevo(id, ps[k].b.peso, '', estId)), id, peso: ps[k].b.peso }
  return { ...a, bloques: bloquesDe(a).map(b => b.id === id ? nuevo : b) }
}
// §284: ¿hay alguna parte con estrategia? Solo entonces hay dinero ocioso (las partes Buy&Hold siempre están compradas).
export const hayParteEstrategia = (a) => partesDe(a).some(p => p.tipo === 'estrategia')
// §284: «Así se lee tu plan» (boceto, pestaña 1): una frase por parte (con sus euros del dinero inicial), las aportaciones y la venta del
// último día. nombreEst: el nombre de la estrategia del bloque 1; estrategiaDe(id): la de las demás; dondeDe(lista o ajustes): «AAPL»,
// «12 valores»… Devuelve { partes: [{ n, texto }], resto: [texto] }.
const NOMBRE_VOLVER = { mes: 'vuelve a los pesos cada mes', trimestre: 'vuelve a los pesos cada trimestre', anio: 'vuelve a los pesos cada año', condicion: 'vuelve a los pesos cada vez que su condición pasa a cumplirse' }
const listaY = (xs) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`
export const textoOcioso = (a) => {
  const s = a.ocioso === 'LIQUIDEZ' || !a.ocioso ? 'en liquidez' : a.ocioso === 'GLD' ? 'en oro (GLD)' : `en ${a.ocioso}`
  return a.ocioso !== 'LIQUIDEZ' && a.ociosoRegla ? `${s} cuando lo dice su regla` : s
}
export function lineasPlan(a, { nombreEst = null, estrategiaDe = null, dondeDe = (x) => x?.activo || '' } = {}) {
  const ps = partesDe(a), varias = ps.length > 1, cap = Number(a.capital) || 0
  const partes = ps.map((p, k) => {
    const pct = varias ? Number(p.b.peso) || 0 : 100, eur = cap * pct / 100, cab = `El ${numero(pct, pct % 1 ? 2 : 0)} % (${euros(eur, 0)})`
    if (p.tipo === 'pesos') {
      const act = (p.b.pesos || []).filter(x => x.simbolo).map(x => `${x.simbolo === 'LIQUIDEZ' ? 'liquidez' : x.simbolo} (${euros(eur * (Number(x.peso) || 0) / 100, 0)})`)
      if (Array.isArray(p.b.normas)) { const t = cuentaNormas(p.b.normas)   // §318
        return { n: k + 1, texto: act.length ? `${cab} compra el primer día ${listaY(act)} y ${t ? `cambia sus pesos con ${t} (las ves en «Así se lee» de la parte)` : (act.length > 1 ? 'los mantiene hasta el final' : 'lo mantiene hasta el final')}.` : `${cab} irá en Buy&Hold: elige qué compras.` } }
      const cada = p.b.volver?.cada || 'nunca', nR = (p.b.reglas || []).length, nE = p.b.escalones?.pasos?.length || 0
      const volver = cada === 'nunca' ? (act.length > 1 ? 'los mantiene hasta el final' : 'lo mantiene hasta el final') : cada === 'banda' ? `vuelve a los pesos si alguno se separa más de ${numero(Number(p.b.volver?.puntos) || 0, 0)} puntos` : NOMBRE_VOLVER[cada] || ''
      return { n: k + 1, texto: act.length ? `${cab} compra el primer día ${listaY(act)} y ${volver}${p.b.volver?.soloTrasEscalon && nE && cada !== 'nunca' ? ' (solo después de un escalón)' : ''}${nR ? `; además, ${nR === 1 ? '1 regla' : `${nR} reglas`} «si… entonces…»` : ''}${nE ? `; cuando ${p.b.escalones.mide?.quien === 'LIQUIDEZ' ? 'la liquidez' : p.b.escalones.mide?.quien} cae desde su máximo, cambia de pesos en ${nE === 1 ? '1 escalón' : `${nE} escalones`} (−${(p.b.escalones.pasos.map(x => numero(x.pct, x.pct % 1 ? 1 : 0))).join(' %, −')} %)` : ''}.` : `${cab} irá en Buy&Hold: elige qué compras.` }
    }
    const nombre = p.id === 'e' ? nombreEst : estrategiaBloque(p.b, estrategiaDe)?.name
    const donde = p.id === 'e' ? dondeDe(a) : dondeDe(p.b)
    return { n: k + 1, texto: nombre ? `${cab} opera «${nombre}» en ${donde}: compra y vende con sus señales; mientras no hay señal, el dinero espera ${textoOcioso(a)}.` : `${cab} irá con una estrategia: elígela.` }
  })
  const resto = []
  const ap = Number(a.aportacion) || 0
  if (ap > 0) {
    const sube = a.sube ? ` (y suben un ${numero(Number(a.subePct) || 0, 1)} % cada año)` : ''
    const destino = varias ? 'esperan en la cuenta y van a la parte que más se ha quedado atrás de su %'
      : ps[0]?.tipo === 'pesos' ? 'se compran como dice «El dinero que llega»'
      : a.aportacionDentro === 'compra' && a.donde !== 'lista' ? 'si hay una operación abierta, compran más acción; si no, esperan en el ocioso'
      : 'esperan en el ocioso hasta la siguiente compra'
    resto.push(`Cada mes llegan ${euros(ap, 0)}${sube}: ${destino}.`)
  }
  resto.push(`El último día se vende todo (con su comisión${a.impuestos === 'ES-ahorro' ? ' y los impuestos pendientes' : ''}) para medirlo de forma justa.`)
  return { partes, resto }
}
export const AYUDA_ASI_SE_LEE = 'Tu plan contado en palabras, con las cifras del dinero inicial: qué hace cada parte, qué pasa con tus aportaciones y cómo se mide al final. Si algo no dice lo que quieres, cámbialo a la izquierda. Ejemplo: con 10.000 € y una sola parte Buy&Hold con SPY 78 % y TQQQ 22 %, dice «El 100 % (10.000 €) compra el primer día SPY (7.800 €) y TQQQ (2.200 €) y los mantiene hasta el final».'
// §285: «Usar en un plan ▾» → «Añadir como parte a «X»»: el plan X abierto con una parte nueva «Con una estrategia» con esa estrategia
// (con la mitad de la parte más grande, como «+ Añadir otra parte»). e = { a, estId, version } del plan abierto; id = la estrategia.
// Si el plan ya la usa en alguna parte, null (solo se abre). Si no tiene parte 1 con estrategia (solo Buy&Hold), la nueva es la parte 1.
export function anadeParteEstrategia(e, id) {
  const s = String(id), a = e.a
  if (!sinBloque1(a) && String(e.estId) === s) return null
  if (bloquesDe(a).some(b => !esBloquePesos(b) && String(b.estId) === s)) return null
  if (sinBloque1(a)) return { ...e, a: anadeBloque(a, s, 'estrategia'), estId: s, version: 'actual' }
  return { ...e, a: anadeBloque(a, s, 'estrategia') }
}
export const AYUDA_PARTE = {
  tipo: '«📦 Buy&Hold»: compras uno o varios activos con su % y los mantienes (por defecto, el primer día y hasta el último). Ejemplo: una parte de 10.000 € con SPY 78 % y TQQQ 22 % compra 7.800 € de SPY y 2.200 € de TQQQ. Dentro puedes pedir que vuelva a los pesos cada cierto tiempo o poner reglas «si… entonces…». «⚙ Con una estrategia»: compra y vende con las señales de una de tus estrategias, en un valor o en una lista. Si cambias de una a otra y vuelves, recupera lo que tenía (mientras no salgas de la pantalla).',
}
// §187: los textos de los «?» de varios bloques (cada uno con su ejemplo con números).
export const AYUDA_BLOQUES = {
  anadir: 'Añade otra parte de tu dinero, que funciona a la vez que las demás. Empieza como «📦 Buy&Hold» (cámbiala arriba a «⚙ Con una estrategia» si quieres) y se lleva la mitad de la parte más grande (con una sola: 50 % y 50 %). Ejemplo: 10.000 € con una parte A al 60 % y una B al 40 %: A empieza con 6.000 € y B con 4.000 €. Si quieres comparar alternativas, eso son planes distintos («Comparar planes»), no partes.',
  parte: 'Qué parte de tu dinero va a esta parte del plan. Entre todas tienen que sumar 100 %. Ejemplo: con 10.000 € y esta parte al 60 %, empieza con 6.000 €.',
  dineroLibre: 'El dinero que queda libre (lo que sale de cada venta y tus aportaciones) espera en el dinero ocioso de la cuenta y se usa en la parte que lo necesita cuando le toca comprar. Si dos partes compran el mismo día, primero la que más se ha quedado atrás de su %. «Cada parte, como mucho hasta su %»: ninguna compra por encima de su % del dinero de ese día. Ejemplo: tienes 11.000 €; la parte A (60 %) puede llegar a 6.600 €: si ya tiene 6.000 € invertidos, solo compra 600 €. «Primero la que más se ha quedado atrás, sin tope»: una parte que da señal puede quedarse con todo el dinero libre y la otra, sin nada cuando le toque.',
  vender: 'Si una parte gana mucho, crece (por ejemplo, del 60 % al 70 %). «Nunca»: no se le vende nada; con tope, tampoco compra más hasta que vuelva a estar por debajo de su %, y el dinero de sus ventas va a la parte que más lo necesite. Así el reparto vuelve poco a poco sin pagar impuestos por vender. «Cada año» y «si se desvía N puntos» llegarán más adelante.',
  ocioso: 'Con varias partes hay UNA sola cuenta: el dinero que ninguna parte está usando espera en un solo sitio, el mismo para todas. Ejemplo: con el oro, si la parte 1 vende y la parte 2 no tiene señal, ese dinero compra oro hasta la próxima compra de cualquiera de las dos. Las partes Buy&Hold no lo usan: siempre están compradas.',
  quitar: 'Quita esta parte del plan: su % pasa a otra. Ejemplo: con A 60 % y B 40 %, al quitar B, A pasa al 100 %.',
  // §279
  quitar1: 'Quita la parte 1: su % pasa a la parte siguiente. Ejemplo: con la estrategia al 50 % y Buy&Hold de SPY al 50 %, al quitar la parte 1 queda el Buy&Hold de SPY al 100 %.',
  soloBloque: 'Con varias partes, la tabla añade una fila por parte: «Solo la parte 1 con todo tu dinero» es el mismo plan con una única parte, la 1, al 100 %, con tus mismas comisiones, impuestos, dinero ocioso y venta el último día. Si tu plan acaba por encima de todos, combinar las partes te ha dado algo; si no, mira la peor caída: combinar suele caer menos. Ejemplo: tu plan acaba en 15.650 € con −18,40 %; «Solo la parte 1» en 16.900 € con −24,10 % y «Solo la parte 2» en 13.800 € con −15,20 %: ganas algo menos que con el 1 solo, pero caes bastante menos.',
  todavia: 'Con varias partes, de momento, ni «Compra más acción» ni apalancamiento: las aportaciones esperan en el ocioso de la cuenta y van a la parte que más lo necesite.',
}
// §197: los «?» del bloque «Con pesos» (boceto bocetos/bloque-con-pesos.html, pestaña 1), cada uno con su ejemplo.
export const AYUDA_PESOS = {
  menu: '«Con una estrategia»: compra y vende cuando su estrategia da señal, en un valor o en varios. «Buy&Hold»: un reparto fijo entre símbolos (por ejemplo, 80 % SPY y 20 % TQQQ) que compra en cuanto le llega dinero, sin esperar señal. Ejemplo: con 10.000 € y una parte Buy&Hold al 40 % con 80/20, el primer día compra 3.200 € de SPY y 800 € de TQQQ.',
  bloque: 'Una parte Buy&Hold reparte su dinero entre varios símbolos con unos pesos fijos y no espera ninguna señal: compra en cuanto le llega dinero. Sus impuestos y comisiones son los de la cuenta. Ejemplo: tu dinero son 10.000 € y la parte es el 40 % → 4.000 €; con 80 % SPY + 20 % TQQQ compra 3.200 € de SPY y 800 € de TQQQ.',
  partida: 'Cómo se reparte el dinero de la parte el primer día. Cualquier símbolo con precios guardados (SPY, QQQ, TQQQ, GLD, un valor…) y «Liquidez» (efectivo de la parte: no rinde y no es el ocioso de la cuenta). Tienen que sumar 100 %; como mucho 10. Ejemplo: tu dinero son 10.000 € y la parte es el 40 % → 4.000 €; con 80 % SPY + 20 % TQQQ compra 3.200 € de SPY y 800 € de TQQQ (menos la comisión de cada orden).',
  volver: 'Con el tiempo los pesos se mueven (lo que sube pesa más). «Volver a los pesos» vende lo que sobra y compra lo que falta, solo dentro de esta parte (el reparto entre partes es otra cosa, del plan), el primer día de cada mes, trimestre o año, o el día siguiente a que algún peso se separe más de N puntos del suyo. No se hace una orden cuya comisión pase del 1 % de ella. Ejemplo: 4.000 € en 80/20; al cabo de un año, 3.360 € y 1.440 € (4.800 €, 70/30). Al volver a 80/20: 3.840 € y 960 € → se venden 480 € de TQQQ y se compran 480 € de SPY.',
  sinReglas: 'La fila «La parte N sin sus reglas» es tu MISMO plan con esa parte igual (sus pesos, su «volver a los pesos», el dinero que le llega) pero sin ninguna de sus reglas «si… entonces…». Responde a «¿mis reglas aportan algo?». Si tu plan acaba por encima, las reglas te han dado dinero; si acaba por debajo, te lo han quitado (mira también la peor caída: a veces una regla gana menos pero cae menos). Ejemplo: tu plan acaba en 70.700 € con −41,5 % y «La parte 2 sin sus reglas» en 68.200 € con −43,0 %: las reglas añadieron 2.500 € y 1,5 puntos menos de caída.',
  llega: 'Esta parte no espera señal: cuando la cuenta le pasa dinero (tus aportaciones o el dinero libre, si se ha quedado por debajo de su %), lo compra en ese momento. Aquí eliges cómo se reparte dentro. Ejemplo con 120 € y pesos de partida 80/20, cuando la parte va 70/30 (7.000 € y 3.000 €): «según los pesos de ahora» compra 84 € y 36 €; «según los de partida», 96 € y 24 €; «al que más se ha quedado atrás», los 120 € enteros al primero (con 10.120 € le tocan 8.096 € y tiene 7.000 €); «a la liquidez de la parte», los 120 € se quedan en efectivo de la parte.',
}
// §286: el «?» de «Volver a los pesos: Según una condición».
export const AYUDA_VOLVER_CONDICION = 'Vuelve a los pesos el día en que la condición PASA a cumplirse (se mira al cierre y se hace a la apertura siguiente), no todos los días que se cumple: así no hace órdenes cada día. Las condiciones salen del mismo catálogo que las estrategias, sobre cualquier símbolo, con velas diarias o semanales, y tienen que cumplirse todas. Ejemplo: SPY 78 % / TQQQ 22 % y «SPY cierra por encima de su EMA 200». El 1 de junio SPY cierra por encima tras meses por debajo → el 2 de junio se vende lo que sobra y se compra lo que falta para volver a 78/22. Mientras siga por encima, no hace nada; si baja y vuelve a subir, vuelve otra vez.'
// §287: el «?» y el tooltip de «Si alguno se separa» (pedido por Sergi: no se entendía qué son los puntos).
export const AYUDA_BANDA = 'Los puntos son puntos de porcentaje del PESO de cada activo dentro de la parte (no «un 10 % de uno respecto al otro»). Con 78 % SPY + 22 % TQQQ y 10 puntos: si TQQQ crece hasta pesar MÁS del 32 % (22 + 10) o cae a MENOS del 12 % (22 − 10) —o SPY pasa de 88 % o baja de 68 %—, al día siguiente vuelve a 78/22: vende lo que sobra del que ha crecido y con ese dinero compra del otro (no solo «recibe dinero el de abajo»: los dos vuelven a su peso). Ejemplo con números: la parte vale 10.000 € y TQQQ ha subido hasta 3.300 € (33 %) → vende 1.100 € de TQQQ y compra 1.100 € de SPY: 7.800 € y 2.200 €. Mientras ninguno se separe tanto, no hace nada (ni paga comisiones).'
export const VOLVER_OPCIONES = [['nunca', 'Nunca'], ['mes', 'Cada mes'], ['trimestre', 'Cada trimestre'], ['anio', 'Cada año'], ['banda', 'Si alguno se separa', null, 'Vuelve a los pesos cuando el peso de algún activo se aleja del suyo más de los puntos que pongas (p. ej., con 78/22 y 10 puntos: si TQQQ pasa de 32 % o baja de 12 %). Pulsa el «?» de al lado de los puntos para el ejemplo con números.'], ['condicion', 'Según una condición', null, 'Vuelve a los pesos el día en que se empieza a cumplir la condición que tú elijas del catálogo']]
export const LLEGA_OPCIONES = [['ahora', 'Según los pesos de ahora'], ['partida', 'Según los de partida'], ['atras', 'Al que más se ha quedado atrás'], ['liquidez', 'A la liquidez de la parte']]
// El id libre para un bloque nuevo (b2, b3…).
export const idBloqueNuevo = (a) => { const hay = new Set(['e', ...bloquesDe(a).map(b => b.id)]); let k = 2; while (hay.has(`b${k}`)) k++; return `b${k}` }

// El plan (formato 1) de unos ajustes y una estrategia de tarjetas (su foto, como la que congela el paso 2). Comisión sin mínimo ni
// horquilla; las aportaciones, mensuales (crecimientoAnual 0 si son fijas). §187: estrategiaDe(id): la estrategia de ahora de los bloques extra.
export function planDe(a, estrategia, nombre = null, estrategiaDe = null) {
  const extra = bloquesDe(a)
  // §204: la regla del ocioso, en la pieza (con varios bloques, en todas las de estrategia: el ocioso es de la cuenta). Sin regla, nada.
  const regla = ociosoReglaDelPlan(a), conRegla = regla ? { ociosoRegla: regla } : {}
  return {
    tipo: 'plan', formato: 1, calculo: 1, ...(nombre ? { nombre } : {}),
    dinero: { capitalInicial: Number(a.capital) || 0, aportaciones: Number(a.aportacion) > 0 ? { importe: Number(a.aportacion), frecuencia: 'mensual', crecimientoAnual: a.sube ? Number(a.subePct) || 0 : 0 } : { frecuencia: 'ninguna' }, extraordinarias: [] },
    // §279: sin el bloque 1, solo los demás (con uno solo, todo el dinero en él).
    piezas: sinBloque1(a) ? extra.map(b => { const p = extra.length === 1 ? 1 : pesoDe(b.peso); return esBloquePesos(b) ? piezaPesosDe(b, p) : piezaDe(b.id, b, estrategiaBloque(b, estrategiaDe), p, a.ocioso, conRegla) })
      : !extra.length ? [{ id: 'e', tipo: 'estrategia', estrategia: fotoDe(estrategia), activo: a.activo, peso: 1, ocioso: a.ocioso, aportacionDentro: a.aportacionDentro, apalancamiento: a.apalancamiento, velas: velasDelPlan(a, estrategia), ...(a.donde === 'lista' ? { donde: 'lista', lista: mergeLista(a.lista) } : {}), ...(filtrosDelPlan(a) ? { filtros: filtrosDelPlan(a) } : {}), ...conRegla }]
      : [piezaDe('e', a, estrategia, pesoDe(a.peso), a.ocioso, conRegla), ...extra.map(b => esBloquePesos(b) ? piezaPesosDe(b, pesoDe(b.peso)) : piezaDe(b.id, b, estrategiaBloque(b, estrategiaDe), pesoDe(b.peso), a.ocioso, conRegla))],
    reparto: { aportacionesA: 'pesos', rebalanceo: { calendario: 'nunca', banda: null }, ...(cuantosBloques(a) > 1 ? { dineroLibre: a.dineroLibre === 'prioridad' ? 'prioridad' : 'tope' } : {}) },
    impuestos: { regimen: a.impuestos, reglaDosMeses: true },
    costes: costesDe(a),
    periodo: fechasDe(a),
  }
}
// Los costes del plan: sin horquilla; null si no hay comisión.
export function costesDe(a) {
  const tipo = a.comisionTipo || 'pct', pc = tipo === 'fija' ? 0 : Number(a.comision) || 0, min = tipo === 'fija' ? Number(a.comisionFija) || 0 : tipo === 'pctMin' ? Number(a.comisionMin) || 0 : 0
  return pc > 0 || min > 0 ? { comisionPct: pc, comisionMinEur: min, horquillaPct: { QQQ: 0, ETF: 0, SPY: 0 } } : null
}
const comisionDe = (c) => !c ? { comisionTipo: 'pct', comision: 0 } : !(c.comisionPct > 0) && c.comisionMinEur > 0 ? { comisionTipo: 'fija', comision: AJUSTES_PLAN.comision, comisionFija: c.comisionMinEur }
  : c.comisionMinEur > 0 ? { comisionTipo: 'pctMin', comision: c.comisionPct, comisionMin: c.comisionMinEur } : { comisionTipo: 'pct', comision: c.comisionPct }
// V9.1149: con 3 decimales si los tiene (0,185 € no se ve como «0,19 €»); si no, con 2, como siempre.
const num23 = (v) => numero(v, Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? 2 : 3)
export const textoComision = (a) => { const t = a.comisionTipo || 'pct'
  return t === 'fija' ? `${num23(Number(a.comisionFija))} € fijos por orden` : t === 'pctMin' ? `${num23(Number(a.comision))} % con mínimo de ${num23(Number(a.comisionMin))} € por orden` : `${num23(Number(a.comision))} % por orden` }
// §189: «Tu dinero» plegado en una línea. conOcioso: con varios bloques el ocioso es de la cuenta y va aquí.
// Ej.: «10.000 € · + 300 €/mes · 2016–2025 · impuestos de España · 0,185 € fijos por orden · ocioso en oro (GLD)».
export function resumenDinero(a, conOcioso = false) {
  const p = PERIODOS_PLAN.find(x => x.id === a.periodo), f = fechasDe(a)
  const ap = Number(a.aportacion) > 0 ? `+ ${euros(Number(a.aportacion), 0)}/mes${a.sube ? ` (sube ${numero(Number(a.subePct) || 0, 1)} % al año)` : ''}` : 'sin aportación'
  const oc = a.ocioso === 'LIQUIDEZ' ? 'ocioso en liquidez' : `ocioso en ${(OCIOSOS_FIJOS.find(([k]) => k === a.ocioso)?.[1] || a.ocioso).replace(/^Oro/, 'oro')}`
  return [euros(Number(a.capital) || 0, 0), ap, p?.desde ? p.nombre.replace(/^Solo /, '') : `${fechaCorta(f.desde)} → ${fechaCorta(f.hasta)}`,
    a.impuestos === 'ES-ahorro' ? 'impuestos de España' : 'sin impuestos', textoComision(a), ...(conOcioso ? [oc] : [])].join(' · ')
}
// Los ajustes de un plan guardado (el inverso de planDe).
export function ajustesDe(plan0) {
  const plan = comoMotor(plan0)   // §335
  // §279: un plan sin bloque de estrategia: los ajustes del bloque 1 son los de siempre (no se usan) y sinBloque1.
  const x0 = plan.piezas.find(p => p.tipo === 'estrategia'), sin1 = !x0 && plan.piezas.some(p => p.tipo === 'pesos')
  const x = x0 || { activo: AJUSTES_PLAN.activo, ocioso: 'LIQUIDEZ', peso: 0 }, ap = plan.dinero.aportaciones || {}, f = plan.periodo
  const otros = plan.piezas.filter(p => (p.tipo === 'estrategia' || p.tipo === 'pesos') && p !== x)   // §187: los bloques 2, 3… (§197: también «Con pesos»)
  const p = PERIODOS_PLAN.find(q => q.desde === f.desde && q.hasta === f.hasta)
  return { activo: x.activo, periodo: p ? p.id : 'otras', desde: f.desde, hasta: f.hasta, capital: plan.dinero.capitalInicial, aportacion: ap.frecuencia === 'mensual' ? ap.importe : 0,
    sube: ap.crecimientoAnual > 0, subePct: ap.crecimientoAnual > 0 ? ap.crecimientoAnual : SUBIDA_DEFECTO, ocioso: x.ocioso, aportacionDentro: x.aportacionDentro || 'espera',
    apalancamiento: x.apalancamiento || 1, impuestos: plan.impuestos.regimen, comision: AJUSTES_PLAN.comision, comisionTipo: 'pct', comisionFija: AJUSTES_PLAN.comisionFija, comisionMin: AJUSTES_PLAN.comisionMin, ...comisionDe(plan.costes),
    donde: x.donde === 'lista' ? 'lista' : 'accion', lista: x.donde === 'lista' ? mergeLista(x.lista) : LISTA_DEFECTO,
    velas: velasDeAjuste(x), filtros: filtrosDelPlan({ filtros: x.filtros }), ...(x.ociosoRegla ? { ociosoRegla: { filas: x.ociosoRegla.filas, siNo: x.ociosoRegla.siNo } } : {}),
    ...(sin1 ? { sinBloque1: true } : {}),
    ...(otros.length ? { peso: pctDe(x.peso), dineroLibre: plan.reparto?.dineroLibre === 'prioridad' ? 'prioridad' : 'tope', aportacionDentro: 'espera', apalancamiento: 1,
      bloques: otros.map(p => p.tipo === 'pesos' ? bloquePesosDe(p) : ({ id: p.id, peso: pctDe(p.peso), estId: String(p.estrategia?.id ?? ''), foto: p.estrategia || null, activo: p.activo, donde: p.donde === 'lista' ? 'lista' : 'accion',
        lista: p.donde === 'lista' ? mergeLista(p.lista) : LISTA_DEFECTO, velas: velasDeAjuste(p), filtros: filtrosDelPlan({ filtros: p.filtros }) })) } : {}) }
}
// Las velas de una pieza en los ajustes: null si son las de su estrategia.
const velasDeAjuste = (x) => { const v = x.velas === 'semanales' ? 'semanales' : 'diarias'; return v === velasDeEstrategia(x.estrategia) ? null : v }

// ── La prueba del paso 2 ──
// pruebas: las de listarPruebas (lib/pruebaAzar.js), con su foto; regla: la de la estrategia de ahora (reglaDeFoto; §64: cambiarle el nombre o la descripción no la deja sin prueba).
// 'pasa' si alguna con esa regla pasa; 'noPasa' si las hay con esa regla y ninguna pasa; 'sinPrueba' si no hay ninguna con esa regla. fila: la que se explica en el «?»
// (la que pasa o, si no, la más reciente con esa regla).
export const reglaDe = (estrategia) => reglaDeFoto(fotoDe(estrategia))
export function estadoPrueba(pruebas, regla) {
  if (!pruebas || !regla) return null
  const mias = pruebas.filter(p => reglaDeFoto(p.estrategia_foto) === regla), conResultado = mias.filter(p => p.resultado)
  const pasa = conResultado.find(p => p.resultado.veredicto === 'pasa')
  if (pasa) return { clave: 'pasa', fila: pasa }
  if (conResultado.length) return { clave: 'noPasa', fila: conResultado[0] }
  return { clave: 'sinPrueba', fila: null }
}
// §54: cortos, en la línea bajo las pestañas; el detalle, tras «?» (ayudaPrueba). §96 (decisión de Sergi, 07/11: el plan no tiene aval
// propio): la misma línea con «Una acción» y con «Una lista», solo informativa: la prueba del paso 2 de la estrategia y en qué valor.
export const avisoPrueba = (estado) => estado.clave === 'sinPrueba' ? 'Estrategia: sin prueba del paso 2'
  : `Estrategia: prueba del paso 2 ${estado.clave === 'pasa' ? '✓ Pasa' : '✕ No pasa'}${estado.fila?.valor ? ` (${estado.fila.valor})` : ''}`
// §49: al lado de cada estrategia del desplegable, entre paréntesis.
export const ETIQUETA_PRUEBA = { pasa: 'pasa el azar', noPasa: 'no pasa', sinPrueba: 'sin prueba' }
// pruebas: las de TODAS las estrategias (con estrategia_id). { id: 'pasa' | 'noPasa' | 'sinPrueba' }.
export const estadosPrueba = (estrategias, pruebas) => !pruebas ? {}
  : Object.fromEntries(estrategias.map(s => [s.id, estadoPrueba(pruebas.filter(p => String(p.estrategia_id) === String(s.id)), reglaDe(s))?.clave]).filter(x => x[1]))
export const SIN_OCIOSO = 'Con el dinero ocioso en liquidez no hay nada que comparar: elige QQQ, oro u otro símbolo para ver si te protege en las caídas'
// El «?» de «Peor caída» con las fechas de este plan (la de % y la de €, que pueden ser caídas distintas).
export const ayudaCaida = (s) => `${AYUDA_PLAN.caida} En este plan, en %: del pico del ${fechaCorta(s.caidaPctPico)} al valle del ${fechaCorta(s.caidaPctValle)}; en €: del ${fechaCorta(s.caidaEurosPico)} al ${fechaCorta(s.caidaEurosValle)}${s.caidaEurosValle === s.caidaPctValle ? '' : ' (la mayor caída en euros puede ser otra, porque las aportaciones la cambian)'}.`
export const AYUDA_COMISION = {
  pct: 'Un % de lo que mueves en cada compra y en cada venta, sin mínimo. Ejemplo: con 0,1 %, comprar 10.000 € cuesta 10 € y comprar 300 €, 0,30 €.',
  fija: 'Los mismos euros en CADA orden, mueva lo que mueva: se cobran al comprar y otra vez al vender. Ejemplo: con 2 €, comprar 10.000 € cuesta 2 € y venderlos después, otros 2 €: 4 € la operación completa. Si tu bróker cobra solo al comprar, pon la mitad: con 0,37 € por compra y 0 € por venta, pon 0,185 € (0,185 € al comprar + 0,185 € al vender = 0,37 €).',
  pctMin: 'Un % de lo que mueves, pero nunca menos del mínimo. Ejemplo: con 0,1 % y mínimo de 1 €, comprar 10.000 € cuesta 10 € y comprar 300 € cuesta 1 € (el 0,1 % serían 0,30 €).',
}
export const AVISO_A_MANO = 'Acción elegida a mano'
export const AVISO_NO_EXISTE = 'Ese plan ya no existe: se ha borrado.'

// ── Formato ──
const miles = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
export function numero(x, d = 2) {
  if (x == null || !Number.isFinite(x)) return '—'
  const r = Math.abs(x).toFixed(d), [e, f] = r.split('.'), neg = x < 0 && Number(r) !== 0
  return `${neg ? '−' : ''}${miles(e)}${f ? `,${f}` : ''}`
}
export const euros = (x, d = 2) => x == null || !Number.isFinite(x) ? '—' : `${numero(x, d)} €`
export const pct = (fr, d = 2) => fr == null || !Number.isFinite(fr) ? '—' : `${numero(fr * 100, d)} %`
export const puntos = (fr) => fr == null || !Number.isFinite(fr) ? '—' : `${fr > 0 ? '+' : ''}${numero(fr * 100, 2)} puntos`
export const fechaCorta = (d) => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—'
// §50: el texto de un campo de número de la pantalla, con coma decimal y sin puntos de miles (10000, 0,1, 0,36): lo que se escribe se lee
// con numeroEs (lib/utils.js), que acepta «0,1» y «0.1». Vacío o sin número: ''.
export const textoCampo = (v) => v === '' || v == null || !Number.isFinite(Number(v)) ? '' : Number(v).toLocaleString('es-ES', { useGrouping: false, maximumFractionDigits: 10 })
// §56: un campo de euros fuera de foco: con punto de miles (10.000; 1.234,5). Con foco, textoCampo: el punto tecleado es coma decimal.
export const textoEuros = (v) => { const [e, d] = textoCampo(v).split(','); return e ? `${miles(e)}${d != null ? `,${d}` : ''}` : '' }
// §51: lo que se teclea en esos campos: todo punto se ve al momento como coma (no hay puntos de miles; misma longitud, el cursor no se mueve).
export const conComa = (t) => String(t).replace(/\./g, ',')
// §50: la línea gris del final del desplegable «Estrategia» (n: cuántas estrategias de código tiene la persona).
export const textoCodigo = (n) => `Las estrategias de código (${n}) no se pueden usar aquí: rehazlas en tarjetas.`

// El texto del «?» del aviso de la prueba: las cifras de la prueba (gana al X % de las copias en cada periodo).
export function ayudaPrueba(estado, resultado) {
  const R = 'Para pasar, tiene que ganar al 95 % de las copias que compran en fechas al azar en 2016–2020 y en 2021–2025 (paso 2). Aquí es solo un dato: no bloquea nada y el plan se calcula igual. La prueba es de la estrategia en un valor (el que va entre paréntesis), no de este plan ni de su lista: los planes no tienen prueba propia.'
  if (!estado) return `Leyendo las pruebas de esta estrategia… ${R}`
  if (estado.clave === 'sinPrueba') return `Esta versión de la estrategia no se ha probado contra el azar en el paso 2. ${R} Sin esa prueba, no se sabe si sus compras aportan algo o si fue suerte (o que el mercado subía). Ejemplo: si gana a 960 de 1.000 copias en los dos periodos (96 %), pasa.`
  const f = estado.fila, ps = resultado?.periodos || []
  const cifras = ps.length ? `gana al ${ps.map(p => `${numero(p.percentil, 1)} % de las copias en ${p.nombre}`).join(' y al ')}` : 'sus cifras se están leyendo'
  return `Prueba del ${fechaCorta(f.creada_en)} en ${f.valor} (velas ${f.velas}): ${cifras}. ${R}${estado.clave === 'noPasa' ? ' Como no pasa, una curva bonita aquí puede ser solo suerte.' : ''}`
}

// ── Las cifras de la respuesta de /api/plan ──
// El CAGR (por VL) de un tramo [desde, hasta] de la serie del plan, o null si el periodo del plan no lo cubre entero. Empieza en el
// VL 1 de la apertura del primer día si el tramo empieza con el plan; si no, en el último cierre antes del tramo.
export function cagrTramo(fechas, vl, periodo, tramo) {
  if (!(periodo.desde <= tramo.desde && periodo.hasta >= tramo.hasta) || !fechas?.length) return null
  const k0 = fechas.findIndex(f => f >= tramo.desde), k1 = fechas.reduce((m, f, k) => f <= tramo.hasta ? k : m, -1)
  if (k0 < 0 || k1 <= k0) return null
  const ini = k0 === 0 ? { date: fechas[0], vl: 1 } : { date: fechas[k0 - 1], vl: vl[k0 - 1] }
  return twrAnual([ini, { date: fechas[k1], vl: vl[k1] }])
}
const ORDEN_ALTERNATIVAS = ['OCIOSO_SIEMPRE', 'OCIOSO_LIQUIDEZ', 'ACTIVO', 'VISTA_PRIMER', 'QQQ', 'SPY']   // §204: OCIOSO_SIEMPRE, solo con la regla del ocioso
export const NOMBRE_BH_LISTA = 'Buy&Hold de la lista (a partes iguales)'
// §50: los nombres de las filas en la pantalla (el motor guarda los suyos, «Lo mismo a QQQ (comprar y mantener)»…; las cifras, las mismas).
export const TITULO_ALTERNATIVAS = 'Sin estrategia: el mismo dinero en…'
// §95: sin activo (con una lista), ACTIVO es comprar y mantener la lista a partes iguales.
export const nombreAlternativa = (id, activo, nombreMotor) => ({ ACTIVO: activo ? `Buy&Hold ${activo}` : String(nombreMotor || '').startsWith('Buy&Hold de la vista') ? nombreMotor : NOMBRE_BH_LISTA, QQQ: 'Buy&Hold QQQ', SPY: 'Buy&Hold S&P 500 (SPY)' })[id] || nombreMotor
// §50: el importe final de cada línea del gráfico, el mismo de la tabla (tras vender todo y pagar impuestos y comisiones).
export const finalesDe = (c) => { const f = (id) => c.alternativas.find(x => x.id === id)?.final
  return { plan: f('PLAN'), activo: f('ACTIVO'), primerDia: f('VISTA_PRIMER'), spy: f('SPY'), qqq: f('QQQ'), ociosoLiquidez: f('OCIOSO_LIQUIDEZ'), aportado: c.seis.aportado } }
// §57: qué líneas se ven en el gráfico por defecto (Tu plan, siempre) y dónde se recuerda en este navegador.
export const LINEAS_DEFECTO = Object.freeze({ activo: true, primerDia: true, spy: false, qqq: false, ociosoLiquidez: true, aportado: true, ev_volver: true, ev_regla: true, ev_impuesto: false, ev_compra: false, ev_venta: false })
export const CLAVE_LINEAS = 'builder_paso3_lineas'
// §315: la caída de cada día desde el máximo anterior (fracción, ≤ 0), sobre el valor de una participación (vl, que empieza en 1): así
// las aportaciones no tapan la caída. Su mínimo es la «Peor caída» de arriba (caidaMaxima de lib/planes/medidas.js, con el mismo 1 delante).
export function serieCaidas(vl) {
  if (!vl?.length) return null
  let pico = 1
  return vl.map(v => { if (!(v > 0)) return null; if (v > pico) pico = v; return v / pico - 1 })
}
// §315: qué enseña la franja de debajo del gráfico: 'caidas' (por defecto) o 'ocioso'. Se recuerda en este navegador.
export const CLAVE_FRANJA = 'builder_plan_franja'
// §57: la parte del tiempo fuera de la acción (velas con 0 en la franja `dentro`, sobre las del periodo). Con el ocioso en liquidez, igual.
export const parteOciosa = (dentro) => dentro?.length ? dentro.filter(d => !d).length / dentro.length : null
// §93: con una lista, `dentro` es la parte del dinero en valores cada día (de 0 a 1): la parte en el ocioso, de media.
export const parteOciosaLista = (dentro) => dentro?.length ? dentro.reduce((s, d) => s + (1 - d), 0) / dentro.length : null
// §57: la tabla «Año a año». La rentabilidad, por tiempo (el VL, como el CAGR): las aportaciones no cuentan como ganancia. El primer año sale del VL 1 de la apertura; cada otro, del último VL del año anterior.
// El último año incluye la venta final (norma de cierre, §53): su último VL es el de después de vender, netoPlan = lo que queda tras vender / el patrimonio de ese día. Por eso el producto de (1 + cada año) = (1 + CAGR)^años.
// Las caídas: de pico a valle dentro del año, desde el VL con el que empieza, y sin la venta final (es un coste, no una caída del precio; así no contradicen a «Peor caída»).
// §346: otros = { clave: { vl, neto } } (los Buy&Hold de QQQ y SPY…): la rentabilidad de cada año de cada uno, en x.bh[clave] (misma cuenta).
export function anioAnio({ fechas, vl, vlActivo = null, dentro = [], netoPlan = 1, netoActivo = 1, lista = false, otros = {} }) {
  const ociosa = lista ? parteOciosaLista : parteOciosa
  const out = [], n = fechas.length
  const caidaDesde = (s, ini, k, h) => { let pico = ini, peor = 0; for (let i = k; i <= h; i++) { if (s[i] > pico) pico = s[i]; if (pico > 0 && s[i] / pico - 1 < peor) peor = s[i] / pico - 1 } return peor }
  const rent = (s, k, h, neto) => { const ini = k ? s[k - 1] : 1, fin = s[h] * (h === n - 1 ? neto : 1); return ini > 0 ? fin / ini - 1 : null }
  for (let k = 0, h; k < n; k = h + 1) {
    const anio = fechas[k].slice(0, 4)
    h = k; while (h + 1 < n && fechas[h + 1].slice(0, 4) === anio) h++
    const bh = Object.fromEntries(Object.entries(otros).filter(([, o]) => o?.vl?.length).map(([c, o]) => [c, rent(o.vl, k, h, o.neto ?? 1)]))
    out.push({ anio, bh, plan: rent(vl, k, h, netoPlan), activo: vlActivo ? rent(vlActivo, k, h, netoActivo) : null, caidaPlan: caidaDesde(vl, k ? vl[k - 1] : 1, k, h), caidaActivo: vlActivo ? caidaDesde(vlActivo, k ? vlActivo[k - 1] : 1, k, h) : null, enOcioso: ociosa(dentro.slice(k, h + 1)) })
  }
  return out
}
// §53: el último punto de una línea es lo que queda tras vender todo ese día (comisión e impuestos): el mismo importe de su etiqueta y de la tabla.
export const conCierre = (serie, final) => serie?.length && Number.isFinite(final) ? [...serie.slice(0, -1), final] : serie
const netoDe = (neto, patrimonio) => patrimonio > 0 && Number.isFinite(neto) ? neto / patrimonio : 1
// §278: una fila de la tabla de alternativas con las medidas de un cálculo (la del plan con un filtro de la vista al revés).
export const filaDeMedidas = (id, nombre, mm, ordenes) => ({ id, nombre, final: mm.valorNeto, twr: mm.twrNeto, tir: mm.tir, caida: mm.caida.caida, impuestos: mm.impuestosPagados, costes: mm.costesPagados, ordenes })
// respuesta: la de /api/plan con curvas: true. Devuelve todo lo que pinta la columna derecha.
// §288: los EVENTOS del gráfico «Cómo crece tu dinero» (boceto bocetos/eventos-grafico.html, opción A): [{ i (día en fechas), tipo, titulo,
// texto }]. Tipos: 'volver' (una parte Buy&Hold vuelve a sus pesos: calendario, separación o condición), 'regla' (una regla actúa o acaba),
// 'impuesto' (los de julio), 'compra' / 'venta' (operaciones de las partes con estrategia; no el ocioso ni el Buy&Hold).
export const TIPOS_EVENTO = Object.freeze([['volver', 'Vuelve a los pesos'], ['regla', 'Reglas'], ['impuesto', 'Impuestos de julio'], ['compra', 'Compras'], ['venta', 'Ventas']])
const MOTIVO_VOLVER = { mes: 'Primer día del mes', trimestre: 'Primer día del trimestre', anio: 'Primer día del año', condicion: 'Su condición pasó a cumplirse' }
export function eventosPlan(ej, plan, fechas) {
  const idx = new Map(fechas.map((f, i) => [f, i])), out = []
  const partes = (plan?.piezas || []).filter(p => p.tipo === 'estrategia' || p.tipo === 'pesos'), varias = partes.length > 1
  const pref = (id) => { const k = partes.findIndex(p => p.id === id); return varias && k >= 0 ? `Parte ${k + 1} · ` : '' }
  const sim = (s) => s === 'LIQUIDEZ' ? 'liquidez' : s
  const lista = (o) => Object.entries(o || {}).filter(([, x]) => x > 0.005).map(([s, x]) => `${euros(x, 0)} de ${sim(s)}`).join(' y ') || 'nada'
  const pon = (fecha, tipo, titulo, texto) => { const i = idx.get(fecha); if (i != null) out.push({ i, tipo, titulo, texto }) }
  for (const [id, vs] of Object.entries(ej?.volveres || {})) {
    const pz = partes.find(p => p.id === id)
    for (const v of vs || []) pon(v.fecha, 'volver', `${pref(id)}Vuelve a los pesos`, `${v.motivo === 'banda' ? `Un peso se separó más de ${numero(Number(pz?.volver?.puntos) || 0, 0)} puntos del suyo` : MOTIVO_VOLVER[v.motivo] || 'Vuelve a sus pesos'}: vende ${lista(v.vende)} y compra ${lista(v.compra)}.`)
  }
  for (const [id, r] of Object.entries(ej?.pesos || {})) for (const h of r?.historial || [])
    pon(h.actua, 'regla', `${pref(id)}Regla ${h.regla} · ${h.que === 'partida' ? 'acaba' : 'actúa'}`, h.que === 'partida' ? `Vuelve a los pesos de partida; mueve ${euros(h.movido || 0, 0)}.` : `Se cumplió el ${fechaCorta(h.cumple)}; mueve ${euros(h.movido || 0, 0)}.`)
  // §319: las reglas únicas (ej.pesos[id].normas.historial): cuándo actuó cada una y cuándo acabó.
  for (const [id, r] of Object.entries(ej?.pesos || {})) {
    const ns = partes.find(p => p.id === id)?.normas || []
    for (const h of r?.normas?.historial || []) {
      if (!h.actua) continue
      const o = r.normas.origen?.[(h.norma || 1) - 1] || { norma: h.norma || 1 }, k = o.norma - 1, nom = (ns.length ? nombreNorma(ns, k) : `Regla ${k + 1}`) + (o.escalon ? ` · escalón ${o.escalon}` : '')   // §321
      const hz = o.escalon && ns[k]?.hace?.tipo === 'escalones' ? ns[k].hace.pasos?.[o.escalon - 1]?.hace : ns[k]?.hace
      const texto = h.que === 'acaba' ? 'Acaba: vuelve a los pesos.' : h.que === 'dar' ? `Se cumplió el ${fechaCorta(h.cumple)}; da ${euros(h.apartado || 0, 0)} a «${hz?.estrategia?.name || 'su estrategia'}» en ${h.activo}.`
        : `Se cumplió el ${fechaCorta(h.cumple)}; ${textoHace(hz)}; mueve ${euros(h.movido || 0, 0)}.`
      pon(h.actua, 'regla', `${pref(id)}${nom} · ${h.que === 'acaba' ? 'acaba' : 'actúa'}`, texto)
    }
  }
  for (const m of ej?.libro?.movimientos || []) {
    if (m.tipo === 'impuesto') pon(m.fecha, 'impuesto', 'Impuestos', `Paga ${euros(m.importe, 0)} a Hacienda (la declaración del año anterior).`)
    // §289: el del cierre final (pedido por Sergi): el último día se vende todo para medir el plan y se pagan los pendientes y las ganancias sin vender.
    if (m.tipo === 'impuestoFinal') pon(m.fecha, 'impuesto', 'Impuestos del cierre final', `Último día: se vende todo para medir el plan de forma justa y paga ${euros(m.importe, 0)} a Hacienda (lo que quedaba pendiente y las ganancias que aún no se habían vendido).`)
  }
  const conEstrategia = new Map(partes.filter(p => p.tipo === 'estrategia').map(p => [p.id, p]))
  for (const o of ej?.libro?.operaciones || []) {
    const pz = conEstrategia.get(o.pieza)
    if (!pz || o.simbolo === pz.ocioso) continue
    pon(o.entryDate, 'compra', `${pref(o.pieza)}Compra ${o.simbolo}`, `Compra ${o.simbolo} a ${numero(o.entryPrice, 2)}.`)
    if (o.exitDate) pon(o.exitDate, 'venta', `${pref(o.pieza)}Venta ${o.simbolo}`, `Vende ${o.simbolo} a ${numero(o.exitPrice, 2)}: ${(o.resultado || 0) >= 0 ? 'gana' : 'pierde'} ${euros(Math.abs(o.resultado || 0), 0)}${o.compras > 0 ? ` (${pct((o.resultado || 0) / o.compras, 1)})` : ''}.`)
  }
  return out.sort((a, b) => a.i - b.i)
}
export function cifrasPlan(respuesta, plan0) {
  const plan = comoMotor(plan0)   // §335
  const ev = respuesta.evaluacion, m = ev.plan.medidas, ej = ev.plan.ejecucion
  // §187: con varios bloques, la parte del dinero en valores cada día es la suma de la de cada bloque (como con una lista, de 0 a 1), las
  // operaciones, las de todos, y sin «caídas frente al ocioso» (son de una estrategia en un valor).
  // §197: los bloques «Con pesos» cuentan como bloques (su parte del dinero cada día, ej.bloquesPesos; sin operaciones de estrategia).
  const ests = [...Object.values(ej.estrategias || {}), ...Object.values(ej.bloquesPesos || {})], varios = ests.length > 1
  // §347: con la cartera (formato 2) la pieza no se llama «e»: la única estrategia, se llame como se llame.
  const est = !varios ? Object.values(ej.estrategias || {})[0] || {} : { lista: true, dentro: (ests[0].dentro || []).map((_, k) => ests.reduce((s, x) => s + (x.dentro?.[k] || 0), 0)), operaciones: ests.flatMap(x => x.operaciones || []) }
  const fechas = ej.serie.map(p => p.date), vl = ej.serie.map(p => p.vl)
  const refs = Object.fromEntries(ev.referencias.map(r => [r.id, r]))
  const curvas = respuesta.curvas || {}
  // §51: las órdenes de cada fila, las de su ejecución (§52: con o sin comisión, y con la venta final).
  // NORMA DE CIERRE (docs/builder.md, §53): todo se mide como si se vendiera todo el último día. El CAGR de cada fila, el TWR NETO (tras comisión e impuestos de esa venta).
  const fila = filaDeMedidas
  const activo = plan.piezas.find(p => p.tipo === 'estrategia')?.activo
  // §190: con varios bloques, detrás de «Tu plan», cada bloque solo con todo tu dinero (bloque = su número, para su color).
  const soloBloques = ev.referencias.filter(r => r.id.startsWith('BLOQUE_')).map((r, k) => ({ ...fila(r.id, r.nombre, r.medidas, respuesta.ordenesReferencias?.[r.id]), bloque: k + 1 }))
  // §200: de cada bloque «Con pesos» con reglas, el mismo plan con ese bloque sin sus reglas (con el color de su bloque).
  const sinReglas = ev.referencias.filter(r => r.id.startsWith('SINREGLAS_')).map(r => ({ ...fila(r.id, r.nombre, r.medidas, respuesta.ordenesReferencias?.[r.id]), bloque: soloBloques.find(b => b.id === `BLOQUE_${r.id.slice(10)}`)?.bloque || null, sinReglas: true }))
  const alternativas = [fila('PLAN', 'Tu plan', m, ej.costes?.ordenes), ...soloBloques, ...sinReglas, ...ORDEN_ALTERNATIVAS.filter(id => refs[id]).map(id => fila(id, nombreAlternativa(id, est.lista ? null : activo, refs[id].nombre), refs[id].medidas, respuesta.ordenesReferencias?.[id]))]
  const vlLiq = curvas.OCIOSO_LIQUIDEZ?.vl
  const tramos = TRAMOS_PLAN.map(t => {
    const cagr = cagrTramo(fechas, vl, plan.periodo, t), liq = vlLiq ? cagrTramo(fechas, vlLiq, plan.periodo, t) : null
    return { nombre: t.nombre, cagr, ocioso: cagr != null && liq != null ? cagr - liq : null }
  })
  const caidas = varios ? [] : Object.values(ev.descorrelacion || {})[0] || []
  return {
    seis: { aportado: m.aportado, final: m.valorNeto, ganancia: m.ganancia, caidaPct: m.caida.caida, caidaPctValle: m.caida.valle, caidaPctPico: m.caida.pico,
      caidaEuros: m.caidaEuros.euros, caidaEurosValle: m.caidaEuros.valle, caidaEurosPico: m.caidaEuros.pico, twr: m.twrNeto, tir: m.tir, impuestos: m.impuestosPagados, costes: m.costesPagados },
    curva: { fechas, plan: conCierre(ej.serie.map(p => p.patrimonio), m.valorNeto), aportado: ej.serie.map(p => p.aportado), ociosoLiquidez: conCierre(curvas.OCIOSO_LIQUIDEZ?.patrimonio, refs.OCIOSO_LIQUIDEZ?.medidas.valorNeto) || null, activo: conCierre(curvas.ACTIVO?.patrimonio, refs.ACTIVO?.medidas.valorNeto) || null,
      primerDia: conCierre(curvas.VISTA_PRIMER?.patrimonio, refs.VISTA_PRIMER?.medidas.valorNeto) || null,   // §277
      spy: conCierre(curvas.SPY?.patrimonio, refs.SPY?.medidas.valorNeto) || null, qqq: conCierre(curvas.QQQ?.patrimonio, refs.QQQ?.medidas.valorNeto) || null, dentro: est.dentro || [],
      eventos: eventosPlan(ej, plan, fechas),   // §288
      // §315: las caídas desde el máximo de tu plan y de cada Buy&Hold (para la franja «Caídas»)
      caidas: { plan: serieCaidas(vl), activo: serieCaidas(curvas.ACTIVO?.vl), primerDia: serieCaidas(curvas.VISTA_PRIMER?.vl), spy: serieCaidas(curvas.SPY?.vl), qqq: serieCaidas(curvas.QQQ?.vl), ociosoLiquidez: serieCaidas(curvas.OCIOSO_LIQUIDEZ?.vl) } },
    // §204: con la regla del ocioso, dónde estuvo (en su símbolo o esperando) y los dos símbolos.
    ...(ej.ociosoRegla ? { ociosoRegla: { dentro: ej.ociosoRegla.dentro, fuera: ej.ociosoRegla.fuera, ...reparteOciosoRegla(ej.ociosoRegla.estados, est.dentro || [], !!est.lista) } } : {}),
    alternativas, conSinReglas: sinReglas.length > 0, vista: !!refs.VISTA_PRIMER, tramos, caidas, subio: caidas.filter(c => c.ocioso > 0).length, enOcioso: est.lista ? parteOciosaLista(est.dentro) : parteOciosa(est.dentro), lista: !!est.lista, ...(varios ? { bloques: ests.length } : {}),
    anios: anioAnio({ fechas, vl, vlActivo: curvas.ACTIVO?.vl || null, dentro: est.dentro || [], lista: !!est.lista, netoPlan: netoDe(m.valorNeto, ej.serie[ej.serie.length - 1]?.patrimonio), netoActivo: netoDe(refs.ACTIVO?.medidas.valorNeto, curvas.ACTIVO?.patrimonio?.[curvas.ACTIVO.patrimonio.length - 1]),
      otros: Object.fromEntries([['activo', 'ACTIVO'], ['qqq', 'QQQ'], ['spy', 'SPY']].map(([c, id]) => [c, curvas[id]?.vl ? { vl: curvas[id].vl, neto: netoDe(refs[id]?.medidas.valorNeto, curvas[id].patrimonio?.[curvas[id].patrimonio.length - 1]) } : null])) }),
    operaciones: (est.operaciones || []).length, ordenes: ej.costes?.ordenes, desde: m.desde, hasta: m.hasta, huella: respuesta.huella,
  }
}
export const fraseCaidas = (c, ocioso) => !c.caidas.length ? 'Tu estrategia no tuvo caídas en este periodo.'
  : `En ${c.subio} de las ${c.caidas.length} peores caídas, el ocioso subió${ocioso === 'LIQUIDEZ' ? ' (la liquidez no sube ni baja)' : ''}.`

// ── Textos de los «?» (cada término, con un ejemplo con números) ──
// §89: lo que todavía no cuenta en «Tu dinero» con una lista (planListaCalculable de lib/planes/plan.js), en una línea.
export function avisoListaSimple(ignorado, ocioso) {
  const p = []
  if (ignorado.includes('aportaciones')) p.push('sin tus aportaciones')
  if (ignorado.includes('impuestos')) p.push('sin impuestos')
  if (ignorado.includes('ocioso')) p.push(`con el dinero ocioso en liquidez (no en ${ocioso === 'GLD' ? 'oro' : ocioso})`)
  if (ignorado.includes('apalancamiento')) p.push('sin apalancar')
  const t = p.length > 1 ? `${p.slice(0, -1).join(', ')} y ${p[p.length - 1]}` : p[0]
  return `De momento, con una lista, se calcula ${t}: lo que falta llegará más adelante.`
}
export const AYUDA_PLAN = {
  listaSimple: 'Con una lista, «Tu dinero» se construye por partes. Ya cuentan tus aportaciones y el dinero ocioso: cada aportación, y el dinero que sale de cada venta, espera en el ocioso hasta la siguiente compra, y para comprar se vende del ocioso solo lo que hace falta. Si sobra muy poco (la comisión costaría más del 1 % de lo que se mueve), se queda en liquidez: con 0,185 € por orden, menos de 18,50 €. Los impuestos de España también cuentan, venta a venta (FIFO, la regla de los dos meses) y se pagan en julio: primero con la liquidez, luego con el ocioso y, si no basta, vendiendo un poco de cada valor abierto. Falta el apalancamiento. Ejemplo: con 10.000 € y «Capital concentrado» con máx. 4, cada entrada recibe como mucho 10.000 € / 4 = 2.500 €; si llega una aportación de 300 € y espera en el oro, la siguiente puede recibir hasta 10.300 € / 4 = 2.575 €.',
  aMano: 'En 2016 nadie sabía cómo acabaría esta acción. Elegirla hoy, sabiendo que le fue bien, infla el pasado: es como apostar a un caballo después de ver la carrera. Ejemplo: si eliges hoy la mejor de 100 acciones, su curva de 2016–2025 sale preciosa aunque tu estrategia no aporte nada. Este aviso desaparecerá cuando el plan use listas del screener elegidas con los datos de cada momento.',
  cartera: 'La cartera es EN QUÉ se invierte el dinero del plan («Tu dinero», debajo, es cuánto, cuándo y con qué costes). Se divide en partes: cada parte tiene un % y elige cómo se invierte, «📦 Buy&Hold» (comprar y mantener uno o varios activos) o «⚙ Con una estrategia» (comprar y vender con sus señales). Todas viven en la MISMA cuenta: los impuestos se calculan juntos. Ejemplo: 10.000 € con dos partes al 50 % → 5.000 € con la estrategia y 5.000 € en Buy&Hold. ¿Quieres dos cuentas separadas? Haz dos planes y míralos en «Comparar planes». Pulsa el resumen de una parte para plegarla o abrirla.',
  bloque: 'Una parte es un trozo de tu dinero con su forma de invertirlo. Ejemplo: con 10.000 € y dos partes al 60 % y al 40 %, 6.000 € y 4.000 €.',
  estrategia: 'La regla de compra y venta, tal como está guardada (la misma del paso 1 y del paso 2). Solo las de tarjetas, de velas diarias o semanales.',
  velas: 'Con qué velas calcula ESTE plan la estrategia. De entrada, las de la estrategia. Si eliges otras, todos sus indicadores, señales y stops se calculan con las del plan; la estrategia guardada no cambia. Ejemplo: una «media de 20» creada en diarias mira 20 días (un mes); en un plan con velas semanales mira 20 semanas (casi cinco meses). Con velas semanales, cada compra y cada venta se hace el día de la semana en que ocurre: a la apertura de la semana, el primer día; un stop, el primer día en que el precio lo toca.',
  dondeSeAplica: 'Marca uno o varios valores, como en el Backtesting. Con uno, tu estrategia compra y vende solo ese valor con todo el dinero de la parte. Ejemplo: «Cruce de medias 50/200» con AAPL marcado compra AAPL cuando su media de 50 días cruza por encima de la de 200 y la vende al cruzar por debajo. Con varios, la misma regla en todos a la vez, y aparece «Reparto entre los valores». Ejemplo: con 10 valores y «Capital concentrado» con máx. 4, si 6 dan señal el mismo día solo entran 4, cada uno con 10.000 € / 4 = 2.500 €. Al buscar salen también los valores que no están en tu Watchlist.',
  reparto: 'Cómo se reparte el dinero de la parte entre los valores de la lista: los mismos modos del Backtesting (pasa el ratón por cada uno para ver cómo funciona). Ejemplo: con «Slots iguales» y 10 valores, 10.000 € → 1.000 € por valor; si uno gana un 20 %, su parte pasa a 1.200 € y no se reparte con los demás. En tu plan, cada aportación se reparte a partes iguales entre las partes (300 € con 10 valores → 30 € más en cada una) y el impuesto de julio lo paga cada parte según lo que vale (con 1.200 € de 11.000 €, paga 1.200 ÷ 11.000 = el 10,9 % del impuesto).',
  parte: 'Qué parte de tu dinero va a esta parte. Con una sola parte, el 100 %: de 10.000 €, los 10.000 €.',
  modo: 'Cómo se reparte el dinero de la parte entre los valores de una lista (por ejemplo, a partes iguales). Solo hace falta con listas.',
  anadirBloque: 'Para repartir tu dinero entre varias estrategias (por ejemplo, 60 % en una y 40 % en otra).',
  periodo: 'Las fechas del plan. Ejemplo: con 2016–2025, el primer día de bolsa de 2016 entra el dinero inicial y el 31/12/2025 se vende todo (con sus impuestos) para ver cuánto te queda.',
  capital: 'El dinero que metes el primer día. Ejemplo: 10.000 € el primer día de bolsa de 2016.',
  aportacion: 'Lo que añades cada mes, el primer día de bolsa del mes. Ejemplo: en 2016–2025, 300 € al mes son 119 aportaciones (de febrero de 2016 a diciembre de 2025: en enero de 2016 entra el dinero inicial), 35.700 € más. «Sube cada año»: con 3 %, 300 € el primer año, 309 € el segundo, 318,27 € el tercero…',
  ocioso: 'Dónde espera tu dinero mientras la estrategia no tiene ninguna operación abierta. Liquidez al 0 %: quieto. QQQ u oro (GLD): se compra al salir de una operación y se vende al entrar en la siguiente (con sus comisiones e impuestos). Ejemplo: si la estrategia está fuera el 40 % del tiempo, ese 40 % puede crecer con el oro o quedarse quieto.',
  dentro: 'Si llega tu aportación mensual mientras la estrategia tiene una operación abierta. «Espera»: va al ocioso y entra con la siguiente compra. «Compra más acción»: compra más acción ese mismo día. Ejemplo: entra AAPL el día 3 y el día 1 del mes siguiente llegan 300 €: con «Espera», esos 300 € van al ocioso hasta la próxima compra.',
  apalancamiento: 'Multiplica el movimiento diario de la acción mientras estás dentro (como un ETF ×2 o ×3, con su coste). Ejemplo: si AAPL sube un 1 % un día, con ×2 subes un 2 %; si baja un 10 %, con ×2 bajas un 20 %. El ocioso nunca se apalanca.',
  impuestos: 'España · base del ahorro: lo que ganas al vender paga el 19 %, 21 %, 23 %… por tramos, cada julio por el año anterior, con la compensación de pérdidas y la regla de los dos meses; al final se vende todo y se paga lo pendiente. Ejemplo: ganas 1.000 € vendiendo en 2018 → en julio de 2019 pagas 190 €.',
  comision: 'Se cobra en CADA orden: al comprar y otra vez al vender. Ejemplo: con 0,37 € por orden, comprar y luego vender una acción cuesta 0,74 €. Si tu bróker cobra 0,37 € solo al comprar y 0 € al vender, pon 0,185 €: la compra y la venta suman 0,37 €. Con un %: con 0,1 %, comprar 10.000 € cuesta 10 €; con «% con mínimo», cada orden paga el % o el mínimo, lo que sea mayor. Ojo: cada entrada y salida de la estrategia suele ser DOS órdenes, porque vende el ocioso (p. ej. el oro) y compra la acción.',
  aportado: 'Todo lo que has metido de tu bolsillo: el dinero inicial más las aportaciones. Ejemplo: en 2016–2025, 10.000 € + 119 × 300 € = 45.700 €.',
  final: 'Lo que te queda al final después de vender todo y pagar comisiones e impuestos. La ganancia neta es esto menos lo aportado. Ejemplo: aportas 45.700 € y te quedan 114.340,91 € → ganancia neta de 68.640,91 €.',
  caida: 'La peor bajada de pico a valle. En %: la de tu estrategia (el valor de cada euro, sin contar aportaciones). En €: la de tu dinero total, que engaña porque las aportaciones la tapan. Ejemplo: de 50.000 € a 33.000 € es −17.000 € (−34 %).',
  twr: 'Lo que crece cada euro al año, sin contar las aportaciones (es el TWR), como si vendieras todo el último día y pagaras su comisión y sus impuestos. Sirve para comparar estrategias. Ejemplo: 100 € → 262 € en 10 años, ya vendido y con los impuestos pagados, es el 10,1 % al año.',
  tir: 'Cuánto rindió lo que aportaste contando cuándo entró cada euro, como un plan de pensiones (la TIR, tras comisiones e impuestos). Ejemplo: un euro aportado en 2024 solo ha tenido 2 años para crecer; uno de 2016, diez.',
  costes: 'Primero los impuestos y después las comisiones. Impuestos: lo pagado cada julio más lo de la venta final. Comisiones: las de todas las compras y ventas, también las del ocioso y la venta final. Ejemplo: «39.785 € · 165 €» son 39.785 € de impuestos y 165 € de comisiones.',
  ordenes: 'Órdenes = todas las compras y ventas, también las de mover el dinero ocioso y la venta final del último día (se calcula como si lo vendieras todo ese día). Cada orden paga comisión. Ejemplo: comprar AAPL, venderla y meter ese dinero en GLD son 3 órdenes.',
  grafico: 'Tu dinero cada día: tu plan, el mismo plan con el ocioso en liquidez, lo mismo metido en la acción sin vender nunca (y, si los marcas en la leyenda, en SPY o en QQQ), y lo que has aportado (en escalones: sube cada mes). Lo que marques se recuerda en este navegador. Escala logarítmica: la misma distancia es el mismo %. Ejemplo: de 10.000 € a 20.000 € ocupa lo mismo que de 50.000 € a 100.000 €. El último día se vende todo y se pagan comisiones e impuestos: por eso una línea puede bajar de golpe ese día. Ejemplo: 247.457 € antes de vender son 201.922 € después. Ese último punto es el importe de su etiqueta y de la tabla de abajo.',
  enOcioso: 'La parte de las velas del periodo en la que tu dinero no estuvo en la acción, sino en el ocioso (con el ocioso en liquidez, el tiempo fuera de la acción). Ejemplo: 2.515 velas, 940 de ellas fuera de la acción → 37,4 % del tiempo.',
  anios: 'La rentabilidad de cada año sin contar tus aportaciones como ganancia: mide lo que crece cada euro, encadenado día a día (es el TWR, como el CAGR). Ejemplo: empiezas con 10.000 €, sube un 10 % (11.000 €), en junio aportas 5.000 € (16.000 €) y baja un 3 % (15.520 €): el año es 1,10 × 0,97 − 1 = +6,7 %, no +55 %. El último año incluye la venta final, con su comisión y sus impuestos. Multiplicando todos los años sale el CAGR: en 2 años, +10 % y +5 % dan 1,10 × 1,05 = 1,155, un CAGR del 7,5 %. La peor caída es la mayor bajada de pico a valle dentro de ese año, sin contar la venta final. Ejemplo: de 120 € a 113 € es −5,83 %. «En el ocioso»: la parte de las velas de ese año fuera de la acción.',
  franja: 'Debajo del gráfico: los días que tu dinero está dentro de la acción (azul) y en el ocioso (gris).',
  // §315
  caidas: 'Debajo del gráfico, «Caídas»: cada día, cuánto está tu plan por debajo de su máximo anterior (en rojo). Se mide como la «Peor caída» de arriba, sin contar tus aportaciones como subida (si no, una aportación taparía parte de la caída). Ejemplo: el plan llega a valer 120 por participación y luego baja a 90: ese día está un −25 % (90 ÷ 120 − 1). La marca señala la peor. Los Buy&Hold que tengas marcados en la leyenda salen como una línea fina de su color. Con alguna parte con estrategia puedes cambiar a «Dinero ocioso».',
  // §93: con una lista.
  enOciosoLista: 'De media, la parte de tu dinero que no estaba en ningún valor de la lista, sino en el ocioso (o en liquidez). Cada día se mira qué parte está en valores y qué parte espera; la cifra es la media de todos los días del periodo. Ejemplo: un día con 6.000 € en valores y 4.000 € en oro → ese día, el 40 % en el ocioso; si la mitad de los días es así y la otra mitad está todo dentro, la media es el 20 %.',
  bhLista: 'Con una lista, «Buy&Hold de la lista (a partes iguales)» es: el primer día se compra cada valor de la lista con la misma parte del dinero y no se vende nunca; cada aportación se reparte igual entre todos (una orden por valor, por eso tiene tantas órdenes). Con tus mismas comisiones e impuestos y la venta de todo el último día. Responde a: ¿mi estrategia gana a simplemente tener la lista? Ejemplo: 12.000 € y 12 valores → 1.000 € en cada uno; una aportación de 300 € → 25 € en cada uno.',
  graficoLista: 'Tu dinero cada día: tu plan, el mismo plan con el ocioso en liquidez, lo mismo metido en la lista a partes iguales sin vender nunca (y, si los marcas en la leyenda, en SPY o en QQQ), y lo que has aportado (en escalones). Lo que marques se recuerda en este navegador. Escala logarítmica: la misma distancia es el mismo %. Ejemplo: de 10.000 € a 20.000 € ocupa lo mismo que de 50.000 € a 100.000 €. El último día se vende todo y se pagan comisiones e impuestos: por eso una línea puede bajar de golpe ese día; ese último punto es el importe de su etiqueta y de la tabla de abajo.',
  franjaLista: 'Debajo del gráfico, cada día: la altura azul es la parte de tu dinero en valores de la lista y la gris, la parte en el ocioso. Arriba del todo, todo dentro; abajo del todo, todo en el ocioso. Al pasar el ratón por la franja, la fecha y las dos partes.',
  alternativas: 'Responde a: ¿mi estrategia aporta algo frente a no hacer nada? Ejemplo: tu plan acaba en 114.341 € y meter el mismo dinero, en las mismas fechas, en AAPL y no tocarlo acaba en 201.922 €: aquí la estrategia no aporta',
  tramos: 'El CAGR de tu plan en cada mitad, del mismo cálculo (sin repetirlo). Mide el camino de cada euro: no cuenta la venta final de cada tramo. Ejemplo: un plan con 15,74 % en total puede dar 27,05 % y 5,63 % en sus mitades. Si una mitad va muy bien y la otra muy mal, el plan es poco estable. «El ocioso añadió»: la diferencia con el mismo plan con el ocioso en liquidez. Ejemplo: 15 % con oro y 12 % con liquidez → +3 puntos.',
  caidas: 'Las 5 peores caídas de tu estrategia sola (sin el ocioso), de su pico a su valle, y lo que hizo el ocioso en esas mismas fechas. Un buen ocioso sube (o baja poco) cuando tu estrategia cae. Ejemplo: tu estrategia cae un 20 % y en esas fechas el oro sube un 5 %.',
}

// §80: la lista de un bloque en una línea (para «Copiar para Claude»).
const NOMBRE_MODO = { slots: 'Slots iguales', compartido: 'Capital compartido', concentrado: 'Capital concentrado', positionsizing: 'Position Sizing' }
export function textoLista(l0) {
  const l = mergeLista(l0), n = nDeUniverso(l.universo), fl = l.filtros.filter(f => f.activo)
  const quien = esUniversoVista(l.universo) ? `vista del screener (${l.universo})` : n ? nombreUniverso(n, reglaDeUniverso(l.universo)) : `lista manual de ${l.simbolos.length} valores (${l.simbolos.join(', ') || '—'})`
  const reparto = `${NOMBRE_MODO[l.modo]}${l.modo === 'concentrado' ? `, máx. ${l.maxPosiciones}, ${l.prioridad} (${l.criterioUso})` : ''}${l.modo === 'positionsizing' ? `, riesgo ${l.riskPerTrade} % por operación` : ''}`
  return `${quien} · reparto: ${reparto} · filtros: ${fl.length ? fl.map(f => `${f.ambito} ${f.tipo}`).join(', ') : 'ninguno'}`
}

// ── Copiar para Claude ──
export function textoParaClaudePlan({ ajustes, estrategia, plan, cifras, estado, resultadoPrueba, version, nombre = null }) {
  const L = [], a = ajustes, fs = fechasDe(a)
  L.push(`Plan de inversión (paso 3 del Builder)${nombre ? ` · «${nombre}»` : ''} · app ${version || '—'}`)
  L.push(`Estrategia: ${estrategia?.name || '—'} (id ${estrategia?.id ?? '—'}) · prueba contra el azar: ${estado ? { pasa: 'pasa', noPasa: 'NO pasa', sinPrueba: 'sin prueba' }[estado.clave] : '—'}${resultadoPrueba?.periodos ? ` (${resultadoPrueba.periodos.map(p => `${p.nombre}: gana al ${numero(p.percentil, 1)} %`).join(', ')})` : ''}`)
  L.push(a.donde === 'lista' ? `Dónde: una lista, ${textoLista(a.lista)} · 100 % del dinero · velas ${velasDelPlan(a, estrategia)}` : `Dónde: una acción, ${a.activo || '¿?'} (elegida a mano) · 100 % del dinero · velas ${velasDelPlan(a, estrategia)}`)
  L.push(`Periodo: ${fs.desde} → ${fs.hasta} · dinero inicial ${euros(Number(a.capital))} · aportación mensual ${euros(Number(a.aportacion))}${a.sube ? ` (sube un ${numero(Number(a.subePct), 2)} % cada año)` : ' (fija)'}`)
  L.push(`Dinero ocioso: ${a.ocioso} · aportación con la operación abierta: ${a.aportacionDentro === 'compra' ? 'compra más acción' : 'espera en el ocioso'} · apalancamiento ${a.apalancamiento > 1 ? `×${a.apalancamiento}` : 'no'} · impuestos ${a.impuestos === 'ES-ahorro' ? 'España (base del ahorro)' : 'sin impuestos'} · comisión ${textoComision(a)}`)
  if (cifras) {
    const s = cifras.seis
    L.push(`Huella del plan: ${cifras.huella || '—'} · ${cifras.desde} → ${cifras.hasta} · ${cifras.operaciones} operaciones de la estrategia · ${cifras.ordenes} órdenes`)
    L.push(`Has aportado ${euros(s.aportado)} · tienes al final ${euros(s.final)} (ganancia neta ${euros(s.ganancia)}) · peor caída ${pct(s.caidaPct)} (${s.caidaPctPico} → ${s.caidaPctValle}) y ${euros(s.caidaEuros)} (${s.caidaEurosPico} → ${s.caidaEurosValle})`)
    L.push(`CAGR del plan (TWR) ${pct(s.twr)} · rentabilidad de tu dinero (TIR) ${pct(s.tir)} · impuestos ${euros(s.impuestos)} · comisiones ${euros(s.costes)}`)
    L.push('Tu plan frente a las alternativas (final · CAGR · TIR · peor caída · impuestos · comisiones · órdenes):')
    for (const x of cifras.alternativas) L.push(`  ${x.nombre}: ${euros(x.final)} · ${pct(x.twr)} · ${pct(x.tir)} · ${pct(x.caida)} · ${euros(x.impuestos)} · ${euros(x.costes)} · ${x.ordenes}`)
    L.push(`En el ocioso: ${pct(cifras.enOcioso, 1)} del tiempo`)
    L.push('Año a año (plan · Buy&Hold · peor caída del plan · peor caída Buy&Hold · en el ocioso):')
    for (const x of cifras.anios || []) L.push(`  ${x.anio}: ${pct(x.plan)} · ${pct(x.activo)} · ${pct(x.caidaPlan)} · ${pct(x.caidaActivo)} · ${pct(x.enOcioso, 1)}`)
    L.push(`¿Es estable? ${cifras.tramos.map(t => `${t.nombre}: CAGR ${pct(t.cagr)}, el ocioso añadió ${puntos(t.ocioso)}`).join(' · ')}`)
    L.push(`Peores caídas de la estrategia sola (pico → valle → recuperación: caída · ocioso): ${cifras.caidas.map(c => `${c.pico} → ${c.valle} → ${c.recuperacion || 'sin recuperar'}: ${pct(c.caida)} · ${pct(c.ocioso)}`).join('; ') || 'ninguna'}`)
    L.push(fraseCaidas(cifras, a.ocioso))
  } else L.push('Resultado: todavía sin calcular.')
  if (plan) L.push(`Plan (formato 1): ${JSON.stringify(plan)}`)
  return L.join('\n')
}

// ── Las pestañas de planes nuevos (§49) ──
// Lo que tenía un plan nuevo al crearlo: { a, estId } → texto (si no coincide con lo de ahora, tiene cambios).
export const baseNueva = (e) => JSON.stringify([e.a, e.estId])
// El nombre de un plan nuevo: «Plan nuevo», «Plan nuevo 2»… (el primero libre entre los nuevos que hay).
export function nombreNueva(nuevas) {
  const usados = new Set(nuevas.map(x => x.nombre))
  let m = 1; while (usados.has(m > 1 ? `Plan nuevo ${m}` : 'Plan nuevo')) m++
  return m > 1 ? `Plan nuevo ${m}` : 'Plan nuevo'
}
export const conCambios = (nueva, e) => !!nueva && !!e && baseNueva(e) !== nueva.base

// ── Recalcular solo ──
// pide(x): espera `espera` ms desde la última petición y entonces calcula; si llega otra mientras calcula, solo cuenta la última
// (la respuesta de una anterior se descarta). alEstado recibe { calculando: true } al pedir y { calculando: false, resultado | error }.
export function creaCalculador({ espera = ESPERA_CALCULO, calcula, alEstado }) {
  let reloj = null, n = 0
  return {
    pide(x) {
      clearTimeout(reloj)
      const id = ++n
      alEstado({ calculando: true })
      reloj = setTimeout(async () => {
        try { const r = await calcula(x); if (id === n) alEstado({ calculando: false, resultado: r }) } catch (e) { if (id === n) alEstado({ calculando: false, error: e?.message || String(e) }) }
      }, espera)
    },
    cancela() { clearTimeout(reloj); n++ },
  }
}
