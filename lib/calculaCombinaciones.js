// lib/calculaCombinaciones.js — CALCULAR combinaciones de estrategia y lista, una detrás de otra (docs/builder.md §424, §426 y §429). Lo usan
// «Mejores combinaciones» (Backtesting) y «Validar» (Estrategias): así las dos dan siempre la misma fila. Cada combinación se pide a
// /api/multibacktest con el cuerpo de «Comparar» más el campo `buscador`; las que ya están y no han cambiado no se repiten.
import { cargaUniversoBt, estadoUniversoBt } from './universoBacktesting'
import { DESDE, HASTA, COPIAS, ORDENES, MOTOR, MANTENER, TODO, VISTA_DE_TODO, cuerpoDe, huellaDe, claveDe, claveMantener, reglaDeEstrategia, esMantener, ajustesPara, conFiltroDeMercado, porQueAntigua } from './buscador'

// §451: las mismas parejas y, delante, las referencias que les falten o ya no valgan: mantener cada lista y, si hay vistas, mantener todo el screener.
export function conReferencias({ pares, filas, ajustes }) {
  const listas = [...new Map(pares.filter(p => p.lista.tipo !== 'hoy' || !esMantener(p.estrategia)).map(p => [p.lista.id, p.lista])).values()]
  if (listas.some(l => l.tipo === 'casi')) listas.push(TODO)
  const falta = (l) => { const f = filas[claveMantener(l.id)]; return !pares.some(p => p.lista.id === l.id && esMantener(p.estrategia)) && (!f || porQueAntigua({ fila: f, estrategia: MANTENER, lista: l, ajustes })) }
  // §488: y cada estrategia con todas las empresas, si no está ya (la de una vista tuya sin filtros sirve: es la misma lista).
  const ests = [...new Map(pares.filter(p => p.lista.tipo !== 'hoy' && !esMantener(p.estrategia)).map(p => [p.estrategia.id, p.estrategia])).values()]
  const faltaCon = (e) => !pares.some(p => p.estrategia.id === e.id && p.lista.regla === TODO.regla) && !Object.values(filas).some(f => f.estrategiaId === e.id && f.reglaLista === TODO.regla && !porQueAntigua({ fila: f, estrategia: e, lista: TODO, ajustes }))
  const conTodas = ests.filter(faltaCon)
  if (conTodas.length && !listas.some(l => l.id === TODO.id)) listas.push(TODO)   // su «comprarlas y mantenerlas» también hace falta para la conclusión
  return [...listas.filter(falta).map(lista => ({ estrategia: MANTENER, lista })), ...conTodas.map(estrategia => ({ estrategia, lista: TODO })), ...pares]
}

// Los valores de una lista en el periodo: { simbolos, peticion, sinPrecios }. Lanza con el motivo. universos: memoria de quien llama.
async function valoresDe(l, { base, apiFetch, vistas, universos }) {
  if (l.universo === 'manual') return { simbolos: l.simbolos, peticion: null, sinPrecios: 0 }
  const cu = `${l.id}|${l.regla}`   // con los filtros de ahora: si cambian, se vuelve a pedir
  universos[cu] ||= await cargaUniversoBt(l.universo, { ...base(), pideApi: apiFetch, vistas: [...vistas, VISTA_DE_TODO] })
  const u = estadoUniversoBt({ universo: l.universo, datos: universos[cu], fromDate: DESDE, toDate: HASTA, estrategias: ['x'] })
  if (!u.activo) throw new Error(u.motivo)
  return { simbolos: u.universo.simbolos, peticion: u.peticion, sinPrecios: u.universo.sinPrecios?.length || 0 }
}
const pideFila = async (apiFetch, cuerpo) => {
  const res = await apiFetch('/api/multibacktest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
  const j = await res.json().catch(() => null)
  if (!res.ok || !j?.r || !j.sp) throw new Error(j?.error || `error ${res.status}`)
  return j
}

// §451: la misma combinación con el filtro de mercado (conFiltroDeMercado): { r, d, ops, invertido, cuando }, para guardarlo en su fila como `filtro`.
export async function calculaFiltro({ fila, estrategia, lista, vistas = [], base, apiFetch, universos = {} }) {
  const e = conFiltroDeMercado(estrategia)
  if (!e) throw new Error('esta estrategia ya lleva su propio filtro de mercado')
  const { simbolos, peticion } = await valoresDe(lista, { base, apiFetch, vistas, universos })
  const { strategyId, ...cuerpo } = cuerpoDe({ estrategia: e, simbolos, peticion, ajustes: fila.ajustes })
  const p = typeof e.params === 'string' ? JSON.parse(e.params || '{}') : (e.params || {})
  const j = await pideFila(apiFetch, { ...cuerpo, definicionEditor: e.definition, paramsEditor: { ...p, intervalo: cuerpo.intervalo }, buscador: { copias: 0, ordenes: 0, semilla: 'filtro' } })
  return { r: j.r, d: j.d, ops: j.ops, invertido: j.invertido, cuando: new Date().toISOString() }
}

// pares: [{ estrategia (con name), lista (de listasParaBuscar) }]. filas(): lo guardado ahora, { clave: fila }. guarda(fila): en pantalla y en la base.
// universos: memoria de las listas ya pedidas (un objeto que se queda quien llama). para(): true si hay que parar.
// posicionesBase (§472): las de «Mejores combinaciones»; con otras, la fila se guarda aparte (claveDe con sus posiciones). null: siempre la de siempre.
// onMarcha({ hechas, total, nombre }), onAviso(texto), onBase(texto): lo que va pasando y lo que falla.
export async function calculaCombinaciones({ pares, vistas = [], ajustes: ajustesTodas, posicionesBase = null, filas, guarda, base, apiFetch, universos = {}, para = () => false, onMarcha = () => {}, onAviso = () => {}, onBase = () => {} }) {
  const listas = [...new Map(pares.map(p => [p.lista.id, p.lista])).values()], total = pares.length
  let hechas = 0
  for (const l of listas) {
    const suyas = pares.filter(p => p.lista.id === l.id).map(p => p.estrategia)
    if (para()) return
    onMarcha({ hechas, total, nombre: l.nombre })
    let v
    try { v = await valoresDe(l, { base, apiFetch, vistas, universos }) } catch (e) { hechas += suyas.length; onAviso(`${l.nombre}: ${e.message}`); continue }
    const { simbolos, peticion, sinPrecios } = v
    for (const e of suyas) {
      if (para()) return
      const ajustes = ajustesPara(e, ajustesTodas), aparte = posicionesBase != null && ajustes.posiciones != null && ajustes.posiciones !== posicionesBase, clave = claveDe(e.id, l.id, aparte ? ajustes.posiciones : null), huella = huellaDe({ estrategia: e, simbolos, peticion, ajustes })
      onMarcha({ hechas, total, nombre: `${e.name} en ${l.nombre}` })
      const ya = filas()[clave]
      if (ya?.huella === huella) {   // ya calculada: si el cambio no toca a los valores del periodo, sigue valiendo
        if (ya.reglaLista !== l.regla) { try { await guarda({ ...ya, reglaLista: l.regla }) } catch (x) { onBase(x.message) } }
      } else {
        try {
          const j = await pideFila(apiFetch, { ...cuerpoDe({ estrategia: e, simbolos, peticion, ajustes }), buscador: { ...(esMantener(e) ? { mantener: true } : {}), copias: l.tipo === 'hoy' ? 0 : COPIAS, ordenes: ORDENES, semilla: claveDe(e.id, l.id) } })
          await guarda({ ...j, clave, huella, motor: MOTOR, regla: reglaDeEstrategia(e), reglaLista: l.regla, estrategiaId: e.id, estrategia: e.name, listaId: l.id, lista: l.nombre, tipo: l.tipo, sinPrecios, ajustes, cuando: new Date().toISOString() })
        } catch (x) { onAviso(`${e.name} en ${l.nombre}: ${x.message}`) }
      }
      hechas++
    }
  }
}
