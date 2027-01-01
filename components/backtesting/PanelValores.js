// components/backtesting/PanelValores.js — Backtesting › Comparar (§496): UN SOLO botón «Valores», debajo de «Ejecutar». Dentro, un único
// buscador encuentra a la vez tus listas, los valores sueltos y las listas que cambian con el tiempo (vistas del screener, Nasdaq-100,
// S&P 500). Antes eran un desplegable «Valores», otro «＋ Lista» y la lista de casillas de la barra (§442, §495).
//   · Una lista tuya marca o quita todos sus valores (– = solo algunos); se pueden sumar varias y valores sueltos.
//   · Las que cambian con el tiempo van solas: al marcar una lista o un valor se deja de usar. Su × vuelve a lo que había marcado.
// Debajo del botón, los avisos de siempre del universo (PanelUniverso).
// También en los PLANES (§498, CarteraPlan.js): plano = sin márgenes y sin su «?»; onElige({ universo, simbolos }) recibe cada cambio ENTERO
// (allí universo y valores son del mismo plan: dos cambios seguidos se pisarían); conAvisos = false si los avisos ya los pone quien lo usa.
import { useMemo, useState } from 'react'
import PanelUniverso, { opcionesUniverso } from './PanelUniverso'
import { filtraOpciones } from '../BarraGrafico'
import BotonElegir, { FilaElegir, EtiquetaElegido, GRIS, sGrupo, sEnlace } from './BotonElegir'
import { filtraValores } from '../../lib/builder/buscar'

export const valoresDeLista = (nombre, watchlist, wlLists) => {
  const ids = new Set((wlLists || []).filter(l => l.name === nombre).map(l => l.id))
  return [...new Set((watchlist || []).filter(w => (w.list_ids || []).some(id => ids.has(id))).map(w => w.symbol))]
}
const iguales = (a, b) => a.length === b.length && a.every(s => b.includes(s))
// La lista cuyos valores son justo los marcados (o null).
export const listaMarcada = (marcados, watchlist, wlLists) => !marcados?.length ? null
  : (wlLists || []).find(l => iguales(valoresDeLista(l.name, watchlist, wlLists), marcados))?.name ?? null
// Las listas que cambian con el tiempo: [{ valor, texto, grupo }].
export const opcionesCambian = (vistas) => {
  const ops = opcionesUniverso(vistas).filter(o => o.valor !== 'manual'), deVista = (o) => o.valor.startsWith('vista:')
  return [...ops.filter(deVista).map(o => ({ ...o, grupo: 'Vistas del screener, como estaban cada semana (solo una)' })),
    ...ops.filter(o => !deVista(o)).map(o => ({ ...o, grupo: 'Nasdaq-100 y S&P 500 (solo una)' }))]
}
// Lo que dice el botón.
export const textoElegidos = ({ universo, marcados, watchlist, wlLists, vistas }) => {
  if (universo !== 'manual') return opcionesCambian(vistas).find(o => o.valor === universo)?.texto || 'Vista del screener'
  if (!marcados.length) return 'elige…'
  const l = listaMarcada(marcados, watchlist, wlLists)
  return l || (marcados.slice(0, 3).join(', ') + (marcados.length > 3 ? ` y ${marcados.length - 3} más` : ''))
}
const AYUDA = `De dónde salen los valores de la prueba.

«Tus listas»: los valores que tiene hoy esa lista. Puedes marcar varias y añadir o quitar valores sueltos. Si la has hecho hoy, ya sabes cuáles han subido, y el resultado sale mejor de lo que habría sido de verdad.

«Vistas del screener»: cada lunes, las empresas que pasaban la vista esa semana, de las que estaban entonces en el S&P 500 o el Nasdaq-100 («Tus listas» no cuentan en el pasado). Ejemplo: si una empresa la pasa desde marzo de 2020, antes no se compra.

«Nasdaq-100 y S&P 500»: las empresas que estaban en el índice en cada momento, o unas pocas del Nasdaq-100 elegidas cada año.

En las vistas y en los índices, lo comprado sigue hasta que lo vende la estrategia, aunque el valor salga de la lista. Por eso van solas: no se mezclan con valores sueltos.`

const MAX_ETIQUETAS = 12

export default function PanelValores({ mcOnlyFavs, mcSearch, mcSelected, mcUniverso, mcUniversoDatos, setMcOnlyFavs, setMcSearch, setMcSelected, setMcUniverso, setMcUniversoDatos, watchlist, wlLists, vistas = [], estado = null, plano = false, conAvisos = true, onElige = null }) {
  const [arriba, setArriba] = useState([])        // los que estaban marcados al abrir: salen primero (y no saltan de sitio al marcar)
  const manual = mcUniverso === 'manual', q = mcSearch || '', marcados = useMemo(() => new Set(manual ? mcSelected : []), [manual, mcSelected])
  const alAbrir = () => { setMcSearch(''); setMcOnlyFavs(false); setArriba(manual ? mcSelected : []) }

  // Lo que se ve con lo escrito (y la ★).
  const listas = useMemo(() => (wlLists || []).map(l => ({ nombre: l.name, valores: valoresDeLista(l.name, watchlist, wlLists) })).filter(l => l.valores.length), [watchlist, wlLists])
  const todos = useMemo(() => {
    const m = new Map((watchlist || []).map(w => [w.symbol, { simbolo: w.symbol, nombre: w.name || '', fav: !!w.favorite }]))
    for (const s of mcSelected) if (!m.has(s)) m.set(s, { simbolo: s, nombre: '', fav: false })   // marcados desde fuera que no están en la Watchlist
    return [...m.values()].sort((a, b) => (a.nombre || a.simbolo).localeCompare(b.nombre || b.simbolo))
  }, [watchlist, mcSelected])
  const verListas = mcOnlyFavs ? [] : filtraOpciones(listas.map(l => ({ ...l, texto: l.nombre })), q)
  const verValores = useMemo(() => {
    const p = new Set(arriba), v = filtraValores(mcOnlyFavs ? todos.filter(x => x.fav) : todos, q)
    return q.trim() ? v : [...v.filter(x => p.has(x.simbolo)), ...v.filter(x => !p.has(x.simbolo))]
  }, [todos, q, mcOnlyFavs, arriba])
  const verCambian = mcOnlyFavs ? [] : filtraOpciones(opcionesCambian(vistas), q)

  const cambia = (x) => { if (onElige) return onElige(x); if (x.universo !== mcUniverso) setMcUniverso(x.universo); if (x.simbolos) setMcSelected(x.simbolos) }
  // Marcar: con una vista o un índice puestos, se deja de usar y se empieza solo con lo que se marca.
  const pon = (simbolos, quita) => {
    const base = manual ? mcSelected : [], s = new Set(simbolos)
    cambia({ universo: 'manual', simbolos: quita ? base.filter(x => !s.has(x)) : [...base, ...simbolos.filter(x => !marcados.has(x))] })
  }
  const pulsaValor = (v) => pon([v.simbolo], marcados.has(v.simbolo))
  const estadoLista = (l) => { const n = l.valores.filter(s => marcados.has(s)).length; return { n, estado: n === l.valores.length ? 'si' : n ? 'medio' : null } }
  const pulsaLista = (l) => pon(l.valores, estadoLista(l).estado === 'si')
  const pulsaCambia = (o) => cambia({ universo: o.valor === mcUniverso ? 'manual' : o.valor })
  const primera = () => { if (verListas[0]) pulsaLista(verListas[0]); else if (verCambian[0]) pulsaCambia(verCambian[0]); else if (verValores[0]) pulsaValor(verValores[0]) }

  const texto = textoElegidos({ universo: mcUniverso, marcados: mcSelected, watchlist, wlLists, vistas }), hay = !manual || mcSelected.length > 0
  const etiqueta = (clave, t, onQuita, titulo) => <EtiquetaElegido key={clave} data-etiqueta-valor={clave} texto={t} titulo={titulo} onQuita={onQuita}/>
  const grupos = []
  for (const o of verCambian) { const u = grupos[grupos.length - 1]; if (u && u.g === o.grupo) u.os.push(o); else grupos.push({ g: o.grupo, os: [o] }) }
  return (<>
    <BotonElegir clave="valores" rotulo="Valores" cuantos={manual ? mcSelected.length : null} texto={texto} title={manual && mcSelected.length ? mcSelected.join(', ') : 'Elige listas, valores sueltos, una vista o un índice'}
      plano={plano} ayuda={plano ? null : AYUDA} etiquetaAyuda="De dónde salen los valores" busca={q} setBusca={setMcSearch} pista="Busca una lista, un valor o una vista…" alAbrir={alAbrir} onIntro={primera}
      junto={<button type="button" data-solo-favoritos="" aria-pressed={!!mcOnlyFavs} onClick={() => setMcOnlyFavs(f => !f)} title={mcOnlyFavs ? 'Ver todos' : 'Ver solo tus favoritos'}
        style={{ flexShrink: 0, width: 32, borderRadius: 6, cursor: 'pointer', fontSize: 14, background: mcOnlyFavs ? 'rgba(255,209,102,0.15)' : 'transparent', border: `1px solid ${mcOnlyFavs ? '#ffd166' : '#3a3f4d'}`, color: mcOnlyFavs ? '#ffd166' : GRIS }}>★</button>}
      etiquetas={<>
        {!manual ? etiqueta(mcUniverso, texto, () => cambia({ universo: 'manual' }), mcSelected.length ? 'Dejar de usarla y volver a los valores que tenías marcados' : 'Dejar de usarla')
          : mcSelected.slice(0, MAX_ETIQUETAS).map(s => etiqueta(s, s, () => pon([s], true), `Quitar ${s}`))}
        {manual && mcSelected.length > MAX_ETIQUETAS && <span style={{ color: GRIS, fontSize: 12 }}>y {mcSelected.length - MAX_ETIQUETAS} más</span>}
        {!hay && <span style={{ color: GRIS, fontSize: 12.5 }}>Nada elegido todavía.</span>}</>}
      acciones={<>
        <span data-cuantos="" style={{ fontSize: 12, color: GRIS }}>{manual ? `${mcSelected.length} ${mcSelected.length === 1 ? 'elegido' : 'elegidos'}` : 'No se mezcla con valores sueltos'}</span>
        <span style={{ marginLeft: 'auto' }}/>
        {(q.trim() || mcOnlyFavs) && verValores.some(v => !marcados.has(v.simbolo)) && <button type="button" data-marca-vistos="" onClick={() => pon(verValores.map(v => v.simbolo), false)} style={{ ...sEnlace, color: 'var(--accent)' }}>Marcar los {verValores.length} que se ven</button>}
        {hay && <button type="button" data-quita-todo="" onClick={() => cambia({ universo: 'manual', simbolos: [] })} style={{ ...sEnlace, color: '#ff8fa0' }}>Quitar todo</button>}</>}>
      {verListas.length > 0 && <div style={sGrupo}>Tus listas, tal como están hoy</div>}
      {verListas.map(l => { const { n, estado: e } = estadoLista(l), t = l.valores.length; return <FilaElegir key={l.nombre} data-fila-lista={l.nombre} estado={e} nombre={l.nombre} nota={e === 'medio' ? `${n} de ${t}` : `${t} ${t === 1 ? 'valor' : 'valores'}`} onClick={() => pulsaLista(l)}/> })}
      {grupos.map(({ g, os }) => <div key={g}><div style={sGrupo}>{g}</div>{os.map(o => <FilaElegir key={o.valor} data-fila-cambia={o.valor} redonda estado={o.valor === mcUniverso ? 'si' : null} nombre={o.texto} onClick={() => pulsaCambia(o)}/>)}</div>)}
      {/* §497: los valores sueltos, los últimos: son cientos y taparían lo demás */}
      {verValores.length > 0 && <div style={sGrupo}>{mcOnlyFavs ? 'Tus favoritos' : 'Valores sueltos'}</div>}
      {verValores.map(v => <FilaElegir key={v.simbolo} data-fila-valor={v.simbolo} estado={marcados.has(v.simbolo) ? 'si' : null} nombre={v.simbolo} nota={v.nombre} fuerte estrella={v.fav} onClick={() => pulsaValor(v)}/>)}
      {!verListas.length && !verValores.length && !verCambian.length && <div style={{ color: GRIS, padding: '10px 4px' }}>{q.trim() ? `Nada con «${q}».` : 'Aún no tienes favoritos.'}</div>}
    </BotonElegir>
    {!manual && conAvisos && <PanelUniverso {...{ mcUniverso, mcUniversoDatos, setMcUniverso, setMcUniversoDatos, estado }} soloAvisos/>}
  </>)
}
