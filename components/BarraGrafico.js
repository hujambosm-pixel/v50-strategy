// components/BarraGrafico.js — la barra de arriba del gráfico, al estilo de TradingView pero con color (docs/builder.md §395;
// boceto bocetos/velas-por-defecto.html, pestaña «La mezcla», estilo «Con color», decidido por Sergi el 15/12).
//   · FilaVelas: las temporalidades en un bloque (15m 1h 4h D W M). Las que aún no existen, en gris con «Llegará más adelante».
//     La ★ marca las velas POR DEFECTO de la estrategia (porDefecto: 'diario' | 'semanal' | null = sin velas por defecto, sin ★).
//     La elegida va en AZUL si son las suyas (o si no tiene) y en ÁMBAR si son otras: así se ve en toda la app si la estrategia
//     se está calculando con sus velas o con otras.
//   · BotonBarra: «Indicadores» (morado), «Alerta» (ámbar) y «Replay» (cian), con su icono.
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

export function FilaVelas({ valor, porDefecto = null, nombre = '', onCambia, mini = false, data = 'fila-velas' }) {
  const alto = mini ? 20 : 22
  return (
    <span data-fila={data} style={{ display: 'inline-flex', gap: 1, background: '#10131a', border: '1px solid #2f3444', borderRadius: 7, padding: 2, flexShrink: 0, pointerEvents: 'all' }}>
      {TEMPORALIDADES.map(([k, t, hay]) => {
        const on = k === valor, otra = on && claseVelas(k, porDefecto) === 'otra', def = k === porDefecto
        return (
          <button key={k} type="button" disabled={!hay} data-velas={k} data-elegida={on ? (otra ? 'otra' : 'suya') : undefined} data-por-defecto={def ? '' : undefined}
            onClick={() => { if (hay && !on) onCambia?.(k) }}
            title={!hay ? `${NOMBRE[k]}: llegará más adelante` : tituloVelas(k, porDefecto, nombre)}
            style={{ position: 'relative', minWidth: mini ? 24 : 28, height: alto, padding: mini ? '0 5px' : '0 7px', border: 'none', borderRadius: 5,
              fontSize: mini ? 11 : 12, fontWeight: 600, lineHeight: `${alto}px`, cursor: hay ? 'pointer' : 'not-allowed',
              background: on ? (otra ? AMBAR : AZUL) : 'transparent', color: on ? (otra ? '#1d1606' : '#fff') : hay ? '#d1d4dc' : '#5d6273',
              boxShadow: on ? `0 0 0 1px ${otra ? '#ffd27a' : '#5aa5ff'} inset` : 'none' }}>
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
      onMouseOver={ev => { ev.currentTarget.style.background = e.hover }} onMouseOut={ev => { ev.currentTarget.style.background = activo ? e.hover : e.fondo }}
      style={{ pointerEvents: 'all', display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 9px', borderRadius: 6, cursor: 'pointer', flexShrink: 0,
        background: activo ? e.hover : e.fondo, border: `1px solid ${activo ? e.color : e.borde}`, color: e.color, fontSize: 12, fontWeight: 600, lineHeight: 1 }}>
      <span style={{ color: e.icono, display: 'inline-flex' }}>{ICONOS[tipo]}</span>{children}
    </button>)
}
