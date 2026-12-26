// lib/builder/misListas.js — la lista «Mis estrategias» de «Mi trabajo» del Builder (V9.1042; docs/builder.md, §9 y §59). Puro (async solo por las huellas): una fila por estrategia (las de código y las del editor).
// §58 y §430: la línea compacta: cómo le va en tus listas (con la regla de la estrategia de ahora), los planes que la usan y qué toca ahora.
import { esDefinicionEditor } from '../editor/fuente'
import { validaDefinicion, valoresDe } from '../editor/definicion'
import { reglaPartes } from './tarjetas'
import { partesNombre } from './versiones'
import { fotoDelPlan } from './planesGuardados'
import { resumenDe } from '../buscador'

const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }

export const NOTA_CODIGO = 'Las de código no se pueden validar aquí. Para hacerlo, rehazla en tarjetas.'
export const AYUDA_MI_TRABAJO = Object.freeze({
  tesis: 'Las tesis que enlazan esta estrategia en su «Relacionado». Pulsa para abrirla en la pestaña «Tesis». Ejemplo: «Empresas con poca deuda» abre esa tesis; «2 tesis ▾» despliega la lista para elegir.',
  queEs: 'Una estrategia es una regla de compra y venta; validarla, ver cómo le habría ido en tus listas; un plan, una estrategia con tu dinero. Ejemplo: «Cruce de medias 50/200» es la regla, se valida en el Nasdaq-100 y «Cruce de medias con 10.000 €» es su plan.',
  fila: 'Pulsa el nombre de una estrategia para abrirla; deja el ratón encima para ver su regla. Ejemplo: en «Sigue la tendencia», «compro cuando el SuperTrend (10, 3) cambia a alcista…». Duplicar abre una copia nueva y la original no cambia. El icono </> marca las de código, que van al final de la lista y no se validan ni entran en los planes.',
  listas: 'Cómo le va en las listas donde la has calculado: el mejor resultado y en cuántas. Pulsa para verlo lista a lista. Si cambias la regla, vuelve a «Sin calcular». Ejemplo: «No está claro en 2 de 3 listas» quiere decir que en 2 gana al S&P 500 en los 10 años, pero no está demostrado que sea por mérito suyo.',
  velas: 'Las velas POR DEFECTO de cada estrategia: en toda la app se calcula con ellas salvo que allí elijas otras. «Sin velas por defecto» (raya de puntos): en cada sitio usa las de ese sitio. Se cambian al editar la estrategia, en «Velas».',
  planes: 'Cuántos planes guardados usan esta estrategia. «Abrir» abre ese plan. Ejemplo: con 2 planes, «Abrir» despliega los 2 nombres para elegir.',
})

// «Mis estrategias»: una fila por estrategia. Primero las del editor (por nombre y versión), después las de código (en su orden).
//   estrategia, nombre (sin el sufijo de versión), version, subtitulo, origen ('editor' | 'código'),
//   chip (clave de CHIP), linea, toca { texto, accion, nota }. §58: planes [{ id, nombre }] (los guardados con la foto de esta estrategia) y listas (resumenDe de lib/buscador.js:
//   null sin resultados con la regla de ahora; undefined si no se han podido leer). «Qué toca ahora»: sin resultados, validarla; con ellos, usarla en un plan.
export async function construyeMisEstrategias({ estrategias = [], planes = [], combis = undefined }) {
  const filas = await filasBase({ estrategias })
  const planesDe = (id) => planes.filter(p => String(fotoDelPlan(p.plan)?.id) === String(id)).map(p => ({ id: p.id, nombre: p.nombre }))
  return Promise.all(filas.map(async f => {
    // §429: listas = su resumen en «Mejores combinaciones»; null si no se ha calculado con esta regla; undefined si no se ha podido leer.
    const s = f.estrategia, listas = f.origen === 'código' || !combis ? undefined : resumenDe(Object.values(combis), s), conPlanes = { ...f, planes: planesDe(s.id), listas }
    if (f.origen === 'código' || f.chip === 'borrador') return conPlanes
    // Sin resultados con la regla de ahora, validarla; con ellos (sean buenos o no), usarla en un plan.
    return { ...conPlanes, toca: listas ? { texto: 'Usar en un plan', accion: { tipo: 'plan', estrategiaId: s.id } } : { texto: 'Validarla', accion: { tipo: 'azar', estrategiaId: s.id } } }
  }))
}
async function filasBase({ estrategias }) {
  const editor = [], codigo = []
  for (const s of estrategias) {
    const { base, version } = partesNombre(s.name || '(sin nombre)')
    const fila = { clave: `e:${s.id}`, estrategia: s, nombre: base, version, desactivada: s.enabled === false }
    if (!esDefinicionEditor(s.definition)) {
      codigo.push({ ...fila, origen: 'código', subtitulo: String(s.description || '').trim(), chip: 'sinProbar', linea: 'Las de código no tienen veredicto guardado', toca: { texto: '—', accion: null, nota: NOTA_CODIGO } })
      continue
    }
    const vs = params(s.params)
    // Debajo del nombre, la regla completa (la misma frase que «La regla, en una frase» del editor), sin cortar.
    // La regla por bloques (V9.1049): subtitulo es el texto entero; partes, los bloques para pintarlos con su color.
    let partes = null, sub = ''; try { partes = reglaPartes(s.definition, valoresDe(s.definition, vs)); sub = partes.map(x => x.texto).join(' ') } catch (_) { sub = String(s.description || '') }
    if (validaDefinicion(s.definition, vs).length) { editor.push({ ...fila, origen: 'editor', subtitulo: sub, partes, chip: 'borrador', linea: 'Tiene algo por corregir: todavía no se puede probar', toca: { texto: 'Terminarla', accion: { tipo: 'editor' } } }); continue }
    editor.push({ ...fila, origen: 'editor', subtitulo: sub, partes, chip: 'sinProbar', linea: '', toca: { texto: 'Validarla', accion: { tipo: 'azar', estrategiaId: s.id } } })
  }
  editor.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.version - b.version)
  return [...editor, ...codigo]
}
