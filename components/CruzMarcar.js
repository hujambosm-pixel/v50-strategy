// components/CruzMarcar.js — la cruz fina con su precio al marcar una orden en el Replay (docs/builder.md §482, §483). Va dentro de la capa que
// recoge el clic. La lupa es aparte: components/LupaGrafico.js.
import { useEffect, useRef } from 'react'
import { T } from '../lib/tono'
import { useLupa } from './LupaGrafico'

export default function CruzMarcar({ contenedor, precioDe }) {
  const capa = useRef(null), cruzH = useRef(null), cruzV = useRef(null), precio = useRef(null)
  const { activa, tam } = useLupa()
  const datos = useRef({}); datos.current = { contenedor, precioDe, radio: activa ? tam / 2 : 0 }
  useEffect(() => {
    const padre = capa.current?.parentElement
    if (!padre) return
    const ve = (si) => { if (capa.current) capa.current.style.display = si ? 'block' : 'none' }
    const mueve = (e) => {
      const { contenedor: caja, precioDe: pd, radio } = datos.current, c = caja?.current
      if (!c || !capa.current) return
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = pd(y)
      ve(true)
      cruzH.current.style.top = `${Math.round(y)}px`; cruzV.current.style.left = `${Math.round(x)}px`
      precio.current.textContent = p == null ? '' : p.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(p) < 1 ? 4 : 2, useGrouping: 'always' })
      precio.current.style.left = `${Math.min(x + 12, r.width - 90)}px`; precio.current.style.top = `${radio ? (y + radio + 26 > r.height ? y - radio - 24 : y + radio + 6) : y + 10}px`
    }
    const fuera = () => ve(false)
    padre.addEventListener('mousemove', mueve); padre.addEventListener('mouseleave', fuera)
    return () => { padre.removeEventListener('mousemove', mueve); padre.removeEventListener('mouseleave', fuera) }
  }, [])
  const color = T('#c3c6d0')
  return <div ref={capa} data-cruz-marcar="" style={{ position: 'absolute', inset: 0, display: 'none', pointerEvents: 'none', overflow: 'hidden' }}>
    <div ref={cruzH} style={{ position: 'absolute', left: 0, right: 0, height: 1, background: color, opacity: 0.8 }} />
    <div ref={cruzV} style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: color, opacity: 0.8 }} />
    <div ref={precio} data-precio-lupa="" style={{ position: 'absolute', background: 'rgba(8,12,20,0.88)', color: '#ffffff', borderRadius: 4, padding: '1px 6px', font: '600 12px system-ui, "Segoe UI", sans-serif', whiteSpace: 'nowrap' }} />
  </div>
}
