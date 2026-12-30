// components/CarteraPlan.js — EL EDITOR DE LA CARTERA ÚNICA del plan (docs/builder.md §332; boceto bocetos/plan-parte-unica.html, aceptado
// por Sergi el 06/12: «sí, a todas»). Sustituirá a las partes de la tarjeta «Cartera» de components/BuilderPlan.js en el commit siguiente;
// de momento NADA lo usa en la app (solo su prueba de montaje, scripts/comprobaciones/plan-cartera-editor.js). No calcula nada: cambia la
// cartera de los ajustes (a.cartera, formato de lib/builder/carteraPantalla.js) con onCambia(cartera nueva).
//   Arriba, una barra con el % de cada pieza. Una FILA por pieza con su % y sus € del dinero inicial, y 🗑: un activo (buscador), la
//   liquidez o una estrategia (plegada a una línea: su nombre, dónde opera y dónde espera su dinero; al abrirla, lo mismo que una parte con
//   estrategia: estrategia, velas, valores, reparto entre sus valores, filtros, «Espera en…» con su regla y «Si llega una aportación…»).
//   «＋ Añadir ▾» (Un activo / Una estrategia / Liquidez), la suma con «Repartir el resto», a dónde van las aportaciones (solo si hay),
//   las REGLAS de toda la cartera (components/NormasPesos.js, que nombran cada estrategia por su nombre) y «Así se lee».
//   Props: c (la cartera), onCambia(c), capital (el dinero inicial, para los €), conAportaciones, estrategias (las de tarjetas), resumenes
//   ({ id: 'pasa' | 'noPasa' | … }), valores ([{ simbolo, nombre }] con precios guardados), datosLista, vistaLista, ponVista(k)(v),
//   watchlistDe(lista), nombreVista(universo), estrategiaDe(id) y los componentes de la pantalla del plan Segmentos, CampoNumero, Etiqueta.
//   inicial (para las pruebas de montaje): { abiertas: [id…], valores: [id…], menu, otroEspera: [id…], pideEjemplo }.
//   §335 (ya en la pantalla del plan): vistas ([{ id, nombre }] del screener: «Vista del screener» como valores, §275), periodo ({ desde,
//   hasta }: cuántos valores pasan la vista en él), onAbrirEstrategia(pieza) («Abrir la estrategia ›»), pieEstrategias (al pie del selector
//   de estrategias) y asiSeLee (false: «Así se lee» va en la columna derecha del plan). El apalancamiento, con una sola pieza de un valor.
import { useState } from 'react'
import { B, C, S } from '../lib/builder/estilo'
import Ayuda from './BuilderAyuda'
import BuscadorValor from './BuscadorValor'
import NormasPesos from './NormasPesos'
import OciosoRegla from './OciosoRegla'
import FiltrosDelPlan from './FiltrosDelPlan'
import { SelectorEstrategia } from './ListaEstrategias'
import PanelAsignacion from './backtesting/PanelAsignacion'
import PanelPesos from './backtesting/PanelPesos'
import PanelUniverso from './backtesting/PanelUniverso'
import SelectorValores from './backtesting/SelectorValores'
import { COLORES_BLOQUE } from './PlanDetalle'
import { RESULTADOS } from '../lib/buscador'
import { mantieneLista } from '../lib/planes/estrategia'
import { AYUDA_PLAN, OCIOSOS_FIJOS, esSemanal, sinVelasDe, velasDeEstrategia, velasDelPlan, estrategiaBloque, euros } from '../lib/builder/planPantalla'
import { ETIQUETA_BORRADA } from '../lib/builder/planesGuardados'
import { INDICES_BT, esIndiceBt, esUniversoConLista, universoNdx } from '../lib/universoBacktesting'
import { DesplegableBuscador } from './BarraGrafico'
import { esUniversoVista, universoDeVista } from '../lib/planes/vistaUniverso'
import { AYUDA_VISTA, avisoVista, cuentaVista, lineaFiltros, notaListas, textoCuenta } from '../lib/builder/vistaPlan'
import { reglaOciosoNueva, AYUDA_OCIOSO_REGLA } from '../lib/builder/ociosoReglaPantalla'
import { EJEMPLOS_NORMAS } from '../lib/builder/normasPesos'
import { entraSale } from '../lib/builder/entraSale'
import { MAX_PIEZAS_CARTERA, LIQUIDEZ, esLiquidez, hayLiquidez, anadePieza, quitaPieza, cambiaPieza, repartirRestoCartera, sumaCartera, redondeaPct, pesosParaReglas,
  nombreEstrategiaPieza, dondePieza, etiquetasCartera, valoresReglasCartera, lineasCartera, carteraDeEjemplo, carteraEnBlanco, AYUDA_CARTERA } from '../lib/builder/carteraPantalla'

const ROJO = C.rojo, VERDE = C.verde, AMARILLO = C.amarillo
const campo = { fontFamily: B.letra, fontSize: B.base, background: B.fondo, color: B.texto, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '7px 10px' }
const linea = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }
const textoPct = (x) => String(redondeaPct(x)).replace('.', ',')
const APORTACIONES_CARTERA = [['ahora', 'Según los pesos de ahora'], ['partida', 'Según los de partida'], ['atras', 'A la que más se ha quedado atrás'], ['liquidez', 'A la liquidez']]
const listaDeAccion = (p) => ({ ...(p.lista || {}), universo: 'manual', simbolos: p.activo ? [p.activo] : [] })
const colorDe = (k) => COLORES_BLOQUE[k % COLORES_BLOQUE.length]

export default function CarteraPlan({ c, onCambia, capital = 0, conAportaciones = false, estrategias = [], resumenes = {}, valores = [], datosLista = null, vistaLista = {}, ponVista = () => () => {},
  watchlistDe = () => [], nombreVista = null, estrategiaDe = null, Segmentos, CampoNumero, Etiqueta, inicial = null, vistas = null, periodo = null, onAbrirEstrategia = null,
  pieEstrategias = null, asiSeLee = true }) {
  const [abiertas, setAbiertas] = useState(() => new Set(inicial?.abiertas || []))
  const [valoresAb, setValoresAb] = useState(() => new Set(inicial?.valores || []))
  // §154: los valores marcados al abrir el selector de una pieza salen arriba y se quedan ahí (la lista no salta al marcar o desmarcar).
  const [primeros, setPrimeros] = useState({})
  const [menu, setMenu] = useState(!!inicial?.menu)
  const [otroEspera, setOtroEspera] = useState(() => new Set(inicial?.otroEspera || []))
  const [pideEjemplo, setPideEjemplo] = useState(inicial?.pideEjemplo ? EJEMPLOS_NORMAS.find(e => e.id === inicial.pideEjemplo) || null : null)
  const ps = c?.piezas || [], suma = sumaCartera(c), cuadra = Math.abs(suma - 100) < 1e-6
  const alterna = (set, id) => set(s => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x })
  const pon = (id, f) => onCambia(cambiaPieza(c, id, f))
  const estDe = (p) => estrategiaBloque(p, estrategiaDe) || estrategias.find(s => String(s.id) === String(p.estId)) || null
  const etiquetas = etiquetasCartera(c, estrategias, nombreVista)
  const anade = (tipo) => {
    setMenu(false)
    if (tipo === 'liquidez') { onCambia(anadePieza(c, 'activo', { simbolo: LIQUIDEZ })); return }
    const n = anadePieza(c, tipo)
    onCambia(n)
    if (tipo === 'estrategia') { const id = n.piezas[n.piezas.length - 1]?.id; if (id) setAbiertas(s => new Set([...s, id])) }
  }
  const cargaEjemplo = (e) => { onCambia(carteraDeEjemplo(e, estrategias)); setPideEjemplo(null) }

  // ── Las piezas ──
  // §336: la cabecera de cada pieza, en UNA línea: si no cabe, se acorta el nombre del activo (con «…»), no baja la papelera. §337: sin
  // recortar lo que sobresale (la lista de sugerencias del buscador se ve debajo): encoge el buscador (prop encoge de BuscadorValor).
  const cabecera = (p, k, hijos) => {
    const eur = (Number(capital) || 0) * (Number(p.peso) || 0) / 100
    return (
      <div style={{ ...linea, flexWrap: 'nowrap', padding: '8px 10px' }}>
        <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: colorDe(k), flex: 'none' }}/>
        {hijos}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}><CampoNumero etiqueta={`% de la pieza ${k + 1}`} valor={p.peso} onCambia={v => pon(p.id, { peso: v })} ancho={62}/> %</span>
        <span data-euros-pieza style={{ ...S.apagado, minWidth: 64, textAlign: 'right' }}>{euros(eur, 0)}</span>
        <button type="button" data-boton="quitar-pieza" title="Quitar esta pieza de la cartera" aria-label={`Quitar la pieza ${k + 1}`} onClick={() => onCambia(quitaPieza(c, p.id))}
          style={{ ...S.boton, padding: '3px 8px', fontSize: 13, color: ROJO, borderColor: ROJO }}>🗑</button>
      </div>
    )
  }
  const piezaActivo = (p, k) => (
    <div key={p.id} data-pieza={p.id} data-tipo-pieza={esLiquidez(p) ? 'liquidez' : 'activo'} style={{ border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, background: B.fondo }}>
      {cabecera(p, k, esLiquidez(p)
        ? <span style={{ fontWeight: 600, color: B.titulo }} title="Efectivo que no rinde: queda quieto (o lo usan las reglas)">💵 Liquidez</span>
        : <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: '1 1 auto' }}><span aria-hidden="true">📦</span>
            <BuscadorValor valores={valores.filter(v => v.simbolo !== LIQUIDEZ)} valor={p.simbolo || ''} onCambia={s => pon(p.id, { simbolo: s })} etiqueta={`Activo de la pieza ${k + 1}`} anchoNombre={110} anchoCampo="11ch" encoge/></span>)}
    </div>
  )
  const piezaEstrategia = (p, k) => {
    const est = estDe(p), abierta = abiertas.has(p.id), nombre = nombreEstrategiaPieza(p, estrategias)
    const Lp = p.donde === 'lista' ? (p.lista || {}) : listaDeAccion(p), uni = !!Lp.universo && Lp.universo !== 'manual', marc = Lp.simbolos || [], varios = p.donde === 'lista' && (uni || marc.length >= 2)
    const mant = varios && mantieneLista({ ...p, estrategia: est ? { definition: est.definition } : null })   // §452: compra la lista entera y la mantiene
    const abiertoV = valoresAb.has(p.id) || (!uni && !marc.length), vEst = velasDeEstrategia(est), vPlan = velasDelPlan(p, est)
    const ponValores = (key) => (v) => pon(p.id, x => {
      const l0 = x.donde === 'lista' ? x.lista : listaDeAccion(x), l = { ...l0, [key]: typeof v === 'function' ? v(l0[key]) : v }
      const uno = (l.universo || 'manual') === 'manual' && (l.simbolos || []).length === 1
      return uno ? { ...x, lista: l, donde: 'accion', activo: l.simbolos[0] } : { ...x, lista: l, donde: 'lista', activo: '' }
    })
    const ponLista = (key) => (v) => pon(p.id, x => ({ ...x, lista: { ...x.lista, [key]: typeof v === 'function' ? v(x.lista[key]) : v } }))
    // §275: una vista del screener como valores (solo con «Capital concentrado», como el Nasdaq-100); «Ninguna» vuelve a los marcados. En un solo cambio.
    const esVista = esUniversoVista(Lp.universo), datosVista = esVista ? vistaLista.universoDatos?.[Lp.universo] : null
    const cuentaV = datosVista && !datosVista.error ? cuentaVista(datosVista.semanas, periodo?.desde || '', periodo?.hasta || '9999-12-31') : null, pegVista = avisoVista(datosVista)
    const conLista = esUniversoConLista(Lp.universo), esNdx = esIndiceBt(Lp.universo), datosNdx = esNdx ? vistaLista.universoDatos?.[Lp.universo] : null   // §453: el Nasdaq-100 entero
    const ndx = datosNdx && !datosNdx.error && periodo?.desde ? universoNdx(datosNdx.miembros, new Set(datosNdx.conPrecios), periodo.desde, periodo.hasta || '9999-12-31') : null
    const eligeVista = (u) => pon(p.id, x => {
      const l0 = x.donde === 'lista' ? x.lista : listaDeAccion(x), l = { ...l0, universo: u || 'manual', ...(u ? { modo: 'concentrado' } : {}) }
      const uno = l.universo === 'manual' && (l.simbolos || []).length === 1
      return uno ? { ...x, lista: l, donde: 'accion', activo: l.simbolos[0] } : { ...x, lista: l, donde: 'lista', activo: '' }
    })
    const ocioso = p.ocioso || LIQUIDEZ, otro = otroEspera.has(p.id) || !OCIOSOS_FIJOS.some(([v]) => v === ocioso)
    const espera = ocioso === LIQUIDEZ ? 'espera en liquidez' : `espera en ${ocioso}${p.ociosoRegla ? ' (con su regla)' : ''}`
    return (
      <div key={p.id} data-pieza={p.id} data-tipo-pieza="estrategia" style={{ border: `1px solid color-mix(in srgb, ${colorDe(k)} 55%, ${B.borde})`, borderRadius: B.radioBoton, background: B.fondo }}>
        {cabecera(p, k, <button type="button" data-fila-pieza aria-expanded={abierta} onClick={() => alterna(setAbiertas, p.id)} title={abierta ? 'Plegar la estrategia' : 'Abrir la estrategia para cambiarla'}
          style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: '1 1 200px', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, fontFamily: B.letra, fontSize: B.base, color: B.texto, textAlign: 'left' }}>
          <span aria-hidden="true">⚙</span>
          <span style={{ minWidth: 0 }}>
            <span data-nombre-pieza style={{ display: 'block', fontWeight: 600, color: nombre ? B.titulo : AMARILLO, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombre || 'Elige la estrategia'}</span>
            <span data-resumen-pieza style={{ display: 'block', ...S.apagado, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mant ? <>compra {uni ? dondePieza(p, nombreVista) : `los ${marc.length} valores`} y mantiene</> : <>en {dondePieza(p, nombreVista)} · velas {vPlan} · sin señal, {espera}</>}</span>
          </span>
          <span aria-hidden="true" style={{ color: B.secundario, flex: 'none' }}>{abierta ? '▾' : '▸'}</span>
        </button>)}
        {abierta && <div data-cuerpo-pieza style={{ borderTop: `1px solid ${B.borde}`, padding: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <Etiqueta texto="Estrategia" ayuda={AYUDA_PLAN.estrategia}/>
            <SelectorEstrategia valor={p.estId} onElige={id => pon(p.id, { estId: String(id), foto: null })} estiloBoton={{ ...campo, maxWidth: '100%' }}
              extra={p.foto && String(p.foto.id) === String(p.estId) && !estrategias.some(s => String(s.id) === String(p.estId)) ? { id: p.estId, name: p.foto.name, etiqueta: ETIQUETA_BORRADA, colorEtiqueta: AMARILLO } : null}
              estrategias={estrategias.map(s => { const res = resumenes[s.id], xs = [res && RESULTADOS[res.clave].nombre, esSemanal(s) ? 'semanal' : null].filter(Boolean)
                return { id: s.id, name: s.name, etiqueta: xs.join(' · ') || null, colorEtiqueta: { usa: VERDE, duda: AMARILLO, desc: ROJO }[res?.clave] } })} pie={pieEstrategias}/>
            {onAbrirEstrategia && est && estrategias.some(s => String(s.id) === String(p.estId)) && <div style={{ marginTop: 6 }}><button data-boton="abrir-estrategia" type="button" style={{ ...S.enlace, fontSize: 13 }} onClick={() => onAbrirEstrategia(p)}
              title="Abre esta estrategia para verla o cambiarla; si el plan tiene cambios sin guardar, pregunta antes">Abrir la estrategia ›</button></div>}
            {(() => { const es = est ? entraSale(est) : null; return es && <div data-entra-sale title={es.larga} style={{ ...S.secundario, fontSize: 12.5, marginTop: 6 }}>🔁 {es.corta}</div> })()}
          </div>
          {!mant && !uni && marc.some(s => /-(USD|EUR)$/.test(s)) && <div data-fin-de-semana title="El plan va por días de bolsa. Si vende Bitcoin el sábado a 100.000, sale el lunes vendido a 100.000." style={{ ...S.secundario, fontSize: 13 }}>Lo que opere en fin de semana sale el lunes, a su precio real.</div>}
          {!mant && <div data-velas-pieza={vPlan}>
            <Etiqueta texto="Velas" ayuda={AYUDA_PLAN.velas}/>
            <Segmentos etiquetaGrupo={`Velas de la pieza ${k + 1}`} valor={vPlan} onCambia={v => pon(p.id, { velas: v === vEst ? null : v })}
              opciones={[['diarias', vEst === 'diarias' && !sinVelasDe(est) ? 'Diarias · las de la estrategia' : 'Diarias'], ['semanales', vEst === 'semanales' ? 'Semanales · las de la estrategia' : 'Semanales']]}/>
          </div>}
          <div>
            <Etiqueta texto="Valores · dónde se aplica" ayuda={AYUDA_PLAN.dondeSeAplica}/>
            <div data-resumen-valores data-abierto={abiertoV ? 'si' : 'no'} style={{ display: 'flex', alignItems: 'center', gap: 10, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '6px 10px' }}>
              <span data-marcados style={{ flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, color: uni || marc.length ? B.titulo : AMARILLO }}>
                {uni ? dondePieza(p, nombreVista) : !marc.length ? 'Ningún valor marcado' : marc.length === 1 ? marc[0] : `${marc.length} valores · ${marc.slice(0, 4).join(', ')}${marc.length > 4 ? '…' : ''}`}</span>
              <button type="button" data-boton="cambiar-valores" aria-expanded={abiertoV} style={{ ...S.boton, padding: '4px 10px', fontSize: 13, flex: 'none' }} onClick={() => { if (!valoresAb.has(p.id)) setPrimeros(x => ({ ...x, [p.id]: marc })); alterna(setValoresAb, p.id) }}>{abiertoV ? 'Hecho ▴' : 'Cambiar ▾'}</button>
            </div>
            {esVista && <div data-info-vista style={{ marginTop: 6, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 3 }}>
              {!datosVista ? <div style={S.secundario}>Leyendo la vista del screener…</div> : datosVista.error ? <div data-aviso-vista style={{ color: AMARILLO }}>{datosVista.error}</div> : <>
                <div data-filtros-vista title={lineaFiltros(datosVista.vista)} style={{ ...S.secundario, display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>Filtros: {lineaFiltros(datosVista.vista)}</span><Ayuda texto={AYUDA_VISTA} etiqueta="Una vista del screener como valores"/></div>
                {cuentaV?.semanas ? <div data-cuenta-vista style={S.secundario}>{textoCuenta(cuentaV)}</div> : null}
                {notaListas(datosVista.vista) && <div data-sin-listas style={S.secundario}>{notaListas(datosVista.vista)}</div>}
                {pegVista && <div data-aviso-vista style={{ color: AMARILLO }}>{pegVista}</div>}
              </>}
            </div>}
            {esNdx && <div data-info-ndx style={{ marginTop: 6, fontSize: 13, ...S.secundario }}>{!datosNdx ? 'Leyendo el Nasdaq-100…' : datosNdx.error ? <span style={{ color: AMARILLO }}>{datosNdx.error}</span> : <>Cada empresa cuenta solo mientras está en el índice. Desde 2016.{ndx ? ` ${ndx.simbolos.length} empresas distintas en el periodo.` : ''}
              {ndx?.sinPrecios.length ? <div style={{ color: AMARILLO }}>Faltan los precios de {ndx.sinPrecios.length} de {ndx.total}, casi todas desaparecidas: el resultado puede salir mejor de lo real.</div> : null}</>}</div>}
            {abiertoV && <div data-lista="valores" className="bp-mc" style={{ marginTop: 6 }}>
              {vistas && <div data-vista-plan style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderBottom: `1px solid ${B.borde}` }}>
                <span style={{ ...S.secundario, fontSize: 13, flex: 'none' }}>Lista</span>
                <DesplegableBuscador data="vista-plan" tipo="lista" ancho={360} elegida={conLista ? Lp.universo : ''} etiqueta={esNdx ? INDICES_BT[Lp.universo].nombre : esVista ? `Vista «${nombreVista ? nombreVista(Lp.universo) : Lp.universo}»` : 'La que marques abajo'} title="De dónde salen los valores" onElige={eligeVista}
                  opciones={[{ valor: '', texto: 'La que marques abajo' }, ...Object.entries(INDICES_BT).map(([valor, x]) => ({ valor, texto: x.nombre, grupo: 'Los valores de cada momento' })), ...vistas.map(v => ({ valor: universoDeVista(v.id), texto: `Vista «${v.nombre}»`, grupo: 'Los valores de cada momento' }))]}/>
              </div>}
              {!conLista && <>
              <PanelUniverso mcUniverso={Lp.universo} mcUniversoDatos={vistaLista.universoDatos} setMcUniverso={ponValores('universo')} setMcUniversoDatos={ponVista('universoDatos')}/>
              <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 330 }}>
                <SelectorValores mcListFilter={vistaLista.lista} mcOnlyFavs={vistaLista.favs} mcSearch={vistaLista.busca} mcSelected={marc} mcUniverso={Lp.universo}
                  setMcListFilter={ponVista('lista')} setMcOnlyFavs={ponVista('favs')} setMcSearch={ponVista('busca')} setMcSelected={ponValores('simbolos')} watchlist={watchlistDe(Lp)} wlLists={datosLista?.wlLists || []} primero={primeros[p.id] || marc}/>
              </div>
              </>}
            </div>}
          </div>
          {mant && <div data-mantiene-lista style={S.secundario}>Compra el primer día todos los valores, a partes iguales, y los mantiene.{esVista ? ' Cada lunes vende lo que sale de la lista y, con ese dinero, compra lo que entra; lo demás no se toca.' : esNdx ? ' Cuando cambia el índice, vende lo que sale y, con ese dinero, compra lo que entra; lo demás no se toca.' : ''}</div>}
          {varios && !mant && <div>
            <Etiqueta texto="Reparto entre sus valores" ayuda={AYUDA_PLAN.reparto}/>
            <div data-lista="reparto" className="bp-mc">
              <PanelAsignacion unSoloModo mcStratSelected={[p.estId]} mcUniverso={Lp.universo} selectedModos={[Lp.modo]} setSelectedModos={() => {}} mcMode={Lp.modo} setMcMode={ponLista('modo')} mcSectionOpen={vistaLista.seccion} setMcSectionOpen={ponVista('seccion')}
                mcAssumedStopPct={Lp.assumedStopPct} setMcAssumedStopPct={ponLista('assumedStopPct')} mcCalculoPrioridad={Lp.calculoPrioridad} setMcCalculoPrioridad={ponLista('calculoPrioridad')} mcCriterioUso={Lp.criterioUso} setMcCriterioUso={ponLista('criterioUso')}
                mcMaxAccumRisk={Lp.maxAccumRisk} setMcMaxAccumRisk={ponLista('maxAccumRisk')} mcMaxPortfolioPct={Lp.maxPortfolioPct} setMcMaxPortfolioPct={ponLista('maxPortfolioPct')} mcMaxPosiciones={Lp.maxPosiciones} setMcMaxPosiciones={ponLista('maxPosiciones')}
                mcMomGateThr={Lp.momGateThr} setMcMomGateThr={ponLista('momGateThr')} mcMomentumN={Lp.momentumN} setMcMomentumN={ponLista('momentumN')} mcPrioridad={Lp.prioridad} setMcPrioridad={ponLista('prioridad')} mcProxGateThr={Lp.proxGateThr} setMcProxGateThr={ponLista('proxGateThr')}
                mcRiskPerTrade={Lp.riskPerTrade} setMcRiskPerTrade={ponLista('riskPerTrade')} mcRsGateThr={Lp.rsGateThr} setMcRsGateThr={ponLista('rsGateThr')} mcRsWindow={Lp.rsWindow} setMcRsWindow={ponLista('rsWindow')}/>
              <PanelPesos mcMode={Lp.modo} mcSelected={marc} mcWeights={Lp.pesos} setMcWeights={ponLista('pesos')}/>
            </div>
          </div>}
          {est && <FiltrosDelPlan estrategia={est} filtros={p.filtros} onCambia={v => pon(p.id, { filtros: v })} velasPlan={vPlan} valores={valores} inicial={null}/>}
          {!mant && <div data-espera-pieza={ocioso}>
            <Etiqueta texto="Sin señal, su dinero espera en" ayuda={AYUDA_CARTERA.espera}/>
            <Segmentos etiquetaGrupo={`Dónde espera el dinero de la pieza ${k + 1}`} valor={otro ? 'OTRO' : ocioso}
              onCambia={v => { if (v === 'OTRO') setOtroEspera(s => new Set([...s, p.id])); else { setOtroEspera(s => { const x = new Set(s); x.delete(p.id); return x }); pon(p.id, x => ({ ...x, ocioso: v, ...(v === LIQUIDEZ ? { ociosoRegla: null } : {}) })) } }}
              opciones={[...OCIOSOS_FIJOS, ['OTRO', 'Otro activo']]}/>
            {otro && <div style={{ marginTop: 8 }}><BuscadorValor valores={valores.filter(v => v.simbolo !== LIQUIDEZ)} valor={OCIOSOS_FIJOS.some(([v]) => v === ocioso) ? '' : ocioso} onCambia={s => pon(p.id, { ocioso: s })} etiqueta={`Dónde espera el dinero de la pieza ${k + 1}`}/></div>}
            {ocioso !== LIQUIDEZ && <div data-cuando-espera={p.ociosoRegla ? 'regla' : 'siempre'} style={{ marginTop: 10 }}>
              <Etiqueta texto="Cuándo está dentro" ayuda={AYUDA_OCIOSO_REGLA.cuando}/>
              <Segmentos etiquetaGrupo={`Cuándo está dentro lo que espera de la pieza ${k + 1}`} valor={p.ociosoRegla ? 'regla' : 'siempre'} onCambia={v => pon(p.id, { ociosoRegla: v === 'regla' ? (p.ociosoRegla || reglaOciosoNueva(ocioso)) : null })}
                opciones={[['siempre', 'Siempre'], ['regla', 'Solo cuando lo diga una regla']]}/>
              {p.ociosoRegla && <OciosoRegla regla={p.ociosoRegla} ocioso={ocioso} onCambia={r => pon(p.id, { ociosoRegla: r })} valores={valores} estrategia={nombre} Segmentos={Segmentos}/>}
            </div>}
          </div>}
          {conAportaciones && p.donde !== 'lista' && <div>
            <Etiqueta texto="Si llega una aportación con la operación abierta" ayuda={AYUDA_PLAN.dentro}/>
            <Segmentos etiquetaGrupo={`Si llega una aportación con la operación abierta (pieza ${k + 1})`} valor={p.aportacionDentro || 'espera'} onCambia={v => pon(p.id, { aportacionDentro: v })}
              opciones={[['espera', 'Espera hasta la siguiente compra'], ['compra', 'Compra más acción']]}/>
          </div>}
          {ps.length === 1 && p.donde !== 'lista' && <div data-apalancamiento-pieza>
            <Etiqueta texto="Apalancamiento" ayuda={AYUDA_PLAN.apalancamiento}/>
            <Segmentos etiquetaGrupo="Apalancamiento" valor={p.apalancamiento || 1} onCambia={v => pon(p.id, { apalancamiento: v })} opciones={[[1, 'No'], [2, '×2'], [3, '×3']]}/>
          </div>}
        </div>}
      </div>
    )
  }

  // ── Las reglas y «Así se lee» ──
  const bReglas = { ...pesosParaReglas(c), aportaciones: c?.aportaciones || 'ahora', normas: c?.normas || [] }
  const valoresReglas = valoresReglasCartera(c, estrategias, valores, nombreVista)

  return (
    <div data-cartera-plan style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ ...linea, gap: 2 }}><span style={{ fontWeight: 700, color: B.titulo }}>Tu cartera</span><Ayuda texto={AYUDA_CARTERA.cartera} etiqueta="Tu cartera"/>
        <span style={{ ...S.apagado, marginLeft: 8 }}>{ps.length === 1 ? '1 pieza' : `${ps.length} piezas`}</span></div>
      {ps.length > 0 && <div data-barra-cartera title={ps.map(p => `${textoPct(p.peso)} % ${p.tipo === 'estrategia' ? (nombreEstrategiaPieza(p, estrategias) || 'estrategia') : esLiquidez(p) ? 'Liquidez' : p.simbolo || '¿?'}`).join(' · ')}
        style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', background: B.borde }}>
        {ps.map((p, k) => <div key={p.id} style={{ width: `${Math.max(0, Number(p.peso) || 0) / Math.max(100, suma) * 100}%`, background: colorDe(k) }}/>)}
      </div>}
      {!ps.length && <div data-cartera-vacia style={S.secundario}>Tu cartera está vacía. Añade un activo (lo compras y lo mantienes), una estrategia (compra y vende con sus señales) o la liquidez; o carga un ejemplo en «Reglas».</div>}
      {ps.map((p, k) => p.tipo === 'estrategia' ? piezaEstrategia(p, k) : piezaActivo(p, k))}
      <div style={{ ...linea, gap: 10 }}>
        <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          <button type="button" data-boton="anadir-pieza" aria-expanded={menu} disabled={ps.length >= MAX_PIEZAS_CARTERA} title={ps.length >= MAX_PIEZAS_CARTERA ? `Como mucho ${MAX_PIEZAS_CARTERA} piezas` : 'Añadir una pieza a la cartera'}
            onClick={() => setMenu(x => !x)} style={{ ...S.boton, padding: '6px 12px', fontSize: 13 }}>＋ Añadir ▾</button>
          <Ayuda texto={AYUDA_CARTERA.anadir} etiqueta="Añadir una pieza"/>
          {menu && <div data-menu-anadir role="menu" style={{ position: 'absolute', bottom: '100%', left: 0, zIndex: 30, marginBottom: 4, background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, boxShadow: '0 8px 24px rgba(0,0,0,0.45)', padding: 4, minWidth: 260 }}>
            {[['activo', '📦 Un activo', 'Lo compras y lo mantienes (SPY, oro, TQQQ…)'], ['estrategia', '⚙ Una estrategia', 'Compra y vende con las señales de una de tus estrategias'], ['liquidez', '💵 Liquidez', 'Efectivo que no rinde', hayLiquidez(c)]].map(([v, t, sub, ya]) =>
              <button key={v} type="button" role="menuitem" data-anadir={v} disabled={!!ya} title={ya ? 'La cartera ya tiene liquidez' : sub} onClick={() => anade(v)}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 8px', background: 'transparent', border: 'none', borderRadius: 4, cursor: ya ? 'not-allowed' : 'pointer', fontFamily: B.letra, fontSize: B.base, color: ya ? B.apagado : B.texto }}>
                <div style={{ fontWeight: 600, color: ya ? B.apagado : B.titulo }}>{t}</div><div style={{ ...S.apagado, fontSize: 12 }}>{ya ? 'Ya está en tu cartera' : sub}</div></button>)}
          </div>}
        </span>
        {ps.length > 0 && (cuadra ? <span data-suma-cartera={suma} style={{ color: VERDE }}>Suman 100 % ✓</span>
          : <span data-suma-cartera={suma} style={{ color: ROJO, display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>✕ Suman {textoPct(suma)} %: tienen que sumar 100 %.
            <button type="button" data-boton="repartir-resto" title="Lo que falta (o sobra) para el 100 %, a la última pieza" onClick={() => onCambia(repartirRestoCartera(c))} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}>Repartir el resto</button></span>)}
      </div>
      {conAportaciones && ps.length > 0 && <div data-aportaciones-cartera={c.aportaciones || 'ahora'}>
        <Etiqueta texto="Tus aportaciones van" ayuda={AYUDA_CARTERA.aportaciones}/>
        <Segmentos etiquetaGrupo="A dónde van tus aportaciones" valor={c.aportaciones || 'ahora'} onCambia={v => onCambia({ ...c, aportaciones: v })} opciones={APORTACIONES_CARTERA}/>
      </div>}
      <div data-reglas-cartera style={{ borderTop: `1px solid ${B.borde}`, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Etiqueta texto="Reglas de la cartera" ayuda={AYUDA_CARTERA.reglas}/>
        <NormasPesos b={bReglas} n={1} valores={valoresReglas} estrategias={estrategias} etiquetas={etiquetas} onCambia={ns => onCambia({ ...c, normas: ns })}
          onEjemplo={e => { if (carteraEnBlanco(c)) cargaEjemplo(e); else setPideEjemplo(e) }}/>
        {pideEjemplo && <div data-pregunta-ejemplo style={{ color: AMARILLO, ...linea }}>⚠ Cargar «{pideEjemplo.nombre}» cambia las piezas y las reglas de tu cartera.
          <button type="button" data-boton="si-ejemplo" onClick={() => cargaEjemplo(pideEjemplo)} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}>Sí, cargarlo</button>
          <button type="button" data-boton="no-ejemplo" onClick={() => setPideEjemplo(null)} style={{ ...S.boton, padding: '3px 9px', fontSize: 13 }}>Cancelar</button></div>}
      </div>
      {asiSeLee && <div data-asi-se-lee-cartera style={{ border: `1px dashed ${B.borde}`, borderRadius: B.radioBoton, padding: '8px 10px', background: B.fondo }}>
        <div style={{ fontWeight: 700, color: B.titulo, marginBottom: 4 }}>Así se lee</div>
        {lineasCartera(c, estrategias, { conAportaciones, nombreVista }).map((t, j) => <div key={j} data-frase-cartera={j} style={{ color: j ? B.texto : B.titulo, marginTop: j ? 4 : 0, lineHeight: 1.45 }}>{t}</div>)}
      </div>}
    </div>
  )
}
