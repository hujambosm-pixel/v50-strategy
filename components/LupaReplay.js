// components/LupaReplay.js — la cruz fina y la lupa al marcar un precio en el Replay (docs/builder.md §482; bocetos/replay-ordenes.html).
// Va dentro de la capa que recoge el clic. La lupa se centra EN el cursor: el centro de la cruz es el precio que se marca. Copia los
// lienzos del gráfico (canvas) ampliados; no guarda nada.
import { useEffect, useRef } from 'react'
import { T } from '../lib/tono'

const RADIO = 62, ZOOM = 2.5
export default function LupaReplay({ contenedor, precioDe, lupa = true }) {
  const capa = useRef(null), cruzH = useRef(null), cruzV = useRef(null), lente = useRef(null), precio = useRef(null)
  const datos = useRef({}); datos.current = { contenedor, precioDe, lupa }
  useEffect(() => {
    const padre = capa.current?.parentElement
    if (!padre) return
    const ve = (si) => { if (capa.current) capa.current.style.display = si ? 'block' : 'none' }
    const mueve = (e) => {
      const { contenedor: caja, precioDe: pd, lupa: con } = datos.current, c = caja?.current
      if (!c || !capa.current) return
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = pd(y)
      ve(true)
      cruzH.current.style.top = `${Math.round(y)}px`; cruzV.current.style.left = `${Math.round(x)}px`
      precio.current.textContent = p == null ? '' : p.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(p) < 1 ? 4 : 2, useGrouping: 'always' })
      precio.current.style.left = `${Math.min(x + 12, r.width - 90)}px`; precio.current.style.top = `${con ? (y + RADIO + 26 > r.height ? y - RADIO - 24 : y + RADIO + 6) : y + 10}px`
      const l = lente.current; l.style.display = con ? 'block' : 'none'
      if (!con) return
      l.style.left = `${x - RADIO}px`; l.style.top = `${y - RADIO}px`
      const dpr = window.devicePixelRatio || 1, lado = Math.round(RADIO * 2 * dpr), g = l.getContext('2d')
      if (!g) return
      if (l.width !== lado) { l.width = lado; l.height = lado }
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = T('#080c14'); g.fillRect(0, 0, lado, lado)
      g.setTransform(dpr * ZOOM, 0, 0, dpr * ZOOM, dpr * (RADIO - x * ZOOM), dpr * (RADIO - y * ZOOM))
      for (const k of c.querySelectorAll('canvas')) { if (k === l || !k.width) continue; const q = k.getBoundingClientRect(); try { g.drawImage(k, q.left - r.left, q.top - r.top, q.width, q.height) } catch (_) {} }
    }
    const fuera = () => ve(false)
    padre.addEventListener('mousemove', mueve); padre.addEventListener('mouseleave', fuera)
    return () => { padre.removeEventListener('mousemove', mueve); padre.removeEventListener('mouseleave', fuera) }
  }, [])
  const color = T('#c3c6d0')
  return <div ref={capa} data-lupa-replay={lupa ? 'si' : 'no'} style={{ position: 'absolute', inset: 0, display: 'none', pointerEvents: 'none', overflow: 'hidden' }}>
    <canvas ref={lente} style={{ position: 'absolute', width: RADIO * 2, height: RADIO * 2, borderRadius: '50%', boxShadow: `0 0 0 1px ${color}, 0 4px 14px rgba(0,0,0,0.5)` }} />
    <div ref={cruzH} style={{ position: 'absolute', left: 0, right: 0, height: 1, background: color, opacity: 0.8 }} />
    <div ref={cruzV} style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: color, opacity: 0.8 }} />
    <div ref={precio} data-precio-lupa="" style={{ position: 'absolute', background: 'rgba(8,12,20,0.88)', color: '#ffffff', borderRadius: 4, padding: '1px 6px', font: '600 12px system-ui, "Segoe UI", sans-serif', whiteSpace: 'nowrap' }} />
  </div>
}
