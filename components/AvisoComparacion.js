// components/AvisoComparacion.js — «la comparación con Buy&Hold no es justa hasta tal día» (docs/builder.md §475).
// Una empresa que acaba de salir a bolsa aún no tiene la media del filtro: la estrategia no puede comprar y «Buy&Hold» sí. El dato lo manda
// el servidor en avisosFiltros.sinMedia ([{ symbol, desde, justa, filtros }]), solo si hay algo que avisar. Aquí se dice en una línea, con su «?».
import Ayuda from './BuilderAyuda'
import { fmtDate } from '../lib/utils'

// Une los avisos de varias respuestas (una por estrategia) y saca la fecha: la del último valor en tener su media.
export function resumenComparacion(respuestas) {
  const m = new Map()
  for (const r of respuestas || []) for (const a of r?.avisosFiltros?.sinMedia || []) if (!m.has(a.symbol)) m.set(a.symbol, a)
  const l = [...m.values()]
  if (!l.length) return null
  const con = l.filter(a => a.justa).sort((a, b) => a.justa.localeCompare(b.justa)), nunca = l.filter(a => !a.justa)
  return { con, nunca, fecha: con.length ? con[con.length - 1].justa : null }
}
const nombres = (l) => l.length <= 2 ? l.map(a => a.symbol).join(' y ') : `${l.length} valores`
export function textoComparacion(r) {
  const p = []
  if (r.fecha) p.push(`Comparación justa con Buy&Hold desde el ${fmtDate(r.fecha)}: antes, ${nombres(r.con)} no ${r.con.length === 1 ? 'tiene' : 'tienen'} datos para el filtro`)
  if (r.nunca.length) p.push(`${nombres(r.nunca)}: sin datos para el filtro en todo el periodo`)
  return p.join(' · ')
}
export function ayudaComparacion(r) {
  const fila = (a) => `· ${a.symbol}: empieza el ${fmtDate(a.desde)} y ${a.justa ? `puede comprar desde el ${fmtDate(a.justa)}` : 'no llega a poder comprar'} (${a.filtros.join(', ')})`
  return ['Mientras la media del filtro no existe, la estrategia no puede comprar, pero Buy&Hold sí compra el primer día. La comparación favorece o perjudica a la estrategia sin que sea mérito suyo.',
    'Ejemplo: una empresa sale a bolsa a 10 € y su EMA 200 aparece 200 sesiones después, con la acción a 25 €. Buy&Hold ha ganado un 150 % que la estrategia no podía ganar.',
    [...r.con, ...r.nunca].slice(0, 15).map(fila).join('\n') + (r.con.length + r.nunca.length > 15 ? `\n… y ${r.con.length + r.nunca.length - 15} más` : ''),
    r.fecha ? `Para comparar a la par, pon el ${fmtDate(r.fecha)} como fecha de inicio${r.nunca.length ? ` y quita ${nombres(r.nunca)}` : ''}. Si la dejas como está, las cifras son lo que habrías hecho de verdad.` : 'Para comparar a la par, quita esos valores o usa una media más corta.'].join('\n\n')
}
export default function AvisoComparacion({ respuestas, zIndice = 3100 }) {
  const r = resumenComparacion(respuestas)
  if (!r) return null
  return (
    <span data-aviso-comparacion={r.fecha || 'nunca'} style={{ display: 'inline-flex', alignItems: 'center', fontSize: 12, lineHeight: 1.35, background: 'rgba(255,209,102,0.12)', color: '#ffd166', borderRadius: 3, padding: '2px 6px' }}>
      <span>⚠ {textoComparacion(r)}</span><Ayuda texto={ayudaComparacion(r)} etiqueta="Por qué la comparación no es justa" zIndice={zIndice}/>
    </span>
  )
}
