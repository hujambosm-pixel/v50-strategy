// components/CaidaCerrada.js — la caída con operaciones CERRADAS, entre paréntesis detrás del Max Drawdown (docs/builder.md §466).
import { textoCaidaCerrada } from '../lib/coloresCifras'

export default function CaidaCerrada({ v }) {
  const t = textoCaidaCerrada(v)
  if (!t) return null
  return <span data-caida-cerrada data-etiqueta-copiar="con operaciones cerradas" title={t.ayuda} style={{ marginLeft: 5, color: '#7a9bc0', fontWeight: 400, cursor: 'help', whiteSpace: 'nowrap' }}>({t.cifra})</span>
}
