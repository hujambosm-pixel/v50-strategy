// components/BarraGrafico.js — la barra de arriba del gráfico, al estilo de TradingView pero con color (docs/builder.md §395;
// boceto bocetos/velas-por-defecto.html, pestaña «La mezcla», estilo «Con color», decidido por Sergi el 15/12).
//   · FilaVelas: las temporalidades en un bloque (15m 1h 4h D W M). Las que aún no existen, en gris con «Llegará más adelante».
//     La ★ marca las velas POR DEFECTO de la estrategia (porDefecto: 'diario' | 'semanal' | null = sin velas por defecto, sin ★).
//     La elegida va en AZUL si son las suyas (o si no tiene) y en ÁMBAR si son otras: así se ve en toda la app si la estrategia
//     se está calculando con sus velas o con otras.
//     §413: `soloVer` = temporalidades que se pueden VER aunque la estrategia aún no se calcule con ellas (el gráfico grande:
//     15m, 1h, 4h y M). Elegida una de ellas va en GRIS AZULADO (ni suya ni otra: la estrategia no se dibuja).
//   · BotonBarra: «Indicadores» (morado), «Alerta» (ámbar) y «Replay» (cian), con su icono.
import { T } from '../lib/tono'   // §435: el tono claro
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const TEMPORALIDADES = Object.freeze([
  ['15m', '15m', false], ['1h', '1h', false], ['4h', '4h', false],
  ['diario', 'D', true], ['semanal', 'W', true], ['mensual', 'M', false],
])
const NOMBRE = Object.freeze({ diario: 'Diarias', semanal: 'Semanales', mensual: 'Mensuales', '15m': '15 minutos', '1h': '1 hora', '4h': '4 horas' })
export { TEMPORALIDADES }

// El color de la elegida: 'suya' (azul) o 'otra' (ámbar). Sin velas por defecto, siempre azul.
export const claseVelas = (valor, porDefecto) => (porDefecto && valor !== porDefecto ? 'otra' : 'suya')

export function tituloVelas(valor, porDefecto, nombre) {
  const n = NOMBRE[valor] || valor
  if (!porDefecto) return `${n}${nombre ? ` · «${nombre}» no tiene velas por defecto` : ''}`
  if (valor === porDefecto) return `${n} · las de ${nombre ? `«${nombre}»` : 'la estrategia'} por defecto`
  return `${n} · ${nombre ? `«${nombre}»` : 'la estrategia'} va por defecto con ${NOMBRE[porDefecto].toLowerCase()}: aquí se calcula con otras velas`
}

const AZUL = 'linear-gradient(180deg,#3d8ef5,#2563c9)', AMBAR = 'linear-gradient(180deg,#f5b94a,#d4901d)'

export const SOLO_VER = Object.freeze({ '15m': 'velas de 15 minutos', '1h': 'velas de 1 hora', '4h': 'velas de 4 horas', mensual: 'velas mensuales' })
const GRIS = 'linear-gradient(180deg,#5b6b86,#3f4b60)'

export function FilaVelas({ valor, porDefecto = null, nombre = '', onCambia, mini = false, data = 'fila-velas', soloVer = null, enReplay = false, solo = null }) {   // §418: solo = las temporalidades que se ofrecen (todas se pueden elegir)
  const alto = mini ? 20 : 22
  return (
    <span data-fila={data} style={{ display: 'inline-flex', gap: 1, background: 'var(--bd-cabecera, #10131a)', border: '1px solid var(--bd-borde, #2f3444)', borderRadius: 7, padding: 2, flexShrink: 0, pointerEvents: 'all' }}>
      {TEMPORALIDADES.filter(([k]) => !solo || solo.includes(k)).map(([k, t, existe]) => {
        const hay = existe || !!solo
        const ver = !hay && !!soloVer?.includes(k), puede = hay || ver
        const on = k === valor, otra = on && !ver && claseVelas(k, porDefecto) === 'otra', def = k === porDefecto
        return (
          <button key={k} type="button" disabled={!puede} data-velas={k} data-elegida={on ? (ver ? 'ver' : otra ? 'otra' : 'suya') : undefined} data-por-defecto={def ? '' : undefined}
            onClick={() => { if (puede && !on) onCambia?.(k) }}
            title={ver && enReplay ? `${NOMBRE[k]}: empieza un Replay nuevo con ellas` : ver ? `${NOMBRE[k]}: se ven las velas, el volumen y tus indicadores; la estrategia aún no se calcula con ellas` : !hay ? `${NOMBRE[k]}: llegará más adelante` : tituloVelas(k, porDefecto, nombre)}
            style={{ position: 'relative', minWidth: mini ? 24 : 28, height: alto, padding: mini ? '0 5px' : '0 7px', border: 'none', borderRadius: 5,
              fontSize: mini ? 11 : 12, fontWeight: 600, lineHeight: `${alto}px`, cursor: puede ? 'pointer' : 'not-allowed',
              background: on ? (ver ? GRIS : otra ? AMBAR : AZUL) : 'transparent', color: on ? (otra ? '#1d1606' : '#fff') : puede ? 'var(--bd-texto, #d1d4dc)' : 'var(--bd-apagado, #5d6273)', opacity: puede ? 1 : 0.55,
              boxShadow: on ? `0 0 0 1px ${ver ? '#8fa3c4' : otra ? '#ffd27a' : '#5aa5ff'} inset` : 'none' }}>
            {t}
            {def && <span aria-hidden="true" style={{ position: 'absolute', top: -6, right: -3, fontSize: mini ? 9 : 10, color: '#ffd166', textShadow: '0 0 3px #000', lineHeight: 1 }}>★</span>}
          </button>)
      })}
    </span>)
}

const ESTILOS = Object.freeze({
  ind: { color: '#c9a7ff', icono: '#a371f7', fondo: 'rgba(163,113,247,0.10)', borde: 'rgba(163,113,247,0.45)', hover: 'rgba(163,113,247,0.22)' },
  ale: { color: '#ffd27a', icono: '#f2b84b', fondo: 'rgba(242,184,75,0.10)', borde: 'rgba(242,184,75,0.45)', hover: 'rgba(242,184,75,0.22)' },
  rep: { color: '#7fe3ef', icono: '#26c6da', fondo: 'rgba(38,198,218,0.10)', borde: 'rgba(38,198,218,0.45)', hover: 'rgba(38,198,218,0.22)' },
})
const ICONOS = Object.freeze({
  ind: <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 20h18"/><path d="M5 16l4-5 4 3 6-8"/></svg>,
  ale: <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2M5 4l-2 2M19 4l2 2"/></svg>,
  rep: <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M11 6v12L3 12zM20 6v12l-8-6z"/></svg>,
})

export function BotonBarra({ tipo, activo = false, onClick, title, children, ...resto }) {
  const e = ESTILOS[tipo]
  return (
    <button type="button" onClick={onClick} title={title} {...resto}
      onMouseOver={ev => { ev.currentTarget.style.background = T(e.hover) }} onMouseOut={ev => { ev.currentTarget.style.background = T(activo ? e.hover : e.fondo) }}
      style={{ pointerEvents: 'all', display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 9px', borderRadius: 6, cursor: 'pointer', flexShrink: 0,
        background: activo ? e.hover : e.fondo, border: `1px solid ${activo ? e.color : e.borde}`, color: e.color, fontSize: 12, fontWeight: 600, lineHeight: 1 }}>
      <span style={{ color: e.icono, display: 'inline-flex' }}>{ICONOS[tipo]}</span>{children}
    </button>)
}

// §396: un desplegable con BUSCADOR (norma de la app: todo desplegable busca por texto, sin distinguir mayúsculas ni acentos, con ✕
// para limpiar). Se usa para la estrategia activa de la barra del gráfico (verde) y para la «Señal» del Replay (cian).
//   opciones: [{ valor, texto, grupo?, nota? }] (los grupos salen en el orden en que aparecen); elegida: valor; onElige(valor).
//   etiqueta: lo que dice el botón (sin elegida: vacio); prefijo: delante («Señal:»).
const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const COLORES_DESPLEGABLE = Object.freeze({
  est: { color: '#7ee2a0', fondo: 'rgba(52,163,65,0.10)', borde: 'rgba(52,163,65,0.55)', marca: '#00e5a0', act: 'rgba(52,163,65,0.18)' },
  senal: { color: '#7fe3ef', fondo: 'rgba(38,198,218,0.10)', borde: 'rgba(38,198,218,0.55)', marca: '#26c6da', act: 'rgba(38,198,218,0.18)' },
  lista: { color: '#9ccbff', fondo: 'rgba(88,166,255,0.10)', borde: 'rgba(88,166,255,0.55)', marca: '#58a6ff', act: 'rgba(88,166,255,0.18)' },   // §447
})
export const filtraOpciones = (opciones, q) => {
  const ps = sinAcentos(q).split(/\s+/).filter(Boolean)
  return (opciones || []).filter(o => { const t = sinAcentos(`${o.texto} ${o.grupo || ''} ${o.nota || ''}`); return ps.every(p => t.includes(p)) })
}
// §397: dónde se abre la lista: debajo del botón si cabe; si no (p. ej. la barra del Replay, abajo del todo), hacia ARRIBA.
export const sitioLista = (b, ancho, alto) => {
  const left = Math.max(4, Math.min(b.left, ancho - 348))
  const abajo = alto - b.bottom - 8, arriba = b.top - 8
  if (abajo >= 380 || abajo >= arriba) return { top: b.bottom + 4, left, alto: Math.max(120, Math.min(380, abajo)) }
  return { bottom: alto - b.top + 4, left, alto: Math.max(120, Math.min(380, arriba)) }
}
export function DesplegableBuscador({ opciones = [], elegida = null, onElige, etiqueta = '', prefijo = '', vacio = 'Elige…', tipo = 'est', title = '', placeholder = 'Escribe para buscar…', data = 'desplegable', ancho = 240 }) {
  const [abierto, setAbierto] = useState(false)
  const [q, setQ] = useState('')
  const entrada = useRef(null), boton = useRef(null)
  const [pos, setPos] = useState({ top: 0, left: 0, alto: 380 })
  const c = COLORES_DESPLEGABLE[tipo] || COLORES_DESPLEGABLE.est
  useEffect(() => { if (abierto) { setQ(''); setTimeout(() => entrada.current?.focus({ preventScroll: true }), 0) } }, [abierto])
  const vis = filtraOpciones(opciones, q)
  const grupos = []
  for (const o of vis) { const g = o.grupo || ''; let x = grupos.find(y => y.g === g); if (!x) grupos.push(x = { g, os: [] }); x.os.push(o) }
  const elige = (v) => { setAbierto(false); onElige?.(v) }
  return (
    <span style={{ position: 'relative', flexShrink: 0, pointerEvents: 'all' }} data-desplegable={data}>
      <button type="button" ref={boton} onClick={() => { const b = boton.current?.getBoundingClientRect(); if (b) setPos(sitioLista(b, window.innerWidth, window.innerHeight)); setAbierto(a => !a) }} title={title} data-boton-desplegable={data}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, maxWidth: ancho, padding: '0 9px', borderRadius: 6, cursor: 'pointer',
          background: abierto ? c.act : c.fondo, border: `1px solid ${c.borde}`, color: c.color, fontSize: 12, fontWeight: 600, lineHeight: 1 }}>
        {tipo === 'est' && <span style={{ width: 7, height: 7, borderRadius: '50%', background: c.marca, boxShadow: `0 0 4px ${c.marca}`, flexShrink: 0 }}/>}
        {prefijo && <span style={{ fontWeight: 400, opacity: 0.85 }}>{prefijo}</span>}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{etiqueta || vacio}</span>
        <span style={{ fontSize: 9, opacity: 0.8 }}>▾</span>
      </button>
      {abierto && typeof document !== 'undefined' && createPortal(<>
        <div onClick={() => setAbierto(false)} style={{ position: 'fixed', inset: 0, zIndex: 1990 }}/>
        <div data-lista-desplegable={data} style={{ position: 'fixed', top: pos.top, bottom: pos.bottom, left: pos.left, zIndex: 2000, width: 340, maxHeight: pos.alto, overflowY: 'auto',
          background: '#1b1e26', border: '1px solid #4c5263', borderRadius: 8, boxShadow: '0 10px 30px rgba(0,0,0,0.6)', padding: 6 }}
          onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setAbierto(false) } if (e.key === 'Enter' && vis[0]) elige(vis[0].valor) }}>
          <span style={{ position: 'relative', display: 'block', marginBottom: 4 }}>
            <input ref={entrada} value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} data-buscar-desplegable={data}
              style={{ width: '100%', boxSizing: 'border-box', background: '#10131a', color: '#fff', border: '1px solid #3a3f4d', borderRadius: 6, padding: '6px 26px 6px 8px', fontSize: 13 }}/>
            {q && <button type="button" onClick={() => { setQ(''); entrada.current?.focus({ preventScroll: true }) }} title="Limpiar la búsqueda" data-limpiar-desplegable=""
              style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: '#9a9eab', cursor: 'pointer', fontSize: 13 }}>✕</button>}
          </span>
          {!vis.length && <div style={{ color: '#9a9eab', fontSize: 12, padding: '6px 4px' }}>Nada con «{q}».</div>}
          {grupos.map(({ g, os }) => <div key={g}>
            {g && <div style={{ fontSize: 11, color: '#9a9eab', margin: '6px 4px 2px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{g}</div>}
            {os.map(o => {
              const act = o.valor === elegida
              return <div key={o.valor} onClick={() => elige(o.valor)} data-opcion={o.valor} title={o.texto}
                onMouseOver={e => { if (!act) e.currentTarget.style.background = T('#2a2e39') }} onMouseOut={e => { e.currentTarget.style.background = T(act ? c.act : 'transparent') }}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 6px', borderRadius: 5, cursor: 'pointer', fontSize: 13,
                  background: act ? c.act : 'transparent', color: act ? c.color : (o.apagada ? '#9a9eab' : '#e2e5ec') }}>
                <span style={{ width: 10, color: c.marca, flexShrink: 0 }}>{act ? '✓' : ''}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{o.texto}</span>
                {o.nota && <span style={{ fontSize: 11, color: '#9a9eab', flexShrink: 0 }}>{o.nota}</span>}
              </div>
            })}
          </div>)}
        </div>
      </>, document.body)}
    </span>)
}

// §397: la PASTILLA de velas, donde no hay fila de velas (lista de Estrategias…). usa = con qué velas va ahí (sin usa: sus velas por defecto);
// porDefecto = las suyas o null (sin velas por defecto). Gris = las suyas; ámbar = otras («Diarias · la suya: semanales»); punteada = no tiene.
const NOMBRE_VELAS = { '15m': '15 min', '1h': '1 hora', '4h': '4 horas', diario: 'Diarias', semanal: 'Semanales', mensual: 'Mensuales' }
export const textoPastillaVelas = (usa, porDefecto) => {
  const u = usa || porDefecto
  if (!porDefecto) return { texto: u ? `${NOMBRE_VELAS[u]} · sin velas por defecto` : 'Sin velas por defecto', clase: 'ninguna' }
  if (u === porDefecto) return { texto: NOMBRE_VELAS[u], clase: 'suya' }
  return { texto: `${NOMBRE_VELAS[u]} · la suya: ${NOMBRE_VELAS[porDefecto].toLowerCase()}`, clase: 'otra' }
}
export function PastillaVelas({ usa = null, porDefecto = null, title }) {
  const { texto, clase } = textoPastillaVelas(usa, porDefecto)
  // §398: con los colores del tono (se leían mal en el claro).
  const st = clase === 'otra' ? { color: 'var(--bd-cAmarillo, #ffd27a)', background: 'rgba(245,185,74,0.12)', border: '1px solid var(--bd-cAmarillo, rgba(245,185,74,0.55))' }
    : clase === 'ninguna' ? { color: 'var(--bd-secundario, #b6bac6)', background: 'transparent', border: '1px dashed var(--bd-apagado, #6a7080)' }
    : { color: 'var(--bd-texto, #c8ccd6)', background: 'var(--bd-cabecera, rgba(255,255,255,0.05))', border: '1px solid var(--bd-borde, #4c5263)' }
  const ayuda = title || (clase === 'otra' ? `Aquí va con velas ${NOMBRE_VELAS[usa].toLowerCase()}; las suyas por defecto son ${NOMBRE_VELAS[porDefecto].toLowerCase()}.`
    : clase === 'ninguna' ? 'La estrategia no tiene velas por defecto: en cada sitio usa las de ese sitio (las del gráfico, las del plan…).'
    : 'Sus velas por defecto (se cambian al editar la estrategia, en «Velas»).')
  return <span data-pastilla-velas={clase} title={ayuda} style={{ ...st, display: 'inline-block', borderRadius: 10, padding: '1px 8px', fontSize: 11.5, whiteSpace: 'nowrap', lineHeight: '16px' }}>{texto}</span>
}

// §398: el selector de las velas POR DEFECTO del creador: la misma fila (15m 1h 4h D W M; las que aún no existen, apagadas) + «Sin velas
// por defecto». valor: 'diario' | 'semanal' | … o null (sin velas por defecto). Aquí no hay ★: lo que eliges ES lo de por defecto.
export function SelectorVelasDefecto({ valor, onCambia }) {
  const sin = !valor
  return (
    <span data-selector-velas="" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <FilaVelas valor={valor} porDefecto={null} onCambia={onCambia} data="velas-defecto"/>
      <button type="button" data-sin-velas={sin ? 'si' : 'no'} onClick={() => { if (!sin) onCambia?.(null) }}
        title="La estrategia no tiene velas por defecto: en cada sitio usa las de ese sitio (las del gráfico, las del plan…). Aquí, en «Señales en el gráfico», las diarias."
        style={{ height: 26, padding: '0 10px', borderRadius: 7, cursor: 'pointer', fontSize: 12, fontWeight: 600,
          background: sin ? AZUL : 'var(--bd-cabecera, #10131a)', color: sin ? '#fff' : 'var(--bd-texto, #d1d4dc)',
          border: sin ? '1px solid #5aa5ff' : '1px dashed var(--bd-apagado, #6a7080)' }}>Sin velas por defecto</button>
    </span>)
}
