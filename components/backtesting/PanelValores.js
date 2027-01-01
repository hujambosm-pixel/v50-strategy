// components/backtesting/PanelValores.js — Backtesting › Comparar (§442): UN SOLO desplegable «Valores» para elegir de dónde salen: una
// lista tuya (tal como está hoy), una vista del screener (como estaba cada semana), el Nasdaq-100 o marcarlos a mano. Antes eran dos
// («Universo» y el filtro de listas). Debajo, las piezas de siempre: PanelUniverso (avisos del universo) y SelectorValores (casillas).
// mcListFilter: el nombre de la lista elegida; '' = sin decidir (se deduce de lo marcado); null = a mano.
import { useEffect, useState } from 'react'
import PanelUniverso, { opcionesUniverso } from './PanelUniverso'
import SelectorValores from './SelectorValores'
import { DesplegableBuscador } from '../BarraGrafico'

const G_LISTAS = 'Tus listas, tal como están hoy'
export const valoresDeLista = (nombre, watchlist, wlLists) => {
  const ids = new Set((wlLists || []).filter(l => l.name === nombre).map(l => l.id))
  return [...new Set((watchlist || []).filter(w => (w.list_ids || []).some(id => ids.has(id))).map(w => w.symbol))]
}
const iguales = (a, b) => a.length === b.length && a.every(s => b.includes(s))
// La lista cuyos valores son justo los marcados (o null).
export const listaMarcada = (marcados, watchlist, wlLists) => !marcados?.length ? null
  : (wlLists || []).find(l => iguales(valoresDeLista(l.name, watchlist, wlLists), marcados))?.name ?? null

export const opcionesValores = (watchlist, wlLists, vistas) => {
  const [manual, ...resto] = opcionesUniverso(vistas)
  const deVista = (o) => o.valor.startsWith('vista:')
  return [
    { ...manual, texto: 'Marcarlos a mano' },
    ...(wlLists || []).map(l => ({ valor: `lista:${l.name}`, texto: l.name, grupo: G_LISTAS, n: valoresDeLista(l.name, watchlist, wlLists).length }))
      .filter(o => o.n).map(({ n, ...o }) => ({ ...o, nota: `${n} ${n === 1 ? 'valor' : 'valores'}` })),
    ...resto.filter(deVista).map(o => ({ ...o, grupo: 'Vistas del screener, como estaban cada semana' })),
    ...resto.filter(o => !deVista(o)).map(o => ({ ...o, grupo: 'Nasdaq-100 y S&P 500' })),
  ]
}
const AYUDA = `De dónde salen los valores de la prueba.

«Tus listas»: los valores que tiene hoy esa lista. Si la has hecho hoy, ya sabes cuáles han subido, y el resultado sale mejor de lo que habría sido de verdad.

«Vistas del screener»: cada lunes, las empresas que pasaban la vista esa semana, de las que estaban entonces en el S&P 500 o el Nasdaq-100 («Tus listas» no cuentan en el pasado). Ejemplo: si una empresa la pasa desde marzo de 2020, antes no se compra.

«Nasdaq-100 y S&P 500»: las empresas que estaban en el índice en cada momento, o unas pocas del Nasdaq-100 elegidas cada año.

«Marcarlos a mano»: los que marques abajo. Con «＋ Lista» sumas los de una lista a los que ya tienes.

En las vistas y en los índices, lo comprado sigue hasta que lo vende la estrategia, aunque el valor salga de la lista.`

export default function PanelValores(p) {
  const { mcListFilter, mcSelected, mcUniverso, mcUniversoDatos, setMcListFilter, setMcOnlyFavs, setMcSearch, setMcSelected, setMcUniverso, setMcUniversoDatos, watchlist, wlLists, vistas = [], estado = null } = p
  const [arriba, setArriba] = useState(null)   // los ya marcados, arriba al pasar a mano o al sumar una lista
  // Lo marcado desde fuera (una fila de «Mejores combinaciones», «volver a mis ajustes»): si es justo una lista tuya, se dice cuál.
  useEffect(() => {
    if (mcUniverso !== 'manual' || mcListFilter !== '') return
    const l = listaMarcada(mcSelected, watchlist, wlLists)
    if (l) setMcListFilter(l); else if (mcSelected.length) setArriba(mcSelected)
  }, [mcUniverso, mcListFilter, mcSelected, watchlist, wlLists])
  const ops = opcionesValores(watchlist, wlLists, vistas)
  const limpia = () => { setMcSearch(''); setMcOnlyFavs(false) }
  const elige = (v) => {
    limpia()
    if (v.startsWith('lista:')) { const l = v.slice(6); setMcUniverso('manual'); setMcListFilter(l); setMcSelected(valoresDeLista(l, watchlist, wlLists)); setArriba(null) }
    else if (v === 'manual') { setMcUniverso('manual'); setMcListFilter(null); setArriba(mcSelected) }
    else setMcUniverso(v)
  }
  const suma = (v) => {
    const nuevos = [...new Set([...mcSelected, ...valoresDeLista(v.slice(6), watchlist, wlLists)])]
    limpia(); setMcSelected(nuevos); setMcListFilter(null); setArriba(nuevos)
  }
  const manual = mcUniverso === 'manual', elegida = !manual ? mcUniverso : mcListFilter ? `lista:${mcListFilter}` : 'manual'
  const deLista = manual && mcListFilter ? valoresDeLista(mcListFilter, watchlist, wlLists) : null
  const van = deLista ? deLista.filter(s => mcSelected.includes(s)).length : 0
  const etiqueta = deLista ? `${mcListFilter}${van === deLista.length ? '' : ` · ${van} de ${deLista.length}`}`
    : manual ? (mcSelected.length ? 'A mano' : 'Elige…') : ops.find(o => o.valor === mcUniverso)?.texto || 'Vista del screener'
  return (<>
    <PanelUniverso {...{ mcUniverso, mcUniversoDatos, setMcUniverso, setMcUniversoDatos, vistas, estado }} valores={{ opciones: ops, elegida, onElige: elige, etiqueta, ayuda: AYUDA }}/>
    <SelectorValores {...p} altoMin={380} primero={mcListFilter ? null : arriba}
      sumaLista={<DesplegableBuscador opciones={ops.filter(o => o.grupo === G_LISTAS)} onElige={suma} vacio="＋ Lista" tipo="senal" title="Suma los valores de una lista a los que ya tienes marcados" data="suma-lista" ancho={90}/>}/>
  </>)
}
