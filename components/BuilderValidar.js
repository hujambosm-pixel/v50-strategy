// components/BuilderValidar.js — «Validar», el paso 2 de una estrategia (docs/builder.md §429): cómo le va en tus listas. Enseña sus filas de
// «Mejores combinaciones» (Backtesting) y calcula las que faltan con la misma pieza (lib/calculaCombinaciones.js), guardadas en la misma tabla.
//   estrategias, estrategiaId: todas las estrategias y la abierta. datosLista: { watchlist, wlLists }. ajustesCombi: { capital, comisiones } del Backtesting.
// §447: dos pestañas, «¿Funciona en tus listas?» y «Optimización» (components/OptimizacionListas.js), con su propia lista.
//   onGuardaNueva(estrategia, definicion, nombre, intervalo): promesa de la estrategia nueva. pestanaInicial: 'listas' u 'opt'.
//   onCombinaciones(): «Mejores combinaciones». deps (pruebas): { ctx, almacen }.
import { useState, useEffect, useMemo, useRef } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import { CabeceraPasos } from './BuilderPanel'
import Ayuda from './BuilderAyuda'
import { SelectorEstrategia } from './ListaEstrategias'
import { PastillaVelas, DesplegableBuscador } from './BarraGrafico'
import { frenteAlAzar, frenteALaLista, nu, sg, dia, TITULO_CAGR, TITULO_CAIDA } from './backtesting/Buscador'
import { DetalleSistema } from './backtesting/DetalleSistema'
import { RESULTADOS, LISTON_AZAR, COPIAS, TODO, buscaLista, resultadoDe, ordenaFilas, resumenDe, porQueAntigua, listasParaBuscar, esDeTarjetas, intervaloDe, leeBuscador, claveDe, esMantener, paraListas, claveMantener, listaParaPlan, MAX_POSICIONES_PLAN } from '../lib/buscador'
import OptimizacionListas from './OptimizacionListas'
import { calculaCombinaciones, conReferencias } from '../lib/calculaCombinaciones'
import { leerCombinaciones, guardarCombinaciones } from '../lib/combinaciones'
import { listarVistas } from '../lib/screener/vistasBase'
import { ctxConSesion, hayConfigSupabase } from '../lib/supabase'

export const CHIP_LISTAS = Object.freeze({ usa: 'supera', otra: 'neutro', duda: 'borrador', mant: 'neutro', desc: 'noSupera', falta: 'neutro', info: 'neutro', ref: 'neutro' })
const AYUDA = `La app usa tu estrategia en cada lista como una sola cartera, de 2016 a 2025, y la compara con comprar y mantener el S&P 500. Son las mismas cifras que en «Mejores combinaciones».

LA CONCLUSIÓN dice qué hacer. Sale de dos preguntas:
· ¿Aporta la lista? Comprarla entera y mantenerla gana más que hacer lo mismo con todas las empresas de la app, y más que el S&P 500, en 2016–2020 y en 2021–2025.
· ¿Aporta la estrategia? Gana más que el S&P 500 y que mantener esa misma lista, en los dos periodos, y al ${LISTON_AZAR} % de ${COPIAS} copias que compran al azar.

ÚSALA: aportan las dos. BUSCA OTRA LISTA: solo la estrategia. MEJOR MANTÉN LA LISTA: solo la lista. DESCÁRTALA: ninguna. Pero si con todas las empresas la estrategia sí gana al S&P 500, lo que falla es la lista, y también sale BUSCA OTRA LISTA. NO ESTÁ CLARO: hay algo bueno, pero falla en algo.
Ejemplo: mantener la lista da un 15 % al año, todas las empresas un 12 % y tu estrategia un 11 %: la lista aporta y la estrategia no. «Mejor mantén la lista».

TODAS LAS EMPRESAS son las que en cada fecha estaban en el S&P 500 o en el Nasdaq-100: 613 entre 2016 y 2025, sin contar las de tus listas. Faltan las que han desaparecido de la bolsa.

FRENTE A LA LISTA: lo que gana de más o de menos que comprar el primer día la lista entera, a partes iguales, y mantenerla.

FRENTE AL AZAR: lo que gana de más, en puntos al año, que comprar esos mismos valores en días al azar. Ejemplo: tu estrategia gana un 14 % al año y la copia típica, un 11 %: +3. En rojo, la estrategia resta: lo bueno es la lista.`
const td = { padding: '8px 10px', borderBottom: `1px solid ${B.borde}`, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }
const izq = { ...td, textAlign: 'left', whiteSpace: 'normal' }

// La frase de arriba: qué se sabe de la estrategia, en claro.
export function fraseDe(resumen, faltan) {
  if (!resumen) return 'Todavía no se ha calculado en ninguna lista. Pulsa «Calcular» y la app la prueba en todas.'
  const t = { usa: 'Mejora a su lista y no parece suerte.', otra: 'La estrategia puede valer, pero no con esas listas: prueba con otras.', duda: 'Hay algo bueno, pero no lo bastante para darlo por seguro.', mant: 'Con esas listas te habría ido mejor comprándolas enteras y esperando.',
    desc: 'Ni la estrategia ni esas listas mejoran a comprar sin elegir.', falta: 'Falta medir lo que da mantener la lista: pulsa «Calcular».', ref: 'Es la referencia: comprar la lista entera el primer día y mantenerla. Lo que gane de más o de menos que el S&P 500 es mérito de la lista.', info: 'Esas listas las hiciste sabiendo ya qué valores habían subido: no sirven de prueba.' }[resumen.clave]
  return t + (faltan ? ` Falta${faltan === 1 ? '' : 'n'} ${faltan} ${faltan === 1 ? 'lista' : 'listas'} por calcular.` : '')
}

export default function BuilderValidar({ estrategias = [], estrategiaId = null, datosLista = null, ajustesCombi = null, apiFetch, onVolver, onPaso1, onPaso3 = null, onCombinaciones = null, onGuardaNueva = null, pestanaInicial = 'listas', enlaceTesis = null, deps = null }) {
  const tarjetas = useMemo(() => estrategias.filter(esDeTarjetas).sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')), [estrategias])
  const [estId, setEstId] = useState(() => String((tarjetas.find(s => String(s.id) === String(estrategiaId)) || tarjetas[0])?.id ?? ''))
  const tuya = tarjetas.find(s => String(s.id) === estId) || null, est = tuya && paraListas(tuya)   // §438: «Buy&Hold» se mide con la lista entera
  const ctx = useMemo(() => deps?.ctx || (hayConfigSupabase() ? ctxConSesion : null), [deps])   // una función: el token vigente en cada llamada
  const [filas, setFilas] = useState({}), [vistas, setVistas] = useState(null), [leido, setLeido] = useState(false)
  const [fallo, setFallo] = useState(null), [avisos, setAvisos] = useState([]), [marcha, setMarcha] = useState(null), [sel, setSel] = useState(null), [optimizando, setOptimizando] = useState(false)
  const [pestana, setPestana] = useState(pestanaInicial), [listaOptId, setListaOptId] = useState(null), [vista, setVista] = useState(pestanaInicial === 'opt')   // vista: ya se ha abierto «Optimización» (sigue montada al volver)
  const ref = useRef({}), para = useRef(false), universos = useRef({}), vivo = useRef(true)
  const pon = (fn) => { ref.current = fn(ref.current); if (vivo.current) setFilas(ref.current) }
  const siVivo = (fn) => (x) => { if (vivo.current) fn(x) }
  useEffect(() => {
    vivo.current = true
    if (!ctx) { setLeido(true); setFallo('Sin conexión con la base de datos: no se pueden ver ni calcular los resultados.'); return () => { vivo.current = false } }
    leerCombinaciones(ctx(), { variantes: true }).then(x => pon(p => ({ ...x, ...p })), e => siVivo(setFallo)(e.message)).finally(() => siVivo(setLeido)(true))
    listarVistas(ctx()).then(siVivo(setVistas), e => siVivo(setFallo)(e.message))
    return () => { vivo.current = false; para.current = true }
  }, [ctx])

  // §472: las posiciones de «Mejores combinaciones» son las de partida; aquí se pueden cambiar sin tocar aquellas (cada número guarda sus propias filas). Como mucho, las de un plan.
  const posBase = useMemo(() => { try { return leeBuscador(deps?.almacen || window.localStorage).ajustes?.posiciones || 10 } catch (_) { return 10 } }, [deps])
  const [posiciones, setPosiciones] = useState(() => Math.min(MAX_POSICIONES_PLAN, posBase)), [posTexto, setPosTexto] = useState(null)
  const ponPosiciones = (t) => { setPosTexto(t); const n = Number(t); if (/^\d+$/.test(t) && n >= 1 && n <= MAX_POSICIONES_PLAN) { if (elegida) setSel(elegida.listaId); setPosiciones(n); setAvisos([]) } }
  const claveAqui = (e, listaId) => claveDe(e.id, listaId, esMantener(e) || posiciones === posBase ? null : posiciones)
  const com = ajustesCombi?.comisiones
  const ajustes = { posiciones, capital: Number(ajustesCombi?.capital) || 10000, comisiones: { compra: Number(com?.compra) || 0, venta: Number(com?.venta) || 0, porcentaje: Number(com?.porcentaje) || 0 } }
  const listas = useMemo(() => listasParaBuscar({ vistas: vistas || [], wlLists: datosLista?.wlLists || [], watchlist: datosLista?.watchlist || [] }), [vistas, datosLista])
  const mias = est ? ordenaFilas(Object.values(filas).filter(f => f.estrategiaId === est.id && f.listaId !== TODO.id && f.clave === claveAqui(est, f.listaId)), filas) : []
  const posHechas = est && !esMantener(est) ? [...new Set(Object.values(filas).filter(f => f.estrategiaId === est.id && f.ajustes?.posiciones && f.ajustes.posiciones !== posiciones && f.ajustes.posiciones <= MAX_POSICIONES_PLAN).map(f => f.ajustes.posiciones))].sort((a, b) => a - b) : []
  const antiguaDe = (f) => porQueAntigua({ fila: f, estrategia: est, lista: listas.find(l => l.id === f.listaId), listaLeida: f.listaId.startsWith('vista:') ? !!vistas : !!datosLista?.watchlist?.length, ajustes })
  // Las que se calculan aquí: las que sirven de prueba (las listas hechas hoy, solo desde «Mejores combinaciones»).
  const prueba = est ? listas.filter(l => l.tipo !== 'hoy') : []
  const porHacer = prueba.filter(l => { const f = filas[claveAqui(est, l.id)]; return !f || antiguaDe(f) || resultadoDe(f, filas) === 'falta' }), sinCalcular = prueba.filter(l => !filas[claveAqui(est, l.id)])
  // §462: las calculadas con otra regla, otros filtros u otros ajustes: se avisa arriba y cada una lleva «Volver a calcular».
  const antiguas = leido && vistas ? mias.filter(antiguaDe) : [], rehacer = antiguas.map(f => listas.find(l => l.id === f.listaId)).filter(Boolean)
  const resumen = est ? resumenDe(Object.values(filas).filter(f => f.estrategiaId !== est.id || f.clave === claveAqui(est, f.listaId)), est) : null, elegida = mias.find(f => f.listaId === sel) || mias[0] || null, listo = leido && !!vistas

  const guardaFila = async (f) => { pon(p => ({ ...p, [f.clave]: { ...f, enHoy: !!p[f.clave]?.enHoy } })); await guardarCombinaciones(ctx(), [f]) }
  const calcula = async (cuales) => {
    para.current = false; setAvisos([]); setFallo(null)
    // §437, §451: también lo que da mantener cada lista (y todo el screener), si falta o es viejo: las referencias de la conclusión.
    await calculaCombinaciones({ pares: conReferencias({ pares: cuales.map(lista => ({ estrategia: est, lista })), filas: ref.current, ajustes }), vistas: vistas || [], ajustes, posicionesBase: posBase, base: ctx, apiFetch, universos: universos.current, para: () => para.current, filas: () => ref.current,
      guarda: guardaFila,
      onMarcha: siVivo(setMarcha), onAviso: siVivo(t => setAvisos(p => [...p, t])), onBase: siVivo(setFallo) })
    siVivo(setMarcha)(null)
  }
  const cab = (t, a = 'right', title) => <th key={t} title={title} style={{ ...td, textAlign: a, color: B.secundario, fontWeight: 600, fontSize: 12, background: B.cabecera, whiteSpace: 'normal' }}>{t}</th>
  // §447: las listas de «Optimización»: las que sirven de prueba y las que ya tienen resultado. De entrada, la de la fila elegida.
  const listasOpt = listo ? listas.filter(l => l.tipo !== 'hoy' || mias.some(f => f.listaId === l.id)) : []
  const listaOpt = est && !esMantener(est) ? listasOpt.find(l => l.id === listaOptId) || listasOpt.find(l => l.id === elegida?.listaId) || listasOpt[0] || null : null
  const quieto = !!marcha || optimizando
  const abreOpt = (id) => { if (id) setListaOptId(id); setVista(true); setPestana('opt') }
  const eligeEstrategia = (id) => { setEstId(String(id)); setSel(null); setListaOptId(null); setAvisos([]); const s = tarjetas.find(x => String(x.id) === String(id)); if (s && esMantener(paraListas(s))) setPestana('listas') }
  const enOpt = pestana === 'opt' && !esMantener(est)
  // §472: lo que se lleva «Usar en un plan»: la lista de la fila elegida (en «Optimización», la suya; si con estas posiciones aún no hay ninguna calculada, la que lo estaba), las posiciones y quién entra antes.
  const listaUsar = !est ? null : enOpt ? listaOpt : listas.find(l => l.id === (elegida?.listaId || sel)) || null, mant = !!est && esMantener(est)
  const usaEnPlan = (destino) => onPaso3?.(tuya.id, listaUsar ? { ...destino, lista: listaParaPlan(listaUsar, mant ? null : posiciones) } : destino)
  const pes = (k, nombre, title, apagada = false) => <button key={k} type="button" role="tab" data-pestana-validar={k} aria-selected={enOpt === (k === 'opt')} disabled={apagada} title={title} onClick={() => k === 'opt' ? abreOpt() : setPestana('listas')}
    style={{ background: 'transparent', border: 'none', borderBottom: `3px solid ${enOpt === (k === 'opt') ? C.azul : 'transparent'}`, borderRadius: 0, padding: '8px 16px', fontFamily: B.letra, fontSize: 16, fontWeight: enOpt === (k === 'opt') ? 700 : 400, color: apagada ? B.apagado : enOpt === (k === 'opt') ? B.titulo : B.secundario, cursor: apagada ? 'default' : 'pointer' }}>{nombre}</button>
  return (
    <div style={S.pagina} data-pantalla="validar">
      <CabeceraPasos actual={2} estrategia={tuya?.name || null} onVolver={onVolver} bloqueada={!!marcha || optimizando} enlace={enlaceTesis?.('estrategia', tuya?.id)} onPaso={(n) => { if (n === 1) onPaso1?.(tuya) }} onUsar={est ? usaEnPlan : null} usarMotivo={est && !listo && !fallo ? 'Leyendo tus listas…' : null}
        usarCon={listaUsar ? `${listaUsar.nombre}${mant ? ', entera' : ` · ${posiciones} ${posiciones === 1 ? 'posición' : 'posiciones'} · entra antes la que más ha subido`}` : null}/>
      {!est ? <div style={{ ...S.secundario, marginTop: 12 }}>No tienes estrategias de tarjetas. Crea una en el paso 1.</div> : <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '10px 0 8px' }}>
          <span style={{ width: 340, maxWidth: '100%', pointerEvents: quieto ? 'none' : undefined, opacity: quieto ? 0.6 : 1 }}><SelectorEstrategia estrategias={tarjetas} valor={estId} onElige={eligeEstrategia} estiloBoton={{ ...S.boton, padding: '7px 10px' }}/></span>
          {!esMantener(est) && <PastillaVelas porDefecto={intervaloDe(est)} title="Las velas con las que se calcula"/>}
          {!esMantener(est) && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} title="Cuántos valores puede tener la cartera a la vez. Con 10, cada compra usa como mucho el 10 % del dinero; con 5, el 20 %.">Posiciones
            <input type="number" min={1} max={MAX_POSICIONES_PLAN} data-posiciones-validar aria-label="Posiciones" disabled={quieto} value={posTexto ?? posiciones} onChange={e => ponPosiciones(e.target.value)} onBlur={() => setPosTexto(null)} style={{ width: 58, background: B.fondo, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, color: B.texto, padding: '6px 7px', fontFamily: B.letra, fontSize: 14 }}/>
            {posHechas.length > 0 && <span style={{ ...S.apagado, fontSize: 13 }}>Ya calculadas: {posHechas.map(n => <button key={n} type="button" data-posiciones-hechas={n} disabled={quieto} title={`Ver los resultados con ${n} posiciones`} style={{ ...S.enlace, fontSize: 13, marginLeft: 4 }} onClick={() => { setPosTexto(null); ponPosiciones(String(n)); setPosTexto(null) }}>{n}</button>)}</span>}</span>}
          {resumen && <span data-resumen-listas={resumen.clave} style={{ ...S.chip(CHIP_LISTAS[resumen.clave]), fontSize: 14 }}>{resumen.texto}</span>}
        </div>
        <div role="tablist" aria-label="Validar" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${B.borde}`, margin: '0 0 16px', flexWrap: 'wrap' }}>
          {pes('listas', '¿Funciona en tus listas?')}{pes('opt', 'Optimización', esMantener(est) ? '«Buy&Hold» no tiene números que cambiar' : 'Si aguanta al cambiar un poco los números, y si hay otros claramente mejores', esMantener(est))}
        </div>
        <div data-panel-validar="listas" style={{ display: enOpt ? 'none' : undefined }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <span data-frase style={S.secundario}>{!resumen && antiguas.length ? 'Las cifras de abajo son de antes del cambio.' : listo || resumen ? fraseDe(resumen, sinCalcular.length) : fallo ? '' : 'Leyendo lo guardado…'}</span><Ayuda texto={AYUDA} etiqueta="Cómo se valida"/>
          {marcha ? <button type="button" data-parar style={S.boton} onClick={() => { para.current = true }}>■ Parar</button>
            : porHacer.length > 0 && !optimizando && <button type="button" data-boton="calcular-listas" disabled={!listo || !ctx} style={listo && ctx ? S.botonVerde : S.botonDesactivado} onClick={() => calcula(porHacer)}>▶ Calcular {porHacer.length === 1 ? 'la lista que falta' : `${porHacer.length} listas`}</button>}
        </div>
        {marcha && <div data-marcha style={{ marginBottom: 12 }}><div style={{ ...S.secundario, marginBottom: 5 }}>{marcha.hechas} de {marcha.total} · {marcha.nombre}… Puede tardar cerca de un minuto por lista.</div>
          <div style={{ height: 6, borderRadius: 3, background: B.borde }}><div style={{ width: `${marcha.hechas / Math.max(1, marcha.total) * 100}%`, height: '100%', borderRadius: 3, background: B.verde, transition: 'width .3s' }}/></div></div>}
        {!marcha && rehacer.length > 0 && <div role="status" data-aviso-antiguas style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', color: C.amarillo, border: `1px solid ${C.amarillo}`, borderRadius: 8, padding: '8px 12px', marginBottom: 12 }}>
          <span>⚠ {antiguaDe(antiguas[0]).split(':')[0]}. {rehacer.length === 1 ? 'Hay 1 lista con cifras de antes.' : `Hay ${rehacer.length} listas con cifras de antes.`}</span>
          <button type="button" data-boton="recalcular" disabled={!ctx || optimizando} style={S.boton} onClick={() => calcula(rehacer)}>↻ Volver a calcular {rehacer.length === 1 ? 'esa lista' : `esas ${rehacer.length}`}</button></div>}
        {fallo && <div role="status" data-fallo style={{ color: C.amarillo, marginBottom: 10 }}>⚠ {fallo}</div>}
        {avisos.map((a, i) => <div key={i} role="status" style={{ color: C.amarillo, marginBottom: 6 }}>⚠ No se ha podido probar. {a}</div>)}
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ ...S.tarjeta, flex: '3 1 520px', minWidth: 0 }}>
            <div style={{ overflowX: 'auto' }}><table data-tabla="validar" style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
              <thead><tr>{cab('Lista', 'left')}{cab('Conclusión', 'left', 'Qué hacer con la estrategia en esa lista. A la derecha, por qué')}{cab('CAGR', 'right', TITULO_CAGR)}{cab('Frente al S&P 500', 'right', 'Puntos al año de más o de menos que comprar y mantener el S&P 500')}{cab('Frente a la lista', 'right', 'Puntos al año de más o de menos que comprar la lista entera el primer día y mantenerla')}{cab('Frente al azar', 'right', 'Puntos al año de más que comprar esos mismos valores en días al azar. En rojo, la estrategia resta.')}{cab('Peor caída', 'right', TITULO_CAIDA)}{cab('Calculada')}{cab('')}</tr></thead>
              <tbody>
                {mias.map(f => { const r = resultadoDe(f, filas), ant = antiguaDe(f), az = frenteAlAzar(f), fl = frenteALaLista(f, filas[claveMantener(f.listaId)]), v = f.r[2] - f.sp.r[2], on = f === elegida
                  const lis = listas.find(l => l.id === f.listaId), viejo = ant ? { opacity: 0.45 } : null
                  return <tr key={f.clave} data-lista-validar={f.listaId} tabIndex={0} aria-selected={on} onClick={() => { if (!optimizando) setSel(f.listaId) }} onKeyDown={e => { if (e.key === 'Enter' && !optimizando) setSel(f.listaId) }} style={{ cursor: 'pointer', background: on ? B.siguienteFondo : undefined }}>
                    <td style={izq}>{f.lista}{listas.find(l => l.id === f.listaId)?.sinPasado && <span data-lista-sin-pasado title={`Ojo: ${listas.find(l => l.id === f.listaId).sinPasado}.`} style={{ color: C.amarillo, marginLeft: 5 }}>⚠</span>}</td><td style={izq}><span style={S.chip(CHIP_LISTAS[r])}>{RESULTADOS[r].nombre}</span>{ant && <span data-antigua title={ant} style={{ color: C.amarillo, marginLeft: 6 }}>⚠</span>}</td>
                    <td style={{ ...td, fontWeight: 700, ...viejo }}>{nu(f.r[2])} %</td><td style={{ ...td, ...viejo, color: v > 0 ? C.verde : C.rojo }}>{sg(v)}</td><td data-frente-lista title={fl == null ? 'Falta calcular «Buy&Hold de la lista» en esta lista' : undefined} style={{ ...td, ...viejo, color: fl == null ? B.apagado : fl > 0 ? C.verde : C.rojo }}>{fl == null ? '—' : sg(fl)}</td>
                    <td data-azar-validar title={az == null ? (f.tipo === 'hoy' ? 'Con una lista hecha hoy no se calcula' : 'No se calcula, porque no gana al índice') : undefined} style={{ ...td, ...viejo, color: az == null ? B.apagado : az > 0 ? C.verde : C.rojo }}>{az == null ? '—' : sg(az)}</td>
                    <td style={{ ...td, ...viejo, color: C.rojo }}>−{nu(f.d[2])} %</td><td style={{ ...td, color: B.secundario }}>{ant && lis && !marcha && !optimizando ? <button type="button" data-recalcular-una={f.listaId} disabled={!ctx} title={`${ant} Las cifras son del ${dia(f.cuando)}.`} style={{ ...S.enlace, fontSize: 13, color: C.amarillo, whiteSpace: 'normal' }} onClick={(e) => { e.stopPropagation(); calcula([lis]) }}>↻ Volver a calcular</button> : dia(f.cuando)}</td><td style={td}>{!esMantener(est) && <button type="button" data-optimizar={f.listaId} title="Ver si aguanta en esta lista al cambiar un poco los números" style={{ ...S.enlace, fontSize: 13 }} onClick={(e) => { e.stopPropagation(); abreOpt(f.listaId) }}>Optimizar ›</button>}</td></tr> })}
                {listo && sinCalcular.map(l => <tr key={l.id} data-sin-calcular={l.id} style={{ color: B.apagado }}><td style={izq}>{l.nombre}</td><td style={izq} colSpan={6}>Sin calcular</td><td style={td}>{!marcha && !optimizando && <button type="button" data-calcular-una={l.id} disabled={!ctx} title={`Calcular solo en ${l.nombre}`} style={{ ...S.enlace, fontSize: 13 }} onClick={() => calcula([l])}>Calcular</button>}</td><td style={td}>{!esMantener(est) && <button type="button" data-optimizar={l.id} title="Ver si aguanta en esta lista al cambiar un poco los números" style={{ ...S.enlace, fontSize: 13 }} onClick={(e) => { e.stopPropagation(); abreOpt(l.id) }}>Optimizar ›</button>}</td></tr>)}
                {!mias.length && !listo && <tr><td style={{ ...izq, color: B.secundario }} colSpan={9}>{fallo ? '—' : 'Leyendo lo guardado…'}</td></tr>}
              </tbody></table></div>
            <div style={{ ...S.apagado, padding: '10px 12px', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span>{esMantener(est) ? 'Toda la lista, a partes iguales' : `${posiciones} posiciones`} · {ajustes.capital.toLocaleString('es-ES')} € · {nu(ajustes.comisiones.compra, 2)} € por compra</span>
              {onCombinaciones && <button type="button" data-ir-combinaciones style={{ ...S.enlace, fontSize: 13 }} onClick={onCombinaciones}>Comparar con otras estrategias en «Mejores combinaciones» ›</button>}
            </div>
          </div>
          {elegida && <div style={{ flex: '3 1 440px', minWidth: 0, background: '#0d1520', color: '#e2eaf5', border: `1px solid ${B.borde}`, borderRadius: B.radioTarjeta, padding: 14 }}><DetalleSistema key={elegida.clave} f={elegida} filas={filas} estrategia={est} antigua={listo ? antiguaDe(elegida) : null} lista={buscaLista(listas, elegida.listaId)} vistas={vistas || []} base={ctx} apiFetch={apiFetch} universos={universos} ocupado={quieto} onCalculaTodas={listo && ctx ? () => calcula([listas.find(l => l.id === elegida.listaId)]) : null} onGuarda={guardaFila} estrategias={estrategias} onUsarLista={onPaso3 ? (id, lista) => onPaso3(id, { nuevo: true, lista }) : null}/></div>}
        </div>
        </div>
        {vista && !esMantener(est) && <div data-panel-validar="opt" style={{ display: enOpt ? undefined : 'none' }}>
          {listaOpt ? <OptimizacionListas key={`${est.id}|${listaOpt.id}|${posiciones}`} estrategia={est} lista={listaOpt} vistas={vistas || []} ajustes={ajustes} ctx={ctx} apiFetch={apiFetch} universos={universos} ocupado={!!marcha} onMarcha={siVivo(setOptimizando)} almacen={deps?.almacen || null}
            selectorLista={<span style={{ pointerEvents: quieto ? 'none' : undefined, opacity: quieto ? 0.6 : 1 }}><DesplegableBuscador data="lista-opt" tipo="lista" ancho={360} etiqueta={listaOpt.nombre} elegida={listaOpt.id} placeholder="Buscar una lista…" title="La lista en la que se prueban los números" onElige={setListaOptId}
              opciones={listasOpt.map(l => { const f = mias.find(x => x.listaId === l.id); return { valor: l.id, texto: l.nombre, nota: f && !antiguaDe(f) ? `${nu(f.r[2])} % al año` : 'sin calcular' } })}/></span>}
            caidaSp={Object.values(filas).find(f => Number.isFinite(f.sp?.d?.[2]))?.sp.d[2] ?? null} nombres={estrategias.map(s => s.name)} onGuardaNueva={onGuardaNueva ? (def, nombre, iv) => onGuardaNueva(tuya, def, nombre, iv) : null} onValidar={(id) => { eligeEstrategia(id); setPestana('listas') }}/>
            : <div style={S.secundario}>{fallo ? `⚠ ${fallo}` : 'Leyendo tus listas…'}</div>}
        </div>}
      </>}
    </div>
  )
}
