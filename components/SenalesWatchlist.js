// components/SenalesWatchlist.js — «Señales de la Watchlist» (§368; boceto bocetos/senales-watchlist.html, opción A).
//   useSenalesWatchlist  tus señales (lib/senales/guardadas.js) y, para los valores que se le pasan, «hace N velas» de cada una,
//                        pedido a /api/senales-watchlist de 10 en 10 (2 tandas a la vez), solo, sin botón. Lo calculado se guarda en
//                        memoria por señal y valor (vale mientras la señal no cambie; olvidaSenales lo vacía).
//   PastillasSenales     la línea de arriba de la lista: una pastilla por señal con cuántos valores la cumplen; pulsarla filtra.
//   VentanaSenal         «Nueva señal» / «Cambiar señal»: nombre, color, qué la da (catálogo o estrategia), velas, parpadeo, listas.
//   comoCondiciones / comoEstado  lo que esperan los puntos de colores de siempre de la Watchlist (pages/index.js), para no tocarlos.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MONO } from '../lib/utils'
import { hayConfigSupabase, ctxConSesion, fetchConSesion } from '../lib/supabase'
import { leerSenales, guardarSenal, borrarSenal, encenderSenal, sincronizaAviso } from '../lib/senales/guardadas'
import { validaSenal, valeEnLista } from '../lib/senales/watchlist'
import { aCadaValor, deCadaValor } from '../lib/replay/varios'
import FilasAlerta from './FilasAlerta'
import Ayuda from './BuilderAyuda'
import BuscadorEstrategia from './BuscadorEstrategia'
import { FilaVelas } from './BarraGrafico'
import { velasPorDefecto } from '../lib/condicionesSimulacion'

export const COLORES_SENAL = ['#00e5a0', '#ffd166', '#00d4ff', '#ff7eb3', '#9b72ff', '#ff4d6d', '#ff9a3c', '#7ec8e3']
const TANDA = 10, A_LA_VEZ = 2
const MEMORIA = new Map()   // `${huella de la señal}|${símbolo}` → resultado
export const olvidaSenales = () => MEMORIA.clear()
const huella = (s) => JSON.stringify({ f: s.fuente, v: s.velas })

const pideDeVerdad = async (senales, simbolos) => {
  const r = await fetchConSesion('/api/senales-watchlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ senales, simbolos }) },
    (jwt) => ({ 'Content-Type': 'application/json', ...(jwt ? { 'x-supa-jwt': jwt } : {}) }))
  if (!r.ok) { let m = ''; try { m = (await r.json())?.error || '' } catch (_) {} throw new Error(m || `HTTP ${r.status}`) }
  return (await r.json()).resultados || {}
}

// simbolos: los valores que se ven; listaDe(símbolo) → ids de sus listas (para «en qué listas vale»).
export function useSenalesWatchlist({ ctx: ctxProp, simbolos = [], listaDe = () => [], pide = pideDeVerdad } = {}) {
  const ctx = useMemo(() => (ctxProp !== undefined ? ctxProp : hayConfigSupabase() ? ctxConSesion() : null), [ctxProp])
  const [senales, setSenales] = useState([])
  const [error, setError] = useState(null)
  const [vuelta, setVuelta] = useState(0)           // sube cada vez que llega algo calculado
  const [progreso, setProgreso] = useState(null)    // { hechos, total } mientras calcula
  const vivo = useRef(true)
  const leidas = useRef(false)   // ya se leyó algo (no vacío)
  const recarga = useCallback(async () => {
    if (!ctx) return
    try { const s = await leerSenales(ctx); if (s.length) leidas.current = true; if (vivo.current) { setSenales(s); setError(null) } } catch (e) { if (vivo.current) setError(e.message) }
  }, [ctx])
  useEffect(() => { vivo.current = true; recarga(); return () => { vivo.current = false } }, [recarga])
  // Al arrancar la página la sesión puede no estar lista aún (la lectura sale vacía): si sale vacía se reintenta a los 2, 5 y 10 s;
  // además se relee cada minuto y al volver a la pestaña (como las alertas).
  useEffect(() => {
    if (!ctx) return
    const ts = [2000, 5000, 10000].map(ms => setTimeout(() => { if (vivo.current && !leidas.current) recarga() }, ms))
    const t = setInterval(recarga, 60 * 1000)
    const v = () => { if (document.visibilityState === 'visible') recarga() }
    document.addEventListener('visibilitychange', v)
    return () => { ts.forEach(clearTimeout); clearInterval(t); document.removeEventListener('visibilitychange', v) }
  }, [ctx, recarga])
  const activas = useMemo(() => senales.filter(s => s.activa), [senales])
  const clave = activas.map(s => s.id + huella(s)).join('·') + '|' + simbolos.join(',')
  useEffect(() => {
    if (!activas.length || !simbolos.length) return
    let cortar = false
    const faltan = simbolos.filter(sym => activas.some(s => !MEMORIA.has(huella(s) + '|' + sym)))
    if (!faltan.length) return
    const tandas = []
    for (let i = 0; i < faltan.length; i += TANDA) tandas.push(faltan.slice(i, i + TANDA))
    let hechos = 0
    setProgreso({ hechos: 0, total: faltan.length })
    const una = async (t) => {
      const pedir = activas.map(s => ({ ...s, id: String(s.id) }))
      try {
        const r = await pide(pedir, t)
        for (const sym of t) for (const s of activas) MEMORIA.set(huella(s) + '|' + sym, r?.[sym]?.[String(s.id)] ?? null)
      } catch (e) { for (const sym of t) for (const s of activas) MEMORIA.set(huella(s) + '|' + sym, { error: e.message }) }
      hechos += t.length
      if (!cortar && vivo.current) { setProgreso(hechos >= faltan.length ? null : { hechos, total: faltan.length }); setVuelta(v => v + 1) }
    }
    ;(async () => { let i = 0; await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, tandas.length) }, async () => { while (i < tandas.length && !cortar) await una(tandas[i++]) })) })()
    return () => { cortar = true; if (vivo.current) setProgreso(null) }
  }, [clave])   // eslint-disable-line react-hooks/exhaustive-deps
  // { símbolo: { idSeñal: { hace, fecha, tipo } | null | { error } } }, solo de las señales que valen en alguna lista del valor.
  const estados = useMemo(() => {
    const o = {}
    for (const sym of simbolos) {
      o[sym] = {}
      const ls = listaDe(sym) || []
      for (const s of activas) {
        if (s.listas && !ls.some(l => valeEnLista(s, l))) continue
        const k = huella(s) + '|' + sym
        if (MEMORIA.has(k)) o[sym][s.id] = MEMORIA.get(k)
      }
    }
    return o
  }, [clave, vuelta])   // eslint-disable-line react-hooks/exhaustive-deps
  // §369: al guardar, borrar o encender, su aviso («🔔 Avisarme») se deja como diga la señal.
  const guardar = useCallback(async (s) => { const g = await guardarSenal(ctx, s); await sincronizaAviso(ctx, g); setSenales(xs => (xs.some(x => x.id === g.id) ? xs.map(x => (x.id === g.id ? g : x)) : [...xs, g])); return g }, [ctx])
  const borrar = useCallback(async (id) => { setSenales(xs => xs.filter(x => x.id !== id)); try { await sincronizaAviso(ctx, { id, avisar: false }); await borrarSenal(ctx, id) } finally { recarga() } }, [ctx, recarga])
  const encender = useCallback(async (id, activa) => { const s = senales.find(x => x.id === id); setSenales(xs => xs.map(x => (x.id === id ? { ...x, activa } : x))); try { await encenderSenal(ctx, id, activa); if (s?.avisar) await sincronizaAviso(ctx, { ...s, activa }) } finally { recarga() } }, [ctx, recarga, senales])
  return { senales, activas, estados, progreso, error, guardar, borrar, encender, recarga }
}

// Para los puntos de siempre (pages/index.js): condiciones { id, name, active, params: { color, blinkCandles } } y estado { active, bars }.
export const comoCondiciones = (senales) => senales.map(s => ({ id: s.id, name: s.nombre, active: s.activa, params: { color: s.color, blinkCandles: s.parpadea } }))
export function comoEstado(estados) {
  const o = {}
  for (const [sym, m] of Object.entries(estados || {})) {
    o[sym] = {}
    for (const [id, r] of Object.entries(m)) o[sym][id] = r?.error ? { active: null, bars: null, error: r.error } : r ? { active: true, bars: r.hace, fecha: r.fecha } : { active: false, bars: null }
  }
  return o
}
// Cuántos valores cumplen cada señal (de los que se ven).
export const cuantosCumplen = (estados, id) => Object.values(estados || {}).filter(m => m?.[id] && !m[id].error && m[id].hace != null).length

// §372: cabecera «Señales» con su ⚙ (todas tus señales, también las apagadas) y un ✎ en cada pastilla.
export function PastillasSenales({ senales, estados, filtro, onFiltro, onNueva, onEditar, onAjustes, progreso }) {
  return (
    <div data-pastillas-senales style={{ padding: '4px 10px 5px', borderBottom: '1px solid var(--border)', fontFamily: MONO }}>
      {/* §374: el ⚙ en la línea del título, no en una fila suya */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
        <span style={{ fontSize: 10, color: 'var(--text3)', letterSpacing: '0.05em' }}>SEÑALES</span>
        {progreso && <span style={{ fontSize: 10, color: 'var(--text3)' }}>⟳ {progreso.hechos}/{progreso.total}</span>}
        {onAjustes && <button type="button" data-ajustes-senales onClick={onAjustes} title="Tus señales: encender, apagar, cambiar, borrar o crear" style={{ marginLeft: 'auto', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text2)', borderRadius: 4, padding: '0 6px', fontSize: 13, cursor: 'pointer', lineHeight: '18px' }}>⚙</button>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
      {senales.filter(s => s.activa).map(s => {
        const on = filtro === s.id, n = cuantosCumplen(estados, s.id)
        return (
          <span key={s.id} data-pastilla={s.id} onClick={() => onFiltro(on ? null : s.id)} onDoubleClick={() => onEditar?.(s)}
            title={`${s.nombre}: ${n} ${n === 1 ? 'valor la cumple' : 'valores la cumplen'} ahora. Pulsa para quedarte con ellos (del más reciente al más antiguo); otra vez, para quitarlo. Doble clic: cambiarla.`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '1px 8px', borderRadius: 999, fontSize: 10.5, cursor: 'pointer', userSelect: 'none',
              border: `1px solid ${on ? '#4c9aff' : 'var(--border)'}`, background: on ? 'rgba(76,154,255,0.18)' : 'var(--bg3)', color: on ? '#4c9aff' : 'var(--text)' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.color || COLORES_SENAL[0] }} />{s.nombre} · {n}{s.avisar ? ' 🔔' : ''}
            <span data-editar-pastilla={s.id} role="button" title="Cambiar o borrar la señal" onClick={(e) => { e.stopPropagation(); onEditar?.(s) }} style={{ marginLeft: 2, color: 'var(--text3)', fontSize: 11, lineHeight: 1 }}>✎</span>
          </span>)
      })}
      <button type="button" data-nueva-senal onClick={onNueva} title="Crear una señal: un punto de color en cada valor cuando se cumpla una condición del catálogo o salga la señal de una estrategia"
        style={{ background: 'transparent', border: '1px dashed var(--border)', color: '#4c9aff', fontFamily: MONO, fontSize: 10.5, padding: '1px 8px', borderRadius: 999, cursor: 'pointer' }}>＋ Señal</button>
      </div>
    </div>)
}

export const SENAL_NUEVA = Object.freeze({ nombre: '', color: COLORES_SENAL[0], velas: 'diarias', parpadea: 3, listas: null, avisar: false, activa: true, fuente: { filas: [] } })
const AYUDA = 'Una señal pone un punto de color en cada valor de la Watchlist cuando se cumple.\n\n'
  + '• El número del punto dice hace cuántas velas empezó (0 = la última vela cerrada). Ej.: «cierre sobre su EMA 200» con un 4 = lleva 4 velas encima, desde la 5.ª contando hacia atrás.\n'
  + '• Si la condición solo vale la vela en que pasa (un cruce, una ruptura), el número dice hace cuántas velas pasó, si fue en las últimas 20.\n'
  + '• Se cuentan las velas CERRADAS: la de hoy entra cuando cierra Nueva York.\n'
  + '• «Cada valor de la lista»: la condición se mira en cada valor, con sus velas. Un índice (SPY, QQQ…) vale igual para todos.'

// estrategias: [{ id, name, definition, params }] (solo las de tarjetas); listas: [{ id, name }]; ejemplo: un símbolo de la lista.
export function VentanaSenal({ inicial, ejemplo = 'AAPL', estrategias = [], listas = [], onGuardar, onBorrar, onCerrar }) {
  const ej = String(ejemplo || 'AAPL').toUpperCase()
  const [s, setS] = useState(() => ({ ...SENAL_NUEVA, ...(inicial || {}) }))
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState(null)
  const [textoEst, setTextoEst] = useState(() => estrategias.find(e => String(e.id) === String(inicial?.fuente?.estrategia?.id))?.name || '')
  const tipo = s.fuente?.estrategia ? 'estrategia' : 'catalogo'
  const pon = (c) => setS(x => ({ ...x, ...c }))
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-catalogo-alerta]')) { e.stopPropagation(); onCerrar() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onCerrar])
  const filasPantalla = useMemo(() => (s.fuente?.filas ? deCadaValor({ tipo: 'condicion', filas: s.fuente.filas }, ej).filas : []), [s.fuente, ej])
  const errores = validaSenal(s)
  const guarda = async () => { if (errores.length) return; setGuardando(true); setFallo(null); try { await onGuardar(s); onCerrar() } catch (e) { setFallo(e.message); setGuardando(false) } }
  const est = estrategias.find(e => String(e.id) === String(s.fuente?.estrategia?.id))
  // §399: al elegir una estrategia, sus velas por defecto (sin ellas, diarias); luego se pueden cambiar.
  const ponEstrategia = (id) => { const e = estrategias.find(x => String(x.id) === String(id)); pon({ velas: e && velasPorDefecto(e) === 'semanal' ? 'semanales' : 'diarias', fuente: e ? { estrategia: { id: e.id, definition: e.definition, params: e.params } } : { estrategia: {} } }) }
  const lb = { fontSize: 11, color: 'var(--text3)', minWidth: 130 }
  const fila = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '7px 0' }
  const seg = (on) => ({ background: on ? 'rgba(76,154,255,0.18)' : 'var(--bg3)', border: `1px solid ${on ? '#4c9aff' : 'var(--border)'}`, color: on ? '#4c9aff' : 'var(--text2)', fontFamily: MONO, fontSize: 11, padding: '2px 10px', cursor: 'pointer' })
  const listaTxt = !s.listas ? 'todas tus listas' : s.listas.length === 1 ? `la lista «${listas.find(l => String(l.id) === String(s.listas[0]))?.name || '?'}»` : `${s.listas.length} listas`
  const que = tipo === 'estrategia' ? (est ? `sale la señal de compra de «${est.name}»` : 'sale la señal de compra de la estrategia') : (s.fuente?.filas?.length ? 'se cumplen las condiciones de arriba' : 'se cumplan las condiciones que elijas')
  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar() }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 990, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div data-ventana-senal style={{ width: 640, maxWidth: '94vw', maxHeight: '92vh', overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, fontFamily: MONO, boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{inicial?.id ? 'Cambiar señal' : 'Nueva señal'}</span>
          <Ayuda texto={AYUDA} etiqueta="Señales" />
        </div>
        <div style={fila}><span style={lb}>Nombre</span>
          <input data-nombre-senal value={s.nombre} onChange={e => pon({ nombre: e.target.value })} placeholder="Cruce de medias 10/20" style={{ flex: 1, minWidth: 200, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontFamily: MONO, fontSize: 12, padding: '3px 6px', borderRadius: 3 }} />
          <span style={{ display: 'flex', gap: 4 }}>{COLORES_SENAL.map(c => <span key={c} data-color-senal={c} onClick={() => pon({ color: c })} style={{ width: 14, height: 14, borderRadius: '50%', background: c, cursor: 'pointer', outline: s.color === c ? '2px solid #fff' : 'none' }} />)}</span>
        </div>
        <div style={fila}><span style={lb}>Qué la da</span>
          <span style={{ display: 'inline-flex' }}>
            <button type="button" data-tipo-senal="catalogo" style={{ ...seg(tipo === 'catalogo'), borderRadius: '4px 0 0 4px' }} onClick={() => tipo !== 'catalogo' && pon({ fuente: { filas: [] } })}>Condiciones del catálogo</button>
            <button type="button" data-tipo-senal="estrategia" style={{ ...seg(tipo === 'estrategia'), borderRadius: '0 4px 4px 0' }} onClick={() => tipo !== 'estrategia' && pon({ velas: 'diarias', fuente: { estrategia: {} } })}>Señal de una estrategia</button>
          </span>
        </div>
        {tipo === 'catalogo' && <>
          <div style={{ fontSize: 10.5, color: 'var(--text3)', margin: '2px 0 4px' }}>«Cada valor de la lista» = la condición se mira en cada valor, con sus velas. También puedes elegir un índice (SPY, QQQ…), que vale igual para todos. Los patrones (base ajustada, taza, bandera, retroceso, triángulo, estructura, base plana, VCP, pivote) están en el catálogo, en «Rupturas».</div>
          <FilasAlerta simbolo={ej} textoValor="Cada valor de la lista" filas={filasPantalla} para="señal" conO onCambia={(fs) => pon({ fuente: { filas: aCadaValor({ tipo: 'condicion', filas: fs }, ej).filas } })} />
        </>}
        {tipo === 'estrategia' && <div style={fila}><span style={lb}>Estrategia</span>
          <BuscadorEstrategia grupos={[{ titulo: '', estrategias }]} texto={textoEst} onTexto={setTextoEst} elegida={s.fuente?.estrategia?.id ?? null} onElige={x => ponEstrategia(x.id)} etiqueta="La estrategia" dato="estrategia-senal" style={{ flex: 1, minWidth: 220 }}/>
          <span style={{ fontSize: 10.5, color: 'var(--text3)' }}>(de tarjetas)</span></div>}
        <div style={fila}><span style={lb}>Velas</span>
          <span style={{ display: 'inline-flex' }}>
            {tipo === 'estrategia' && est
              ? <FilaVelas valor={s.velas === 'semanales' ? 'semanal' : 'diario'} porDefecto={velasPorDefecto(est)} nombre={est.name} data="velas-senal" onCambia={k => pon({ velas: k === 'semanal' ? 'semanales' : 'diarias' })}/>
              : [['diarias', 'Diarias'], ['semanales', 'Semanales']].map(([v, t], k) => <button key={v} type="button" data-velas-senal={v} style={{ ...seg(s.velas === v), borderRadius: k ? '0 4px 4px 0' : '4px 0 0 4px' }} onClick={() => pon({ velas: v })}>{t}</button>)}
          </span>
          <span style={{ fontSize: 10.5, color: 'var(--text3)' }}>{tipo === 'estrategia' ? 'con las que se calcula la estrategia y se cuenta «hace N velas» (★ = las suyas; con semanales, solo semanas ya cerradas)' : 'en las que se cuenta «hace N velas»'}</span></div>
        <div style={fila}><span style={lb}>Parpadea si empezó hace</span>
          <input data-parpadea type="number" min={0} max={50} value={s.parpadea} onChange={e => { const n = parseInt(e.target.value, 10); if (Number.isFinite(n)) pon({ parpadea: Math.max(0, Math.min(50, n)) }) }} style={{ width: 50, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontFamily: MONO, fontSize: 12, padding: '2px 4px', borderRadius: 3, textAlign: 'center' }} />
          <span style={{ fontSize: 11, color: 'var(--text2)' }}>velas o menos</span></div>
        <div style={fila}><span style={lb}>En qué listas</span>
          <select data-listas-senal value={s.listas ? String(s.listas[0]) : ''} onChange={e => pon({ listas: e.target.value ? [e.target.value] : null })} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontFamily: MONO, fontSize: 12, padding: '3px 6px', borderRadius: 3 }}>
            <option value="">Todas</option>
            {listas.map(l => <option key={l.id} value={String(l.id)}>Solo «{l.name}»</option>)}
          </select></div>
        <div style={fila}><label title="Te avisa (pestaña «Alertas» y notificación de Windows) tras el cierre de Nueva York, con los valores en los que la señal empiece ese día" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text)', cursor: 'pointer' }}>
          <input type="checkbox" data-avisar-senal checked={!!s.avisar} onChange={e => pon({ avisar: e.target.checked })} style={{ margin: 0, width: 'auto' }} />🔔 Avisarme cuando empiece en un valor de {s.listas ? 'esa lista' : 'mis listas'}</label></div>
        <div data-asi-se-lee-senal style={{ background: 'rgba(76,154,255,0.08)', borderLeft: '3px solid #4c9aff', padding: '6px 10px', borderRadius: 4, fontSize: 11.5, color: 'var(--text2)', marginTop: 8 }}>
          <b>Así se lee:</b> en {listaTxt}, cada valor lleva un punto «{s.nombre || 'sin nombre'}» cuando {que} (velas {s.velas}); el número dice hace cuántas velas empezó y parpadea si fue hace {s.parpadea} o menos.{s.avisar ? ' Y te aviso (pestaña «Alertas» y notificación de Windows) cada día tras el cierre de Nueva York, con los valores en los que empiece ese día.' : ''}
        </div>
        {(errores.length > 0 || fallo) && <div data-errores-senal style={{ color: '#ff4d6d', fontSize: 11, marginTop: 6 }}>{fallo || errores[0]}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
          {inicial?.id && onBorrar && <button type="button" data-borrar-senal onClick={async () => { await onBorrar(inicial.id); onCerrar() }} title="Borrar esta señal" style={{ marginRight: 'auto', background: 'transparent', border: '1px solid rgba(255,77,109,0.5)', color: '#ff4d6d', fontFamily: MONO, fontSize: 12, padding: '4px 12px', borderRadius: 4, cursor: 'pointer' }}>🗑 Borrar</button>}
          <button type="button" onClick={onCerrar} style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text2)', fontFamily: MONO, fontSize: 12, padding: '4px 12px', borderRadius: 4, cursor: 'pointer' }}>Cancelar</button>
          <button type="button" data-guardar-senal disabled={!!errores.length || guardando} onClick={guarda} style={{ background: errores.length ? 'var(--bg3)' : '#4c9aff', border: 'none', color: errores.length ? 'var(--text3)' : '#0b0f16', fontFamily: MONO, fontSize: 12, fontWeight: 700, padding: '4px 14px', borderRadius: 4, cursor: errores.length ? 'default' : 'pointer' }}>{guardando ? 'Guardando…' : 'Guardar señal'}</button>
        </div>
      </div>
    </div>)
}

// La lista de tus señales (§372: en la ventana del ⚙ de la cabecera «Señales»): encender / apagar,
// cambiar (✎, abre la ventana; desde ella se borra) y «＋ Nueva señal».
export function ListaSenales({ senalesWl, estrategias = [], listas = [], ejemplo = 'AAPL' }) {
  const [ventana, setVentana] = useState(null)
  const { senales = [], guardar, borrar, encender, error } = senalesWl || {}
  return (
    <div data-lista-senales style={{ fontFamily: MONO, fontSize: 11 }}>
      {error && <div style={{ color: '#ff4d6d', marginBottom: 6 }}>⚠ {error}</div>}
      {!senales.length && <div style={{ color: 'var(--text3)', marginBottom: 6 }}>Aún no tienes señales.</div>}
      {senales.map(s => (
        <div key={s.id} data-fila-senal={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderBottom: '1px solid var(--border)', opacity: s.activa ? 1 : 0.5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: s.color || COLORES_SENAL[0], flexShrink: 0 }} />
          <span style={{ flex: 1, color: 'var(--text)' }}>{s.avisar ? '🔔 ' : ''}{s.nombre}<span style={{ color: 'var(--text3)' }}> · {s.velas}{s.listas ? ` · solo «${listas.find(l => String(l.id) === String(s.listas[0]))?.name || '?'}»` : ''}</span></span>
          <label title={s.activa ? 'Encendida: sale en la Watchlist' : 'Apagada: no sale'} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 4, cursor: 'pointer', color: 'var(--text2)' }}>
            <input type="checkbox" data-encender-senal={s.id} checked={s.activa} onChange={e => encender(s.id, e.target.checked)} style={{ margin: 0, width: 'auto' }} />{s.activa ? 'Encendida' : 'Apagada'}</label>
          <button type="button" data-editar-senal={s.id} onClick={() => setVentana({ inicial: s })} title="Cambiar la señal" style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text2)', fontFamily: MONO, fontSize: 10, padding: '1px 6px', borderRadius: 3, cursor: 'pointer' }}>✎</button>
        </div>))}
      <button type="button" data-nueva-senal onClick={() => setVentana({ inicial: null })} style={{ marginTop: 8, background: 'rgba(76,154,255,0.1)', border: '1px solid #4c9aff', color: '#4c9aff', fontFamily: MONO, fontSize: 11, padding: '3px 10px', borderRadius: 4, cursor: 'pointer' }}>＋ Nueva señal</button>
      {ventana && <VentanaSenal inicial={ventana.inicial} ejemplo={ejemplo} estrategias={estrategias} listas={listas} onGuardar={guardar} onBorrar={borrar} onCerrar={() => setVentana(null)} />}
    </div>)
}

// §372: la ventana del ⚙ de «Señales»: todas tus señales (también las apagadas). Esc o pulsar fuera la cierra.
export function VentanaListaSenales({ onCerrar, ...props }) {
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-ventana-senal]')) { e.stopPropagation(); onCerrar() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onCerrar])
  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar() }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 980, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div data-ventana-lista-senales style={{ width: 520, maxWidth: '94vw', maxHeight: '86vh', overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: 14, fontFamily: MONO, boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Tus señales</span>
          <button type="button" onClick={onCerrar} title="Cerrar" style={{ background: 'transparent', border: 'none', color: 'var(--text3)', fontSize: 16, cursor: 'pointer' }}>✕</button>
        </div>
        <ListaSenales {...props} />
      </div>
    </div>)
}
