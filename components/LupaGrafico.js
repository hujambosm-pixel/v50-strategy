// components/LupaGrafico.js — la LUPA del gráfico (docs/builder.md §483): herramienta de la barra vertical, debajo del cursor. Encendida, un
// círculo ampliado sigue al ratón por las velas, centrado EN el cursor, también al dibujar o al marcar una orden en el Replay. Copia los
// lienzos del gráfico y los SVG de encima (dibujos, órdenes). Encendida o no, tamaño y aumentos se recuerdan en el navegador. La cruz: CruzMarcar.js.
import { useEffect, useRef, useState } from 'react'
import { T } from '../lib/tono'

const CLAVE = 'grafico.lupa'
export const ZOOM_MIN = 1.5, ZOOM_MAX = 5, ZOOM_DEFECTO = 2.5
export const zoomLupa = (z) => { const n = Math.round(Number(z) * 2) / 2; return Number.isFinite(n) && n > 0 ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, n)) : ZOOM_DEFECTO }
export const TAM_MIN = 60, TAM_MAX = 320, TAM_DEFECTO = 130
export const tamLupa = (t) => { const n = Math.round(Number(t) / 10) * 10; return Number.isFinite(n) && n > 0 ? Math.min(TAM_MAX, Math.max(TAM_MIN, n)) : TAM_DEFECTO }
const OYENTES = new Set()
let ahora = null
export function leeLupa() {
  if (!ahora) { let g = {}; try { g = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {} } catch (_) {} ahora = { activa: g.activa === true, tam: tamLupa(g.tam), zoom: zoomLupa(g.zoom) } }
  return ahora
}
export function ponLupa(cambio) {
  const v = { ...leeLupa(), ...cambio }
  ahora = { activa: !!v.activa, tam: tamLupa(v.tam), zoom: zoomLupa(v.zoom) }
  try { localStorage.setItem(CLAVE, JSON.stringify(ahora)) } catch (_) {}
  for (const f of OYENTES) f(ahora)
}
export function useLupa() {
  const [v, setV] = useState({ activa: false, tam: TAM_DEFECTO, zoom: ZOOM_DEFECTO })   // lo guardado se lee ya montado (el servidor no tiene navegador)
  useEffect(() => { setV(leeLupa()); OYENTES.add(setV); return () => { OYENTES.delete(setV) } }, [])
  return v
}

// El círculo. envoltorio = la caja del gráfico con todo lo de encima; contenedor = donde lightweight-charts pinta sus lienzos.
export default function LupaGrafico({ envoltorio, contenedor }) {
  const { activa, tam, zoom } = useLupa()
  const caja = useRef(null), lienzo = useRef(null), encima = useRef(null)
  useEffect(() => {
    const w = envoltorio?.current
    if (!activa || !w) return
    let pos = null, raf = 0
    const pinta = () => {
      raf = 0
      const c = contenedor?.current, b = caja.current
      if (!b) return
      if (!pos || !c) { b.style.display = 'none'; return }
      const rw = w.getBoundingClientRect(), r = c.getBoundingClientRect(), x = pos.x - rw.left, y = pos.y - rw.top, R = tam / 2
      b.style.display = 'block'; b.style.left = `${x - R}px`; b.style.top = `${y - R}px`
      const l = lienzo.current, dpr = window.devicePixelRatio || 1, lado = Math.round(tam * dpr), g = l.getContext('2d')
      if (!g) return
      if (l.width !== lado) { l.width = lado; l.height = lado }
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = T('#080c14'); g.fillRect(0, 0, lado, lado)
      g.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (R - x * zoom), dpr * (R - y * zoom))
      for (const k of c.querySelectorAll('canvas')) { if (!k.width) continue; const q = k.getBoundingClientRect(); try { g.drawImage(k, q.left - rw.left, q.top - rw.top, q.width, q.height) } catch (_) {} }
      const e = encima.current
      e.style.width = `${r.width}px`; e.style.height = `${rw.height}px`; e.style.transform = `translate(${R - x * zoom}px, ${R - y * zoom}px) scale(${zoom})`
      e.replaceChildren(...[...w.children].filter(n => n.tagName === 'svg').map(n => { const k = n.cloneNode(true); for (const m of [k, ...k.querySelectorAll('*')]) { m.style.pointerEvents = 'none'; m.removeAttribute('data-dibujo') } k.removeAttribute('data-dibujos'); k.removeAttribute('data-cajas-replay'); return k }))
    }
    const pide = () => { if (!raf) raf = requestAnimationFrame(pinta) }
    // Solo sobre las velas (o la capa de marcar una orden): encima de un botón o de un panel, la lupa se quita para no taparlo.
    const vale = (t) => !!t?.closest && !t.closest('button, input, select') && (!!contenedor?.current?.contains(t) || !!t.closest('svg') || !!t.closest('[data-capa-marcar]'))
    const mueve = (e) => { pos = vale(e.target) ? { x: e.clientX, y: e.clientY } : null; pide() }
    const fuera = () => { pos = null; pide() }
    w.addEventListener('mousemove', mueve); w.addEventListener('mouseleave', fuera)
    const reloj = setInterval(() => { if (pos) pide() }, 150)   // si el gráfico cambia con el ratón quieto (▶ Replay, rueda)
    return () => { w.removeEventListener('mousemove', mueve); w.removeEventListener('mouseleave', fuera); clearInterval(reloj); cancelAnimationFrame(raf) }
  }, [activa, tam, zoom])
  if (!activa) return null
  const redondo = { position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }
  return <div ref={caja} data-lupa={tam} style={{ position: 'absolute', display: 'none', width: tam, height: tam, zIndex: 19, pointerEvents: 'none', borderRadius: '50%', boxShadow: `0 0 0 1px ${T('#c3c6d0')}, 0 4px 14px rgba(0,0,0,0.5)` }}>
    <canvas ref={lienzo} style={{ ...redondo, width: '100%', height: '100%' }} />
    <div style={redondo}><div ref={encima} style={{ position: 'absolute', top: 0, left: 0, transformOrigin: '0 0' }} /></div>
  </div>
}

export const IconoLupa = () => <svg viewBox="0 0 20 20" width="18" height="18" style={{ display: 'block' }}><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5" /><path d="M12.3 12.3 L17 17 M6.3 8.5 H10.7 M8.5 6.3 V10.7" /></g></svg>

// El botón: enciende o apaga; «Tamaño» y «Aumentos» solo salen con la flechita de debajo (o de al lado: enFila).
export function BotonLupa({ enFila = false }) {
  const { activa, tam, zoom } = useLupa()
  const [abre, setAbre] = useState(null)   // { x, y } en pantalla
  const yo = useRef(null)
  useEffect(() => {
    if (!abre) return
    const f = (e) => { if (!yo.current?.contains(e.target)) setAbre(null) }
    window.addEventListener('mousedown', f, true)
    return () => window.removeEventListener('mousedown', f, true)
  }, [abre])
  // Esc apaga la lupa, salvo que esa pulsación ya haya servido para otra cosa (cancelar una orden o un dibujo): entonces, la siguiente.
  useEffect(() => {
    if (!activa) return
    const f = (e) => {
      const t = e.target
      if (e.key !== 'Escape' || (t && ((t.tagName === 'INPUT' && t.type !== 'range') || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable))) return
      setTimeout(() => { if (!e.defaultPrevented) { ponLupa({ activa: false }); setAbre(null) } }, 0)
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [activa])
  const donde = () => { const r = yo.current?.getBoundingClientRect?.() || { left: 0, right: 0, top: 0, bottom: 0 }; return enFila ? { x: r.left, y: r.bottom + 6 } : { x: r.right + 8, y: r.top } }
  const base = { padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, cursor: 'pointer', border: '1px solid transparent', background: 'transparent', color: activa ? '#4c9aff' : '#9fb6cf' }
  return <span ref={yo} style={{ display: 'flex', flexDirection: enFila ? 'row' : 'column', alignItems: 'center' }}>
    <button type="button" data-herr="lupa" title={`Lupa: amplía las velas alrededor del cursor · ${activa ? 'encendida' : 'apagada'}`} onClick={() => { ponLupa({ activa: !activa }); setAbre(null) }}
      style={{ ...base, width: 28, height: 28, ...(activa ? { border: '1px solid #2f5b85', background: 'rgba(76,154,255,0.22)' } : {}) }}><IconoLupa /></button>
    {activa && <button type="button" data-lupa-config="" title="Tamaño y aumentos de la lupa" onClick={() => setAbre(a => (a ? null : donde()))} 
      style={{ ...base, width: enFila ? 20 : 28, height: enFila ? 28 : 18, marginTop: enFila ? 0 : 2, marginLeft: enFila ? 2 : 0, border: '1px solid #2f5b85', background: abre ? 'rgba(76,154,255,0.22)' : 'transparent' }}>
      <svg viewBox="0 0 14 8" width="14" height="8" style={{ display: 'block', flexShrink: 0 }}><path d="M2 1 L7 6.5 L12 1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}
    {abre && activa && <div data-lupa-panel="" style={{ position: 'fixed', left: abre.x, top: abre.y, zIndex: 1100, display: 'grid', gridTemplateColumns: 'auto 130px auto', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', background: '#0d1824', border: '1px solid #1e3a52', borderRadius: 6, padding: '7px 10px', color: '#c8dff5', font: '13px system-ui, "Segoe UI", sans-serif', boxShadow: '0 4px 16px rgba(0,0,0,0.6)' }}>
      Tamaño
      <input type="range" data-lupa-tam="" aria-label="Tamaño de la lupa" min={TAM_MIN} max={TAM_MAX} step={10} value={tam} onChange={e => ponLupa({ tam: e.target.value })} style={{ width: 130, padding: 0, accentColor: '#4c9aff' }} />
      <span style={{ minWidth: 34, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{tam}</span>
      Aumentos
      <input type="range" data-lupa-zoom="" aria-label="Aumentos de la lupa" min={ZOOM_MIN} max={ZOOM_MAX} step={0.5} value={zoom} onChange={e => ponLupa({ zoom: e.target.value })} style={{ width: 130, padding: 0, accentColor: '#4c9aff' }} />
      <span style={{ minWidth: 34, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{String(zoom).replace('.', ',')}×</span>
    </div>}
  </span>
}
