// components/CruzMarcar.js — la cruz fina y continua, con su precio (docs/builder.md §482–484). Dos sitios:
//   · dentro de la capa que recoge el clic al marcar una orden en el Replay;
//   · con «sigue» (la caja del gráfico), siempre que la lupa esté encendida: sustituye a la cruz de rayas del gráfico, que la lupa engordaría.
import { useEffect, useRef } from 'react'
import { T } from '../lib/tono'
import { useLupa } from './LupaGrafico'

// El hueco de las velas, sin los ejes: la segunda casilla de la primera fila de lightweight-charts.
const huecoVelas = (c) => c?.querySelector?.('tr > td:nth-child(2)') || null
const SIN_FLECHA = '[data-cruz-fina="1"]:not([data-apuntando]) tr:first-child > td:nth-child(2), [data-cruz-fina="1"]:not([data-apuntando]) tr:first-child > td:nth-child(2) * { cursor: none !important }'

export default function CruzMarcar({ contenedor, precioDe, sigue = null, graficos = null }) {
  const capa = useRef(null), cruzH = useRef(null), cruzV = useRef(null), precio = useRef(null)
  const { activa, tam } = useLupa()
  const datos = useRef({}); datos.current = { contenedor, precioDe, graficos, radio: activa ? tam / 2 : 0 }
  const puesta = !sigue || activa
  useEffect(() => {
    const padre = sigue ? sigue.current : capa.current?.parentElement
    if (!puesta || !padre) return
    // La cruz propia de cada gráfico: escondida mientras el ratón está en las velas; si no (el ratón en un panel de abajo), fina y continua.
    const antes = new Map()
    const nativa = (dentro) => {
      if (!sigue) return
      const [principal, ...paneles] = datos.current.graficos?.() || []
      const pon = (g, ver) => {
        if (!g) return
        const a = antes.get(g)
        if (a && a.ver === ver) return
        try {
          const o = a ? a.o : ['vertLine', 'horzLine'].map(k => { const { visible, style, color } = g.options().crosshair[k]; return { visible, style, color } })
          antes.set(g, { o, ver })
          const l = { visible: ver, style: 0, color: T('#c3c6d0') }
          g.applyOptions({ crosshair: { vertLine: l, horzLine: l } })
        } catch (_) {}
      }
      pon(principal, !dentro); for (const g of paneles) pon(g, true)
    }
    const ve = (si) => { if (capa.current) capa.current.style.display = si ? 'block' : 'none' }
    let ultimo = null   // el último movimiento: con el ratón quieto, el precio se repasa si cambia la escala (▶ Replay, otras velas)
    const mueve = (e) => {
      ultimo = e
      const { contenedor: caja, precioDe: pd, radio } = datos.current, c = caja?.current
      if (!c || !capa.current) return
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      if (sigue) {
        const h = huecoVelas(c), q = h?.getBoundingClientRect(), t = e.target
        c.setAttribute('data-cruz-fina', '1')
        const dentro = !!q && e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom
          && !!t?.closest && !t.closest('button, input, select, [data-capa-marcar="cruz"]') && (c.contains(t) || !!t.closest('svg, [data-capa-marcar]'))
        nativa(dentro)
        if (!dentro) { ve(false); return }
        capa.current.style.left = `${q.left - r.left}px`; capa.current.style.width = `${q.width}px`; capa.current.style.height = `${q.height}px`
        cruzV.current.style.left = `${Math.round(x - (q.left - r.left))}px`
      } else cruzV.current.style.left = `${Math.round(x)}px`
      ve(true)
      const p = pd(y), ancho = capa.current.offsetWidth || r.width, xx = parseFloat(cruzV.current.style.left)
      cruzH.current.style.top = `${Math.round(y)}px`
      precio.current.textContent = p == null ? '' : p.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(p) < 1 ? 4 : 2, useGrouping: 'always' })
      precio.current.style.left = `${Math.min(xx + 12, ancho - 90)}px`; precio.current.style.top = `${radio ? (y + radio + 26 > r.height ? y - radio - 24 : y + radio + 6) : y + 10}px`
    }
    const fuera = () => { ultimo = null; ve(false); nativa(false) }
    const oye = ['mousemove', 'mouseover']   // mouseover: el gráfico puede aparecer debajo de un ratón quieto
    for (const t of oye) padre.addEventListener(t, mueve)
    padre.addEventListener('mouseleave', fuera)
    nativa(false)
    const reloj = setInterval(() => { if (ultimo) mueve(ultimo) }, 200)
    return () => {
      clearInterval(reloj)
      for (const t of oye) padre.removeEventListener(t, mueve)
      padre.removeEventListener('mouseleave', fuera)
      if (sigue) datos.current.contenedor?.current?.removeAttribute('data-cruz-fina')
      for (const [g, { o }] of antes) { try { g.applyOptions({ crosshair: { vertLine: o[0], horzLine: o[1] } }) } catch (_) {} }   // un gráfico ya quitado no se deja: da igual
    }
  }, [puesta])
  if (!puesta) return null
  const color = T('#c3c6d0')
  return <div ref={capa} data-cruz-marcar={sigue ? 'lupa' : ''} style={{ position: 'absolute', ...(sigue ? { top: 0, left: 0, zIndex: 19 } : { inset: 0 }), display: 'none', pointerEvents: 'none', overflow: 'hidden' }}>
    {sigue && <style>{SIN_FLECHA}</style>}
    <div ref={cruzH} style={{ position: 'absolute', left: 0, right: 0, height: 1, background: color, opacity: 0.8 }} />
    <div ref={cruzV} style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: color, opacity: 0.8 }} />
    <div ref={precio} data-precio-lupa="" style={{ position: 'absolute', background: 'rgba(8,12,20,0.88)', color: '#ffffff', borderRadius: 4, padding: '1px 6px', font: '600 12px system-ui, "Segoe UI", sans-serif', whiteSpace: 'nowrap' }} />
  </div>
}
