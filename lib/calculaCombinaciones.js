// lib/calculaCombinaciones.js — CALCULAR combinaciones de estrategia y lista, una detrás de otra (docs/builder.md §424, §426 y §429). Lo usan
// «Mejores combinaciones» (Backtesting) y «Validar» (Estrategias): así las dos dan siempre la misma fila. Cada combinación se pide a
// /api/multibacktest con el cuerpo de «Comparar» más el campo `buscador`; las que ya están y no han cambiado no se repiten.
import { cargaUniversoBt, estadoUniversoBt } from './universoBacktesting'
import { DESDE, HASTA, COPIAS, ORDENES, MOTOR, cuerpoDe, huellaDe, claveDe, reglaDeEstrategia, esMantener, ajustesPara } from './buscador'

// pares: [{ estrategia (con name), lista (de listasParaBuscar) }]. filas(): lo guardado ahora, { clave: fila }. guarda(fila): en pantalla y en la base.
// universos: memoria de las listas ya pedidas (un objeto que se queda quien llama). para(): true si hay que parar.
// onMarcha({ hechas, total, nombre }), onAviso(texto), onBase(texto): lo que va pasando y lo que falla.
export async function calculaCombinaciones({ pares, vistas = [], ajustes: ajustesTodas, filas, guarda, base, apiFetch, universos = {}, para = () => false, onMarcha = () => {}, onAviso = () => {}, onBase = () => {} }) {
  const listas = [...new Map(pares.map(p => [p.lista.id, p.lista])).values()], total = pares.length
  let hechas = 0
  for (const l of listas) {
    const suyas = pares.filter(p => p.lista.id === l.id).map(p => p.estrategia)
    let simbolos = l.simbolos, peticion = null, sinPrecios = 0
    if (para()) return
    onMarcha({ hechas, total, nombre: l.nombre })
    if (l.universo !== 'manual') {
      const cu = `${l.id}|${l.regla}`   // con los filtros de ahora: si cambian, se vuelve a pedir
      try { universos[cu] ||= await cargaUniversoBt(l.universo, { ...base(), pideApi: apiFetch, vistas }) } catch (e) { hechas += suyas.length; onAviso(`${l.nombre}: ${e.message}`); continue }
      const u = estadoUniversoBt({ universo: l.universo, datos: universos[cu], fromDate: DESDE, toDate: HASTA, estrategias: ['x'] })
      if (!u.activo) { hechas += suyas.length; onAviso(`${l.nombre}: ${u.motivo}`); continue }
      simbolos = u.universo.simbolos; peticion = u.peticion; sinPrecios = u.universo.sinPrecios?.length || 0
    }
    for (const e of suyas) {
      if (para()) return
      const ajustes = ajustesPara(e, ajustesTodas), clave = claveDe(e.id, l.id), huella = huellaDe({ estrategia: e, simbolos, peticion, ajustes })
      onMarcha({ hechas, total, nombre: `${e.name} en ${l.nombre}` })
      const ya = filas()[clave]
      if (ya?.huella === huella) {   // ya calculada: si el cambio no toca a los valores del periodo, sigue valiendo
        if (ya.reglaLista !== l.regla) { try { await guarda({ ...ya, reglaLista: l.regla }) } catch (x) { onBase(x.message) } }
      } else {
        try {
          const res = await apiFetch('/api/multibacktest', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...cuerpoDe({ estrategia: e, simbolos, peticion, ajustes }), buscador: { ...(esMantener(e) ? { mantener: true } : {}), copias: l.tipo === 'hoy' ? 0 : COPIAS, ordenes: ORDENES, semilla: clave } }) })
          const j = await res.json().catch(() => null)
          if (!res.ok || !j?.r || !j.sp) throw new Error(j?.error || `error ${res.status}`)
          await guarda({ ...j, clave, huella, motor: MOTOR, regla: reglaDeEstrategia(e), reglaLista: l.regla, estrategiaId: e.id, estrategia: e.name, listaId: l.id, lista: l.nombre, tipo: l.tipo, sinPrecios, ajustes, cuando: new Date().toISOString() })
        } catch (x) { onAviso(`${e.name} en ${l.nombre}: ${x.message}`) }
      }
      hechas++
    }
  }
}
