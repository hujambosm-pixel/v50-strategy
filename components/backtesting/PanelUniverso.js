// components/backtesting/PanelUniverso.js — Backtesting, panel izquierdo. Universo: la lista manual de siempre o el Nasdaq-100 con los N más volátiles del año anterior o con más momentum (su regla en una frase, el aviso de 2016–2018 y «Regenerar universo»). Elemento 13 del inventario.
// Fase 1 de «el plan con lista» (docs/builder.md §76): el bloque se sacó de pages/index.js TAL CUAL; el estado sigue allí y llega
// por props con el mismo nombre que tenía.
import AvisoUniverso from '../AvisoUniverso'
import { MONO } from '../../lib/utils'
import { reglaDeUniverso, FRASE_REGLA } from '../../lib/universoMc'
import { DesplegableBuscador } from '../BarraGrafico'
import BuilderAyuda from '../BuilderAyuda'
import { INDICES_BT, esIndiceBt, esUniversoConLista } from '../../lib/universoBacktesting'

// §423: las opciones con los valores de cada momento, solo en el Backtesting (le llegan las vistas; el plan tiene su propio selector).
export const opcionesUniverso = (vistas) => [
  { valor: 'manual', texto: 'Lista manual' },
  ...Object.entries(INDICES_BT).map(([valor, x]) => ({ valor, texto: x.nombre, grupo: 'Los valores de cada momento' })),
  ...(vistas || []).map(v => ({ valor: `vista:${v.id}`, texto: `Vista «${v.nombre}»`, grupo: 'Los valores de cada momento' })),
  ...[10, 20, 30].map(n => ({ valor: `ndx_vol_${n}`, texto: `Nasdaq-100 · ${n} más volátiles`, grupo: 'Unos pocos del Nasdaq-100, cada año' })),
  ...[10, 20, 30].map(n => ({ valor: `ndx_mom_${n}`, texto: `Nasdaq-100 · ${n} con más momentum`, grupo: 'Unos pocos del Nasdaq-100, cada año' })),
]
const AYUDA_UNIVERSO = `De dónde salen los valores.

«Lista manual»: los que marcas abajo. Si la lista la has hecho hoy, ya sabes cuáles han subido, y el resultado sale mejor de lo que habría sido de verdad.

«Los valores de cada momento»: el Nasdaq-100 o el S&P 500 con las empresas que tenía ese día, o una vista del screener con las que la pasaban esa semana. Ejemplo: si una empresa entró en el índice en 2020, antes de 2020 no se compra.

Lo comprado sigue hasta que lo vende la estrategia, aunque el valor salga de la lista.`

export default function PanelUniverso({ mcUniverso, mcUniversoDatos, setMcUniverso, setMcUniversoDatos, vistas = undefined, estado = null, valores = null }) {
  const faltan = estado?.universo?.sinPrecios?.length || 0
  // valores (§442, solo «Comparar»): el desplegable único «Valores» de PanelValores, en lugar de «Universo».
  const d = mcUniversoDatos?.[mcUniverso], ops = vistas === undefined ? null : opcionesUniverso(vistas)
  return (
    <div style={{padding:'5px 8px',borderBottom:'1px solid var(--border)',flexShrink:0,display:'flex',flexDirection:'column',gap:4}}>
      {ops&&(
        <div style={{display:'flex',alignItems:'center',gap:6,fontFamily:MONO,fontSize:11,color:'#7aabc8'}}>
          {valores?'Valores':'Universo'}
          <DesplegableBuscador opciones={valores?.opciones||ops} elegida={valores?valores.elegida:mcUniverso} onElige={valores?.onElige||setMcUniverso} etiqueta={valores?.etiqueta||ops.find(o=>o.valor===mcUniverso)?.texto||'Vista del screener'} title="De dónde salen los valores" data="universo" ancho={250}/>
          <BuilderAyuda texto={valores?.ayuda||AYUDA_UNIVERSO}/>
        </div>
      )}
      {!ops&&<label style={{display:'flex',alignItems:'center',gap:6,fontFamily:MONO,fontSize:10,color:'#7aabc8'}}>
        Universo
        <select value={mcUniverso} onChange={e=>setMcUniverso(e.target.value)}
          style={{flex:1,background:'var(--bg3)',border:'1px solid var(--border)',color:'var(--text)',fontFamily:MONO,fontSize:10,padding:'3px 5px',borderRadius:4,minWidth:0}}>
          <option value="manual">Lista manual</option>
          {[10,20,30].map(n=><option key={n} value={`ndx_vol_${n}`}>Nasdaq-100 · {n} más volátiles</option>)}
          {[10,20,30].map(n=><option key={`m${n}`} value={`ndx_mom_${n}`}>Nasdaq-100 · {n} con más momentum</option>)}
        </select>
      </label>}
      {esUniversoConLista(mcUniverso)&&(
        <div data-universo-lista="" style={{fontSize:12,color:'#a8ccdf',lineHeight:1.45}}>
          {d?.error?<span style={{color:'#ff8fa0'}}>{d.error}</span>
            :!d?'Leyendo la lista…'
            :esIndiceBt(mcUniverso)?`Cada valor se puede comprar solo mientras está en el índice. Desde ${INDICES_BT[mcUniverso].desde.slice(0,4)}.`
            :'Cada lunes, los que pasan la vista esa semana.'}
          {d&&!d.error&&<div style={{color:'#ffd166'}}>{faltan?`Faltan los precios de ${faltan} de las ${estado.universo.total} empresas del periodo (casi todas ya no cotizan)`:'Faltan empresas que ya no cotizan'}: el resultado puede salir mejor de lo real.</div>}
        </div>
      )}
      {mcUniverso!=='manual'&&!esUniversoConLista(mcUniverso)&&(
        <div style={{fontFamily:MONO,fontSize:10,color:'#a8ccdf',lineHeight:1.5}}>
          {/* Con volatilidad, el texto de siempre tal cual; con momentum, su regla en una frase (lib/universoMc.js). */}
          {reglaDeUniverso(mcUniverso)==='momentum'?(<>
          Cada 1 de enero, los {mcUniverso.split('_').pop()} miembros del Nasdaq-100 {FRASE_REGLA.momentum}. Solo pueden recibir
          ENTRADAS mientras están en el universo; las posiciones abiertas siguen hasta su salida normal. Los activos son los del universo
          en el periodo elegido. Solo con Capital concentrado y una estrategia.
          </>):(<>
          Cada 1 de enero, los {mcUniverso.split('_').pop()} miembros del Nasdaq-100 con mayor volatilidad del año anterior. Solo pueden recibir
          ENTRADAS mientras están en el universo; las posiciones abiertas siguen hasta su salida normal. Los activos son los del universo
          en el periodo elegido. Solo con Capital concentrado y una estrategia.
          </>)}
          <div style={{color:'#ffd166',marginTop:3}}>
            El universo empieza el 01/01/2016. En 2016–2018, entre el 14 % y el 22 % de los miembros elegibles no tienen datos de precios
            (deslistados): no se pueden medir ni elegir, así que esos años salen sesgados.
          </div>
          {/* V9.994: si falta el año en curso en universo_screener, aviso y «Regenerar universo» (components/AvisoUniverso.js). */}
          <AvisoUniverso datos={mcUniversoDatos[mcUniverso]} onRecarga={()=>setMcUniversoDatos({})}/>
        </div>
      )}
    </div>
  )
}
