// components/BuilderPanel.js — la pestaña «Builder» (docs/builder.md): tanda 1 con el aspecto del boceto (tanda 1b). La barra de
// los tres pasos (indicativa) y «Mi trabajo», la lista de mis estrategias (lib/builder/misListas.js), con el estilo de
// lib/builder/estilo.js (solo el Builder; el resto de la app no cambia). §58: «Mi trabajo» compacto: arriba a la derecha, «En blanco» y «Desde una plantilla»; duplicar, el icono de cada fila; una línea por estrategia y el buscador arriba de la lista. No crea nada por su cuenta: abre el editor por tarjetas
// (V9.1043, components/BuilderEditor.js, el paso 1) con una COPIA nueva (de la plantilla o de la estrategia elegida), que se guarda
// al pulsar «Guardar y pasar al paso 2»; una estrategia de código se abre en su apartado «Código de la estrategia» (V9.1048). El paso 2
// («Probarla contra el azar») es otra pantalla del propio Builder: components/BuilderAzar.js (§45–§46). §59: un solo sistema de pruebas; las antiguas de lotes se retiraron. Se edita pulsando el nombre.
import { useState, useEffect, useMemo, useCallback, useRef, createContext, useContext } from 'react'
import { PLANTILLAS, VACIA } from '../lib/builder/plantillas'
import { AYUDA_MI_TRABAJO, construyeMisEstrategias, CHIP_AZAR } from '../lib/builder/misListas'
import { ctxConSesion, getSupaUrl, getSupaH, hayConfigSupabase } from '../lib/supabase'
import { listarPlanes, listarPruebasUsuario } from '../lib/builder/planesGuardados'
import { fotoDelPlan } from '../lib/builder/planesGuardados'
import { ajustesDe } from '../lib/builder/planPantalla'
import { esPlanCartera } from '../lib/planes/cartera'
import { resumenCarteraGuardada, carteraConLista } from '../lib/builder/carteraPantalla'   // §335
import { CLAVE_COMPARAR, MAX_COMPARAR, cifrasComparacion, elegidosIniciales, pieza as piezaPlan, pct, euros as eurosPlan, puntosFrente, textoDinero, textoPeriodo } from '../lib/builder/comparaPlanes'
import { B, C, S, varsBuilder } from '../lib/builder/estilo'
import BuilderAzar from './BuilderAzar'
import BuilderValidar, { CHIP_LISTAS } from './BuilderValidar'
import { leerCombinaciones } from '../lib/combinaciones'
import BuilderPlan from './BuilderPlan'
import BuilderEditor from './BuilderEditor'
import BuilderCodigo from './BuilderCodigo'
import { esDeCodigo, filaCopiaCodigo } from '../lib/builder/codigo'
import BuilderGuia from './BuilderGuia'
import TesisEnlace from './TesisEnlace'
import { listarEnlacesTesis, tesisDe } from '../lib/tesis'
import { coincide, conNombres } from '../lib/builder/buscar'
import Resaltado from './Resaltado'
import ConLimpiar from './LimpiarBusqueda'
import ProteccionPanel from './ProteccionPanel'
import Ayuda from './BuilderAyuda'
import { PastillaVelas } from './BarraGrafico'   // §397
import { velasPorDefecto } from '../lib/condicionesSimulacion'
import { IconoDuplicar } from './BuilderPestanas'
import { Papelera } from './VentanaPregunta'
import { VentanaBorrarEstrategia, VentanaBorrarPrueba } from './BorrarPrueba'
import { borrarPrueba, borrarPruebasDeEstrategia } from '../lib/pruebaAzar'

export const PASOS = ['Crear la estrategia', 'Probarla contra el azar', 'Convertirla en plan']
export const PASOS_CORTOS = ['Crear', 'Probar contra el azar', 'Convertirla en plan']   // §56: el nombre al lado de cada círculo de la cabecera B
// §139: los pasos de una estrategia en la cabecera (el plan ya no es su paso 3: se llega con «Usar en un plan»).
export const PASOS_ESTRATEGIA = ['Crear la estrategia', 'Validarla en tus listas'], PASOS_ESTRATEGIA_CORTOS = ['Crear', 'Validar']
// §140: los «?» de la portada de Planes (ejemplos con nombres inventados).
const AYUDA_PORTADA_PLANES = 'Un plan es en qué inviertes (la cartera) y con qué dinero (cuánto, cuándo, comisiones e impuestos). Ejemplo: «Plan · Cruce de medias / oro» aplica la estrategia «Cruce de medias 50/200» a AAPL, con 10.000 € de inicio y 300 € al mes: en 10 años aportas 10.000 + 300 × 119 = 45.700 €. «Abrir» lo enseña con sus cifras; «Comparar planes» pone varios uno al lado del otro.'
const AYUDA_PORTADA_CARTERA = 'En qué se invierte el dinero del plan: qué parte, con qué estrategia y dónde (una acción o una lista de valores). Ejemplo: «100 % · «Cruce de medias 50/200» en AAPL» quiere decir que todo el dinero del plan sigue esa estrategia en Apple.'
const AYUDA_PORTADA_MARCAR = 'Marca los planes que quieres ver juntos (hasta 4) y pulsa «Comparar los marcados»: salen uno al lado del otro, con su gráfico y su año a año. Ejemplo: marcas «Plan · Cruce de medias / oro» y «Plan · 80/20 con refuerzo» y comparas sus dos curvas.'
const AYUDA_PORTADA_CIFRAS = 'Lo que tendrías el último día del periodo si lo vendieras todo, ya pagadas las comisiones y los impuestos. Al lado, el CAGR del plan (cuánto crece cada euro al año, de media) y su peor caída desde un máximo. Ejemplo: 10.000 € que acaban en 25.937 € en 10 años son un CAGR del 10 %, porque 10.000 × 1,1^10 = 25.937.'
const AYUDA_PORTADA_QQQ = 'Los puntos de CAGR que el plan saca (+) o pierde (−) frente a comprar QQQ el primer día (y con cada aportación) y no vender hasta el final, con el mismo dinero, periodo, impuestos y comisiones. Ejemplo: plan 21,40 % y QQQ 17,60 %: 21,40 − 17,60 = +3,80 puntos.'
export const SUBTITULOS_PASOS = ['Cuándo compro, cuándo vendo y cuánto arriesgo', '¿Gana por algo más que suerte?', 'Dinero real, aportaciones e impuestos']
// La firma de lo leído de la base (id y fecha o resultado): si no cambia, no se recalcula «Mi trabajo».
export const firmaDatos = (planes, pruebasAzar, tesis, combis = null) => JSON.stringify([combis && Object.values(combis).map(f => [f.clave, f.cuando]), (planes || []).map(p => [p.id, p.updated_at]), pruebasAzar && pruebasAzar.map(p => [p.id, p.resultado?.id ?? null]), (tesis || []).map(t => [t.id, t.updated_at])])
const campoSel = { fontFamily: B.letra, fontSize: B.base, background: B.fondo, color: B.texto, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, padding: '7px 10px' }
const celda = { padding: '10px 12px', borderBottom: `1px solid ${B.borde}`, verticalAlign: 'top', textAlign: 'left' }
const cabecera = { ...celda, color: B.secundario, fontWeight: 600, fontSize: 12, position: 'sticky', top: 0, background: B.cabecera }
const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }
const copia = (x) => JSON.parse(JSON.stringify(x))
const fila = { ...celda, padding: '6px 12px', verticalAlign: 'middle', whiteSpace: 'nowrap', fontSize: 13 }
const botonPeque = { padding: '4px 12px', fontSize: 13 }
const iconoFila = { background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px 3px', display: 'inline-flex', alignItems: 'center', color: B.secundario }
export const menuFijo = { zIndex: 40, padding: 6, background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, boxShadow: '0 8px 24px var(--bd-sombra, rgba(0,0,0,0.45))', opacity: 1 }
export const opcionMenu = { ...S.enlace, display: 'block', width: '100%', padding: '5px 6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }

// §58: un desplegable (fondo opaco) que se cierra al pulsar fuera o con Esc. boton(abierto, alterna, ref) lo pinta quien lo usa.
export function useDesplegable() {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false) }
    const esc = (e) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', fuera); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc) }
  }, [abierto])
  return { abierto, setAbierto, caja }
}
// «Desde una plantilla»: su regla, en el tooltip de cada una.
function MenuPlantillas({ plantillas, onElige }) {
  const { abierto, setAbierto, caja } = useDesplegable()
  return (
    <span ref={caja} style={{ position: 'relative' }}>
      <button data-boton="desde-plantilla" aria-expanded={abierto} style={{ ...S.boton, ...botonPeque }} onClick={() => setAbierto(x => !x)}>Desde una plantilla ▾</button>
      {abierto && <div data-menu="plantillas" style={{ ...menuFijo, position: 'absolute', top: '100%', right: 0, marginTop: 4, width: 320, maxWidth: '86vw', maxHeight: 340, overflowY: 'auto' }}>
        {plantillas.map(p => <button key={p.id} data-plantilla={p.id} title={String(p.regla || '').replace(/\*\*/g, '')} style={opcionMenu} onClick={() => { setAbierto(false); onElige(p) }}>{p.titulo}</button>)}
      </div>}
    </span>
  )
}
// §429: la columna «En tus listas»: el mejor resultado de la estrategia en «Mejores combinaciones»; pulsarlo abre «Validar».
function CeldaListas({ f, onVer }) {
  if (f.origen === 'código') return <span style={{ color: B.apagado }}>No se prueba aquí</span>
  if (!f.listas) return <span data-listas="sin" style={{ color: B.apagado }}>{f.listas === null ? 'Sin calcular' : '—'}</span>
  return <button data-listas={f.listas.clave} title="Ver cómo le va en cada lista" onClick={onVer} style={{ ...S.chip(CHIP_LISTAS[f.listas.clave]), border: 'none', cursor: 'pointer', fontFamily: B.letra }}>{f.listas.texto}</button>
}
// La prueba de antes, con un solo valor (solo si la hay): el resultado corto, cuándo y en qué valor (solo en el tooltip si no cabe) y «Ver».
function CeldaAzar({ f, onVer, onBorrar }) {
  if (!f.azar) return <span style={{ color: B.apagado }}>{f.origen === 'código' ? 'No se prueba aquí' : '—'}</span>
  const [tipo, txt] = CHIP_AZAR[f.azar.clave]
  return <span data-azar={f.azar.clave} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={S.chip(tipo)}>{txt}</span>{f.azar.detalle && <span style={S.apagado}>{f.azar.detalle}</span>}{f.azar.hay && <button data-ver-prueba style={{ ...S.enlace, fontSize: 12 }} onClick={onVer}>Ver</button>}{f.azar.fila && <button data-borrar-prueba={f.azar.fila.id} aria-label="Borrar esta prueba" title="Borrar esta prueba" style={iconoFila} onClick={onBorrar}><Papelera tamano={14}/></button>}</span>
}
// La columna «Planes»: cuántos, los nombres en el tooltip y «Abrir» (si hay varios, un desplegable). En una tabla con barra de desplazamiento: el desplegable va fijo a la ventana, para que no se corte.
function CeldaPlanes({ planes, onAbrir }) {
  const { abierto, setAbierto, caja } = useDesplegable()
  const [donde, setDonde] = useState(null)
  if (!planes.length) return <span data-planes-n="0" style={{ color: B.apagado }}>0</span>
  const nombres = planes.map(p => p.nombre).join(' · ')
  return (
    <span ref={caja} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span data-planes-n={planes.length} title={nombres} style={{ cursor: 'default', textDecoration: 'underline dotted' }}>{planes.length}</span>
      {planes.length === 1 ? <button data-abrir-plan-fila={planes[0].id} title={`Abrir el plan «${planes[0].nombre}»`} style={{ ...S.enlace, fontSize: 13 }} onClick={() => onAbrir(planes[0].id)}>Abrir</button>
        : <button data-abrir-planes aria-expanded={abierto} style={{ ...S.enlace, fontSize: 13 }} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setDonde({ top: r.bottom + 4, left: r.left }); setAbierto(x => !x) }}>Abrir ▾</button>}
      {abierto && <div data-menu="planes" style={{ ...menuFijo, position: 'fixed', ...(donde || {}), width: 260, maxWidth: '86vw' }}>
        {planes.map(p => <button key={p.id} data-abrir-plan-fila={p.id} title={p.nombre} style={opcionMenu} onClick={() => { setAbierto(false); onAbrir(p.id) }}>{p.nombre}</button>)}
      </div>}
    </span>
  )
}

// La barra de los tres pasos; `actual` resaltado. §45: con onPaso(n), los pasos que no son el actual se pulsan (§48: también el 3);
// desactivados (string: el motivo, en el título) no se pulsan.
export function BarraPasos({ actual = 1, onPaso = null, desactivados = {} }) {
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }} aria-label="Pasos del Builder">
      {PASOS.map((p, k) => {
        const n = k + 1, on = n === actual, pulsable = !!onPaso && !on && !desactivados[n], Caja = pulsable ? 'button' : 'div'
        return (
          <Caja key={p} data-paso={n} aria-current={on ? 'step' : undefined} onClick={pulsable ? () => onPaso(n) : undefined} title={pulsable ? `Ir al paso ${n}` : desactivados[n] || undefined}
            style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: B.radioTarjeta, fontFamily: B.letra, fontSize: B.base, textAlign: 'left', cursor: pulsable ? 'pointer' : 'default',
            border: `1px solid ${on ? B.pasoBorde : pulsable ? B.siguienteBorde : B.borde}`, background: on ? B.pasoFondo : B.tarjeta }}>
            <span style={{ width: 28, height: 28, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 700,
              background: on ? B.verde : 'transparent', color: on ? B.sobreVerde : B.secundario, border: on ? 'none' : `1px solid ${B.borde}` }}>{n}</span>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 700, color: on ? B.titulo : B.secundario }}>{p}</span>
              <span style={{ fontSize: 12, color: on ? B.secundario : B.apagado }}>{SUBTITULOS_PASOS[k]}</span>
            </span>
          </Caja>
        )
      })}
    </div>
  )
}

// §54 y §139: la CABECERA de las pantallas de una estrategia (crear y validar) y de un plan. A la izquierda, la ruta: «Estrategias › <estrategia>» o, con zona="plan",
// «Planes › <plan>» (la primera palabra vuelve a la lista: onVolver('miTrabajo')). A la derecha, solo en una estrategia, sus DOS pasos («1 Crear · 2 Validar») como círculos
// pequeños: ✓ en los hechos (hechos: { n: true/false }; por defecto, los anteriores al actual), el actual en verde; desactivados (string: el motivo, en el tooltip) no se pulsan;
// y el botón «Usar en un plan» (onUsar; usarMotivo: por qué no se puede, en el tooltip). Un plan no lleva pasos: no es el paso de ninguna estrategia.
// bloqueada: mientras corre algo, nada se pulsa. §56: cada círculo con su nombre al lado; en una ventana estrecha (< 900 px) el texto se oculta y queda en el tooltip.
// enlace: lo que va a la derecha de la ruta («💡 …», components/TesisEnlace.js). extra: lo que va delante de los pasos (la guía, en «Validar»).
// §285: los planes guardados para el menú de «Usar en un plan ▾» ([{ id, nombre }]); los da BuilderPanel.
export const PlanesUsarCtx = createContext([])
// §285: «Usar en un plan ▾»: «Plan nuevo con esta estrategia» o «Añadir como parte a «X»» (uno por plan guardado). onUsar(destino):
// { nuevo: true } o { planId }. Sin planes guardados, el botón hace directamente lo de «Plan nuevo».
function BotonUsar({ usable, usarMotivo, onUsar }) {
  const planes = useContext(PlanesUsarCtx) || [], [abierto, setAbierto] = useState(false)
  const item = { display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', borderRadius: 4, padding: '7px 10px', cursor: 'pointer', fontFamily: B.letra, fontSize: 13, color: B.texto }
  const sobre = { onMouseEnter: e => { e.currentTarget.style.background = B.fondo }, onMouseLeave: e => { e.currentTarget.style.background = 'transparent' } }
  return (
    <span style={{ position: 'relative', display: 'inline-flex', marginLeft: 10 }}>
      <button data-boton="usar-en-plan" aria-expanded={abierto} style={{ ...(usable ? S.boton : S.botonDesactivado), padding: '4px 12px', fontSize: 13 }} disabled={!usable}
        onClick={usable ? () => { if (!planes.length) onUsar({ nuevo: true }); else setAbierto(x => !x) } : undefined}
        title={usarMotivo || 'Prepara un plan nuevo con esta estrategia o la añade como parte a uno de tus planes (no se guarda hasta que tú lo digas)'}>Usar en un plan{planes.length ? ' ▾' : ''}</button>
      {abierto && <>
        <div aria-hidden="true" onClick={() => setAbierto(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }}/>
        <div data-menu="usar-en-plan" role="menu" style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, zIndex: 41, minWidth: 280, maxWidth: 380, maxHeight: 360, overflowY: 'auto', background: B.tarjeta, border: `1px solid ${B.borde}`, borderRadius: B.radioBoton, boxShadow: '0 6px 18px rgba(0,0,0,.35)', padding: 4 }}>
          <button type="button" role="menuitem" data-usar="nuevo" style={{ ...item, fontWeight: 700, color: B.titulo }} {...sobre} onClick={() => { setAbierto(false); onUsar({ nuevo: true }) }}>Plan nuevo con esta estrategia</button>
          <div style={{ ...S.apagado, fontSize: 12, padding: '6px 10px 2px', borderTop: `1px solid ${B.borde}`, marginTop: 4 }}>Añadirla como parte a uno de tus planes</div>
          {planes.map(p => <button key={p.id} type="button" role="menuitem" data-usar={p.id} title={`Abre «${p.nombre}» con una parte nueva para esta estrategia (si ya la usa, solo lo abre). No se guarda hasta que tú lo digas.`} style={{ ...item, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} {...sobre} onClick={() => { setAbierto(false); onUsar({ planId: p.id }) }}>{p.nombre}</button>)}
        </div>
      </>}
    </span>
  )
}
export function CabeceraPasos({ actual = 1, onPaso = null, desactivados = {}, hechos = {}, estrategia = null, onVolver = null, bloqueada = false, enlace = null, zona = 'estrategia', plan = null, onUsar = null, usarMotivo = null, extra = null }) {
  const miga = { ...S.enlace, color: B.secundario, fontSize: 13 }, sep = <span aria-hidden="true" style={{ color: B.apagado }}>›</span>
  const enPlan = zona === 'plan', nombre = enPlan ? plan : estrategia, usable = !!onUsar && !usarMotivo && !bloqueada
  return (
    <div data-cabecera-b data-zona={enPlan ? 'plan' : 'estrategia'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
      <nav aria-label="Dónde estás" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: '1 1 240px' }}>
        <button data-ruta="mi-trabajo" style={miga} disabled={bloqueada || !onVolver} title="Volver a la lista de estrategias y planes" onClick={() => onVolver?.('miTrabajo')}>{enPlan ? 'Planes' : 'Estrategias'}</button>
        {nombre && <>{sep}<span data-ruta={enPlan ? 'plan' : 'estrategia'} title={nombre} style={{ color: B.titulo, fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{nombre}</span></>}
        {enlace && <span style={{ flex: 'none', marginLeft: 10 }}>{enlace}</span>}
      </nav>
      {!enPlan && <>
      <style>{`@media (max-width: 900px) { .bp-nombre-paso { display: none } }`}</style>
      <div aria-label="Pasos de la estrategia" style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {extra}
        {PASOS_ESTRATEGIA.map((p, k) => {
          const n = k + 1, on = n === actual, hecho = hechos[n] ?? n < actual, pulsable = !!onPaso && !on && !desactivados[n] && !bloqueada, Caja = pulsable ? 'button' : 'span'
          return (<span key={p} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {k > 0 && <span aria-hidden="true" style={{ width: 24, height: 1, background: B.borde }}/>}
            <Caja data-paso={n} data-hecho={hecho && !on ? '1' : undefined} aria-current={on ? 'step' : undefined} aria-label={`Paso ${n}: ${p}`} onClick={pulsable ? () => onPaso(n) : undefined} title={desactivados[n] || (pulsable ? `Ir al paso ${n}: ${p}` : `Paso ${n}: ${p}`)}
              style={{ padding: 0, background: 'transparent', border: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: B.letra, cursor: pulsable ? 'pointer' : 'default' }}>
              <span data-circulo style={{ width: 24, height: 24, flex: 'none', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700,
                background: on ? B.verde : 'transparent', color: on ? B.sobreVerde : hecho ? C.verde : desactivados[n] ? B.apagado : B.secundario, border: on ? 'none' : `1px solid ${hecho ? B.pasoBorde : pulsable ? B.siguienteBorde : B.borde}` }}>{hecho && !on ? '✓' : n}</span>
              <span className="bp-nombre-paso" data-nombre-paso style={{ fontSize: 13, whiteSpace: 'nowrap', fontWeight: on ? 700 : 400, color: on ? B.titulo : B.apagado }}>{PASOS_ESTRATEGIA_CORTOS[k]}</span>
            </Caja>
          </span>)
        })}
        {(onUsar || usarMotivo) && <BotonUsar usable={usable} usarMotivo={usarMotivo} onUsar={onUsar}/>}
      </div></>}
    </div>
  )
}

// La fila que se manda al editor para una copia nueva de una estrategia guardada: sin id, «<nombre> (copia)». Una de código
// (V9.1048) se copia entera, con su código: se abre en el apartado «Código de la estrategia».
export const filaCopia = (s) => esDeCodigo(s) ? filaCopiaCodigo(s) : ({ id: null, name: `${s.name} (copia)`, description: s.description || '', definition: copia(s.definition), params: params(s.params), copiaDe: s.name })

// estrategias: las de la página (strategies). datosIniciales (opcional, para las pruebas): { planes, pruebasAzar, tesis } en lugar de leerlos;
// listasIniciales (opcional, para las pruebas de montaje): { estrategias } ya calculadas.
// visible: si la pestaña se ve. Cada vez que pasa a verse (al entrar o al volver del editor) se vuelve a leer la base, sin
// enseñar «Cargando» y sin recalcular si no ha cambiado nada (firmaDatos). Las estrategias llegan de la página.
// apiFetch y version: para el paso 1 (guardar) y el paso 2. onGuardada: la página recarga sus estrategias. vistaInicial (opcional,
// para las pruebas): la guía ({ guia: true }), el editor ({ editor: fila }) o la
// prueba contra el azar de §45 ({ azar: { estrategiaId } }, components/BuilderAzar.js: se abre desde la barra de pasos) o el paso 3
// de §48 ({ plan: { estrategiaId } }, components/BuilderPlan.js: desde la barra de pasos y desde el resultado del paso 2).
// Las estrategias se abren aquí, en el paso 1: las de tarjetas en el editor por tarjetas y las de código (V9.1048) en el apartado
// «Código de la estrategia». onAbrirEstrategia(s, 'editor') las abre en el Editor clásico (la pestaña «Editor»). onBacktestValor:
// el enlace «Backtest de un valor» (la pestaña donde se ejecutan y se ven en el gráfico). abrir ({ fila, n }): la página pide
// abrir una estrategia (al pulsar su nombre en «Backtest de un valor»); cada n nuevo la abre. §55: { planId, n }, un plan en el paso 3. V9.1058: buscarInicial (para las pruebas de montaje): lo escrito en el buscador de «Mi trabajo».
// §176: las pantallas del Builder dentro de un contenedor que pone las variables de color de su tono (display: contents: no cambia
// la colocación). §184: el claro, ENCENDIDO (todas las pantallas del Builder listas); en claro, además, CSS_CLARO_BUILDER.
export const TEMA_BUILDER_LISTO = true
export const CSS_CLARO_BUILDER = "[data-tema-builder=\"claro\"] { color-scheme: light; --bg: var(--bd-fondo); --bg2: var(--bd-tarjeta); --bg3: var(--bd-cabecera); --border: var(--bd-borde); --border2: var(--bd-borde); --text: var(--bd-texto); --text2: var(--bd-secundario); --text3: var(--bd-apagado); --text-legible: var(--bd-secundario); --accent: var(--bd-enlace) }"
export default function BuilderPanel(props) {
  const t = TEMA_BUILDER_LISTO && props.tema === 'claro' ? 'claro' : 'oscuro'
  return <div data-tema-builder={t} style={{ display: 'contents', ...varsBuilder(t) }}>{t === 'claro' && <style>{CSS_CLARO_BUILDER}</style>}<PanelDelBuilder {...props}/></div>
}
function PanelDelBuilder({ ajustesCombi = null, onCombinaciones = null, estrategias = [], salida = null, onAbrirEstrategia, onAbrirTesis = null, onBacktestValor, onGuardada, datosIniciales = null, listasIniciales = null, visible, apiFetch, version, vistaInicial = null, abrir = null, comisiones = null, buscarInicial = '', datosLista = null, onIrAValor = null, tema = 'oscuro', zonaInicial = 'estrategias', ir = null, onZona = null }) {
  // §58: planes y pruebasAzar (null: no se han podido leer; entonces la fila dice «—»).
  const [datos, setDatos] = useState(() => datosIniciales || { planes: [], pruebasAzar: null, tesis: [], cargando: !datosIniciales, error: null })
  const [filasE, setFilasE] = useState(listasIniciales?.estrategias || null)
  const [buscar, setBuscar] = useState(buscarInicial)   // V9.1058: el buscador de «Mi trabajo» (por nombre y por la frase de la regla; V9.1063: resaltado)
  const [borrando, setBorrando] = useState(null)   // §58: la fila de la estrategia que pide «¿Eliminar?»
  const [borrandoP, setBorrandoP] = useState(null)   // §60: la prueba que pide «¿Borrar esta prueba?»
  const [borrandoYa, setBorrandoYa] = useState(false)
  const [falloBorrar, setFalloBorrar] = useState(null)
  const [borradas, setBorradas] = useState([])   // lo recién borrado, hasta que la página recargue sus estrategias
  const [azar, setAzar] = useState(vistaInicial?.azar ? { ...vistaInicial.azar, n: 0 } : null)   // §45: «Probarla contra el azar» (azar re-simulado), si está abierta
  const [plan, setPlan] = useState(vistaInicial?.plan ? { ...vistaInicial.plan, n: 0 } : null)   // §48: «Convertirla en plan» (paso 3), si está abierta
  const [editor, setEditor] = useState(vistaInicial?.editor ? { fila: vistaInicial.editor, n: 0 } : null)   // el paso 1 (editor por tarjetas), si está abierto
  const [guardadas, setGuardadas] = useState([])   // lo recién guardado, hasta que la página recargue sus estrategias
  const [guia, setGuia] = useState(!!vistaInicial?.guia)   // la «Guía de las pruebas» (vistaInicial { guia: true }, para las pruebas)
  // §140: las dos portadas. zona: 'estrategias' (la lista de estrategias) o 'planes' (la de planes guardados). ir ({ zona, n }): la página pide una portada (el menú); onZona: dónde se está, para el menú.
  const [zona, setZona] = useState(zonaInicial === 'planes' ? 'planes' : 'estrategias')
  const [buscarP, setBuscarP] = useState('')
  const firma = useRef(null)
  const recarga = useCallback(async () => {
    if (datosIniciales) return
    if (!hayConfigSupabase()) { setDatos({ planes: [], pruebasAzar: null, tesis: [], cargando: false, error: 'Sin conexión con la base de datos: solo se ven las estrategias.' }); return }
    try {
      const ctx = ctxConSesion(), [planes, pruebasAzar, tesis, combis] = await Promise.all([listarPlanes(ctx).catch(() => []), listarPruebasUsuario(ctx).catch(() => null), listarEnlacesTesis(ctx).catch(() => []), leerCombinaciones(ctx).catch(() => null)])
      const f = firmaDatos(planes, pruebasAzar, tesis, combis)
      if (f === firma.current) return   // nada nuevo: no se toca
      firma.current = f
      setDatos({ planes, pruebasAzar, tesis, combis, cargando: false, error: null })
    } catch (e) { setDatos(d => ({ ...d, cargando: false, error: e.message })) }
  }, [datosIniciales])
  useEffect(() => { if (visible !== false) recarga() }, [visible, recarga])
  // V9.1065: cada vez que se entra en el Builder, todas las búsquedas vacías (no se recuerda lo escrito; `entrada` lo dice al editor
  // y a «Señales en el gráfico») y el cursor en la casilla de búsqueda de «Mi trabajo» (Mis estrategias), listo para escribir.
  const casillaMiTrabajo = useRef(null), yaVisto = useRef(false)
  const [entrada, setEntrada] = useState(0)
  useEffect(() => {
    if (visible === false) return
    if (yaVisto.current) { setBuscar(''); setEntrada(n => n + 1) }
    yaVisto.current = true
    if (!editor && !guia) { const h = setTimeout(() => casillaMiTrabajo.current?.focus({ preventScroll: true }), 0); return () => clearTimeout(h) }
  }, [visible])
  useEffect(() => {
    if (listasIniciales) return
    let vivo = true
    construyeMisEstrategias({ estrategias, planes: datos.planes, pruebasAzar: datos.pruebasAzar, combis: datos.combis }).then(f => { if (vivo) setFilasE(f) }).catch(() => { if (vivo) setFilasE([]) })
    return () => { vivo = false }
  }, [estrategias, datos.planes, datos.pruebasAzar, datos.combis, listasIniciales])
  const estrategiasEf = useMemo(() => [...estrategias.map(s => guardadas.find(g => String(g.id) === String(s.id)) || s), ...guardadas.filter(g => !estrategias.some(s => String(s.id) === String(g.id)))], [estrategias, guardadas])
  // Las plantillas disponibles (la desactivada no sale).
  const disponibles = PLANTILLAS.filter(p => !p.desactivada && p.definicion)
  // V9.1058: lo escrito en el buscador filtra por nombre y por la frase de la regla.
  const buscadasE = filasE && filasE.filter(f => !borradas.includes(String(f.estrategia.id)) && coincide(buscar, f.nombre, f.subtitulo))
  const visiblesE = buscadasE || [], hayDeCodigo = (filasE || []).some(f => f.origen === 'código')   // V9.1130: una sola lista: primero las de tarjetas, debajo las de código
  const cuenta = (b, t) => !t ? null : b.length === t.length ? t.length : `${b.length} de ${t.length}`
  const accion = (f) => {
    const a = f.toca?.accion
    if (!a) return
    if (a.tipo === 'editor') abreEditor(f.estrategia)
    else if (a.tipo === 'plan') abrePlan(a.estrategiaId)
    else if (a.tipo === 'azar') abreAzar(a.estrategiaId)
  }
  const abreEditor = (fila) => setEditor({ fila, n: Date.now() })
  // «Señales en el gráfico» (V9.1050): los valores con precios guardados y sus velas diarias (la caché de la app, solo lectura).
  // V9.1058: con su nombre (de la lista de seguimiento o del universo), para buscarlos también por nombre; sin nombres, solo el ticker.
  const leeSimbolos = useCallback(async (soloCache) => {
    const lee = async (q) => { try { const r = await fetch(`${getSupaUrl()}/rest/v1/${q}`, { headers: getSupaH() }); return r.ok ? await r.json() : [] } catch (_) { return [] } }
    const [ss, wl, un] = await Promise.all([lee('precios_simbolos?select=simbolo&order=simbolo.asc'), lee('watchlist?select=symbol,name'), lee('universo_miembros?select=simbolo_yahoo,nombre')])
    // V9.1071: también los de la lista de seguimiento y del universo aunque no estén en la caché: /api/velas los descarga. §48: el
    // paso 3 (/api/plan) lee solo la caché, así que allí solo salen los de la caché (con su nombre, si lo hay).
    return conNombres([...new Set([...ss.map(x => x.simbolo), ...(soloCache ? [] : [...wl.map(w => w?.symbol), ...un.map(u => u?.simbolo_yahoo)])].filter(Boolean))].sort(), wl, un)
  }, [])
  const cargaSimbolos = useCallback(() => leeSimbolos(false), [leeSimbolos])
  const cargaSimbolosCache = useCallback(() => leeSimbolos(true), [leeSimbolos])
  // V9.1071: las velas, por el mismo camino que «Backtest de un valor» (pages/api/velas.js: la caché más lo último de Yahoo).
  // Devuelve { velas, semanaAbierta, origen }.
  const cargaVelas = useCallback(async (sym) => { const r = await apiFetch(`/api/velas?simbolo=${encodeURIComponent(sym)}`); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json() }, [apiFetch])
  useEffect(() => {
    if (abrir?.fila) { setAzar(null); setPlan(null); setGuia(false); setEditor({ fila: abrir.fila, n: abrir.n }) }
    else if (abrir?.planId != null) { setAzar(null); setEditor(null); setGuia(false); setPlan({ planId: abrir.planId, n: abrir.n }) }   // §55: desde una tesis
  }, [abrir?.n])
  useEffect(() => { if (ir?.n) { setEditor(null); setAzar(null); setPlan(null); setGuia(false); setZona(ir.zona === 'planes' ? 'planes' : 'estrategias'); recarga() } }, [ir?.n])
  const zonaEf = plan ? 'planes' : editor || azar ? 'estrategias' : zona
  useEffect(() => { onZona?.(zonaEf) }, [zonaEf])
  // §141: las cifras de cada plan en la portada de Planes: el plan tal como está guardado, por /api/plan (el mismo cálculo de su pantalla y de «Comparar planes»), uno detrás de otro y solo
  // con la portada a la vista; se recuerdan mientras el plan no cambie. Con una lista de valores no se calculan aquí (su petición es la de «La cartera por dentro»): al abrirlo o al comparar.
  // §190: si algún bloque del plan lleva una lista de valores (con varios bloques, cualquiera, no solo el primero).
  const conListaPlan = (pl) => esPlanCartera(pl) ? carteraConLista(pl) : (pl?.piezas || []).some(x => x.tipo === 'estrategia' && x.donde === 'lista')   // §335
  const [cifrasP, setCifrasP] = useState({})   // { [id]: { clave, estado: 'ok' | 'error', v?, qqq?, error? } }
  const cacheCifras = useRef(new Map())
  useEffect(() => {
    if (visible === false || zonaEf !== 'planes' || plan || !apiFetch) return
    const pend = (datos.planes || []).filter(p => !conListaPlan(p.plan) &&cifrasP[p.id]?.clave !== JSON.stringify(p.plan))
    if (!pend.length) return
    let vivo = true
    ;(async () => {
      for (const p of pend) {
        const clave = JSON.stringify(p.plan); let r = cacheCifras.current.get(clave)
        if (!r) {
          try {
            const res = await apiFetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: p.plan, curvas: true }) }), j = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`)
            const c = cifrasComparacion(j, p.plan); r = { estado: 'ok', v: c.valores, qqq: c.refs?.QQQ?.twr ?? null }; cacheCifras.current.set(clave, r)
          } catch (e) { r = { estado: 'error', error: e?.message || 'No se pudo calcular' } }
        }
        if (!vivo) return
        setCifrasP(x => ({ ...x, [p.id]: { clave, ...r } }))
      }
    })()
    return () => { vivo = false }
  }, [visible, zonaEf, datos.planes, !!plan])
  // §141: los planes marcados para comparar (hasta 4): los mismos que recuerda «Comparar planes» en este navegador.
  const [marcados, setMarcados] = useState(null)
  useEffect(() => { if (marcados || !datos.planes?.length) return; let g = null; try { g = JSON.parse(window.localStorage.getItem(CLAVE_COMPARAR)) } catch (_) {} setMarcados(elegidosIniciales(datos.planes, g?.elegidos, [])) }, [datos.planes])
  // §54: «Mi trabajo» de la cabecera B: a «Mi trabajo», ya en su sitio de la página.
  const [irMiTrabajo, setIrMiTrabajo] = useState(0)
  const seccionMiTrabajo = useRef(null)
  useEffect(() => { if (irMiTrabajo) seccionMiTrabajo.current?.scrollIntoView?.({ block: 'start' }) }, [irMiTrabajo])
  const alVolver = (cierra, z) => (donde) => { cierra(); setZona(z); recarga(); if (donde === 'miTrabajo') setIrMiTrabajo(Date.now()) }
  const abreAzar = (estrategiaId, antigua = false) => setAzar({ estrategiaId, antigua, n: Date.now() })   // §429: «Validar»; antigua, la prueba con un solo valor
  // §285: destino de «Usar en un plan ▾»: { nuevo: true } (plan nuevo con ella) o { planId } (añadirla como parte a ese plan).
  const abrePlan = (estrategiaId, destino = null) => setPlan({ estrategiaId, n: Date.now(), ...(destino?.planId != null ? { planId: destino.planId, anadirParte: true } : destino?.nuevo ? { nuevaCon: true } : {}) })
  const planesUsar = useMemo(() => (datos.planes || []).map(p => ({ id: p.id, nombre: p.nombre })), [datos.planes])
  // «💡 …» de una estrategia o un plan (docs/tesis.md): solo enlaces directos, leídos de las tesis del usuario.
  // guardia (opcional): quien lo pinta pregunta antes si tiene cambios sin guardar; guardia(seguir).
  const enlaceTesis = (tipo, id, guardia = null) => <TesisEnlace lista={tesisDe(datos.tesis, tipo, id)} onAbrir={t => guardia ? guardia(() => onAbrirTesis?.(t)) : onAbrirTesis?.(t)}/>
  // §60: la papelera de la prueba de cada fila.
  const borraPrueba = async () => {
    setBorrandoYa(true); setFalloBorrar(null)
    try { await borrarPrueba(ctxConSesion(), borrandoP.id); setBorrandoP(null); await recarga() } catch (e) { setFalloBorrar(e.message) }
    setBorrandoYa(false)
  }
  // §58 y §60: la papelera de cada fila. Primero la estrategia y, si sale bien, sus pruebas; los planes se quedan con su copia guardada. Si la base no la borra, lo dice y no se quita.
  const borraEstrategia = async () => {
    const id = borrando.estrategia.id
    setBorrandoYa(true); setFalloBorrar(null)
    try {
      // §291: antes, sus filas del ranking de la Watchlist (si no, la base las deja «sin estrategia» y la segunda que se borra choca: HTTP 409).
      const rk = await fetch(`${getSupaUrl()}/rest/v1/ranking_results?strategy_id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: getSupaH() })
      if (!rk.ok) throw new Error(`No se pudo borrar su ranking de la Watchlist (HTTP ${rk.status}).`)
      const r = await fetch(`${getSupaUrl()}/rest/v1/strategies?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...getSupaH(), Prefer: 'return=representation' } })
      const j = r.ok ? await r.json() : null
      if (!r.ok || !j?.length) throw new Error(r.ok ? 'No se pudo borrar: ya no existe.' : `No se pudo borrar (HTTP ${r.status}).`)
      setBorradas(b => [...b, String(id)]); setGuardadas(g => g.filter(x => String(x.id) !== String(id))); onGuardada?.(null)
      try { await borrarPruebasDeEstrategia(ctxConSesion(), id); setBorrando(null); await recarga() } catch (e) { setFalloBorrar(`La estrategia se ha borrado, pero sus pruebas no: ${e.message}`) }
    } catch (e) { setFalloBorrar(e.message) }
    setBorrandoYa(false)
  }
  // Guardada en el paso 1: la página recarga sus estrategias y se pasa al paso 2 con ella (la versión nueva, si se creó). §46: a la
  // pantalla del paso 2 (BuilderAzar).
  // V9.1054: «Guardar estos valores en la estrategia» (info.quedarse) sigue en el paso 1 con la estrategia guardada (la versión nueva,
  // si se creó); así las casillas vuelven a enseñar los valores guardados. V9.1073: «Guardar en la estrategia», en la barra de arriba,
  // sigue en la pestaña donde se estaba (info.pestana).
  const alGuardar = (fila, info = {}) => {
    if (!info.sinCambios) { setGuardadas(g => [...g.filter(x => String(x.id) !== String(fila.id)), fila]); onGuardada?.(fila) }
    if (info.quedarse) { setEditor({ fila, n: Date.now(), pestana: info.pestana || 'senales' }); return }
    setEditor(null); abreAzar(fila.id)
  }

  // V9.1066: cada pantalla del Builder, con su protección (si algo falla, un aviso dentro con «Volver a intentar»).
  if (guia) return <ProteccionPanel nombre="Guía de las pruebas"><BuilderGuia onVolver={() => setGuia(false)}/></ProteccionPanel>
  // Una de código, guardada: vuelve a «Mi trabajo» (el paso 2 no la admite).
  const alGuardarCodigo = (fila) => {
    setGuardadas(g => [...g.filter(x => String(x.id) !== String(fila.id)), fila]); onGuardada?.(fila)
    setEditor(null); recarga()
  }
  if (editor && esDeCodigo(editor.fila)) return <ProteccionPanel nombre="Estrategia de código"><BuilderCodigo key={editor.n} fila={editor.fila} estrategias={estrategiasEf} apiFetch={apiFetch}
    onVolver={() => { setEditor(null); recarga() }} onGuardada={alGuardarCodigo}/></ProteccionPanel>
  if (editor) return <PlanesUsarCtx.Provider value={planesUsar}><ProteccionPanel nombre="Editor por tarjetas"><BuilderEditor key={editor.n} fila={editor.fila} estrategias={estrategiasEf} apiFetch={apiFetch}
    salida={salida} onVolver={alVolver(() => setEditor(null), 'estrategias')} onGuardada={alGuardar} onEditorClasico={f => onAbrirEstrategia?.(f, 'editor')} onPaso2={f => { setEditor(null); abreAzar(f.id) }} onPaso3={(f, destino) => { setEditor(null); abrePlan(f.id, destino) }} cargaSimbolos={cargaSimbolos} cargaVelas={cargaVelas} comisiones={comisiones} pestanaInicial={editor.pestana || 'tarjetas'} entradaBuilder={entrada} enlaceTesis={enlaceTesis}/></ProteccionPanel></PlanesUsarCtx.Provider>
  if (azar && !azar.antigua) return <PlanesUsarCtx.Provider value={planesUsar}><ProteccionPanel nombre="Validar"><BuilderValidar key={azar.n} estrategias={estrategiasEf} estrategiaId={azar.estrategiaId} datosLista={datosLista} ajustesCombi={ajustesCombi} apiFetch={apiFetch}
    onVolver={alVolver(() => setAzar(null), 'estrategias')} onPaso1={f => { setAzar(null); if (f) abreEditor(f); else recarga() }} onPaso3={(id, destino) => { setAzar(null); abrePlan(id, destino) }} onAntigua={id => abreAzar(id, true)} onCombinaciones={onCombinaciones} enlaceTesis={enlaceTesis}/></ProteccionPanel></PlanesUsarCtx.Provider>
  if (azar) return <PlanesUsarCtx.Provider value={planesUsar}><ProteccionPanel nombre="Probarla contra el azar"><BuilderAzar key={azar.n} estrategias={estrategiasEf} estrategiaId={azar.estrategiaId} version={version}
    cargaSimbolos={cargaSimbolos} cargaVelas={cargaVelas} onVolver={alVolver(() => setAzar(null), 'estrategias')} onPaso1={f => { setAzar(null); if (f) abreEditor(f); else recarga() }} onPaso3={(id, destino) => { setAzar(null); abrePlan(id, destino) }} enlaceTesis={enlaceTesis}/></ProteccionPanel></PlanesUsarCtx.Provider>
  if (plan) return <ProteccionPanel nombre="Convertirla en plan"><BuilderPlan key={plan.n} estrategias={estrategiasEf} estrategiaId={plan.estrategiaId} planId={plan.planId ?? null} nuevo={!!plan.nuevo} nuevaCon={!!plan.nuevaCon} anadirParte={!!plan.anadirParte} comparar={!!plan.comparar} salida={salida} apiFetch={apiFetch} version={version}
    cargaSimbolos={cargaSimbolosCache} datosLista={datosLista} onIrAValor={onIrAValor} tema={tema} onVolver={alVolver(() => setPlan(null), 'planes')} onPaso1={f => { setPlan(null); if (f) abreEditor(f); else recarga() }} onPaso2={id => { setPlan(null); abreAzar(id) }} enlaceTesis={enlaceTesis}/></ProteccionPanel>
  // §140: la portada de PLANES: los planes guardados, con su cartera y su dinero. Las cifras se ven al abrirlo o en «Comparar planes» (se calculan allí).
  // §190: con varios bloques, «2 bloques · «Cruce de medias 50/200» (60 %) + «Sigue la tendencia» (40 %)».
  const carteraDe = (p) => { try { if (esPlanCartera(p.plan)) return resumenCarteraGuardada(p.plan)   // §335
    const bs = (p.plan?.piezas || []).filter(x => x.tipo === 'estrategia' || x.tipo === 'pesos'); if (bs.length === 1 && bs[0].tipo === 'pesos') { const x = bs[0]; return '100 % · «Buy&Hold · ' + (x.pesos || []).map(q => q.simbolo === 'LIQUIDEZ' ? 'liquidez' : q.simbolo).join('/') + ((x.normas || x.reglas)?.length ? ' · ' + ((x.normas || x.reglas).length === 1 ? '1 regla' : (x.normas || x.reglas).length + ' reglas') : '') + '»' }   // §279; §318: o sus reglas únicas
    if (bs.length > 1) return `${bs.length} partes · ${bs.map(x => `${x.tipo === 'pesos' ? `«Buy&Hold · ${(x.pesos || []).map(q => q.simbolo === 'LIQUIDEZ' ? 'liquidez' : q.simbolo).join('/')}${(x.normas || x.reglas)?.length ? ` · ${(x.normas || x.reglas).length === 1 ? '1 regla' : `${(x.normas || x.reglas).length} reglas`}` : ''}»` : `«${x.estrategia?.name || 'Estrategia'}»`} (${Math.round((Number(x.peso) || 0) * 1000) / 10} %)`.replace('.', ',')).join(' + ')}`
    const a = ajustesDe(p.plan), n = fotoDelPlan(p.plan)?.name || 'Estrategia'; return `100 % · «${n}» en ${a.donde === 'lista' ? (a.lista?.universo && a.lista.universo !== 'manual' ? 'el Nasdaq-100' : `una lista de ${(a.lista?.simbolos || []).length} valores`) : a.activo}` } catch (_) { return '—' } }
  const planesVis = (datos.planes || []).filter(p => coincide(buscarP, p.nombre, carteraDe(p))), nPlanes = (datos.planes || []).length
  const marcadosVivos = (marcados || []).filter(id => (datos.planes || []).some(p => Number(p.id) === Number(id)))
  const marca = (id) => setMarcados(m => { const xs = (m || []).map(Number), n = Number(id); return xs.includes(n) ? xs.filter(x => x !== n) : xs.length < MAX_COMPARAR ? [...xs, n] : xs })
  const comparaMarcados = () => { try { const g = JSON.parse(window.localStorage.getItem(CLAVE_COMPARAR)) || {}; window.localStorage.setItem(CLAVE_COMPARAR, JSON.stringify({ ...g, elegidos: marcadosVivos })) } catch (_) {} setPlan({ comparar: true, n: Date.now() }) }
  const VERDE_P = C.verde, ROJO_P = C.rojo, cifraTd = { ...fila, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
  const celdaCifra = (p, cual) => {
    if (conListaPlan(p.plan)) return <span data-cifra-plan="lista" title="Con una lista de valores, las cifras se calculan al abrir el plan o en «Comparar planes»" style={{ color: B.apagado, textDecoration: 'underline dotted' }}>al abrirlo</span>
    const c = cifrasP[p.id]?.clave === JSON.stringify(p.plan) ? cifrasP[p.id] : null
    if (!c) return <span data-cifra-plan="calculando" title="Calculando…" style={{ color: B.apagado }}>…</span>
    if (c.estado !== 'ok') return <span data-cifra-plan="error" title={`No se ha podido calcular: ${c.error}`} style={{ color: B.apagado }}>—</span>
    if (cual === 'final') return <span data-cifra-plan="final" style={{ color: B.titulo, fontWeight: 600 }}>{eurosPlan(c.v.final, 0)}</span>
    if (cual === 'twr') return <span data-cifra-plan="twr" style={{ color: c.v.twr > 0 ? VERDE_P : c.v.twr < 0 ? ROJO_P : B.texto }}>{pct(c.v.twr)}</span>
    if (cual === 'caida') return <span data-cifra-plan="caida" style={{ color: ROJO_P }}>{pct(c.v.caida)}</span>
    const pts = puntosFrente(c.v.twr, c.qqq)
    return <span data-cifra-plan="qqq" style={{ color: pts === '—' ? B.apagado : pts.startsWith('+') ? VERDE_P : ROJO_P }}>{pts === '—' ? pts : `${pts} pts`}</span>
  }
  const portadaPlanes = (<>
    <div data-cabecera-planes style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '0 0 10px' }}>
      <span data-titulo-portada="planes" style={{ fontSize: 22, fontWeight: 700, color: B.titulo, display: 'inline-flex', alignItems: 'center', gap: 4 }}>Planes<Ayuda texto={AYUDA_PORTADA_PLANES} etiqueta="Planes"/></span>
      <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button data-boton="comparar-portada" style={{ ...(marcadosVivos.length >= 2 ? S.boton : S.botonDesactivado), ...botonPeque }} disabled={marcadosVivos.length < 2} title={marcadosVivos.length >= 2 ? 'Ver los planes marcados uno al lado del otro, con su gráfico' : nPlanes >= 2 ? 'Marca al menos dos planes en su casilla' : 'Hacen falta al menos dos planes guardados'} onClick={comparaMarcados}>Comparar los marcados ({marcadosVivos.length})</button>
        <button data-boton="nuevo-plan" style={{ ...S.botonVerde, ...botonPeque }} title="Prepara un plan nuevo; no se guarda hasta que tú lo digas" onClick={() => setPlan({ nuevo: true, n: Date.now() })}>+ Nuevo plan</button>
      </span>
    </div>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
      <span data-titulo-lista style={{ ...S.secundario, fontWeight: 700, color: B.titulo, marginBottom: 6 }}>Mis planes{datos.cargando ? '' : ` (${planesVis.length === nPlanes ? nPlanes : `${planesVis.length} de ${nPlanes}`})`}</span>
    </div>
    <div style={{ ...S.tarjeta, borderTopLeftRadius: 0 }}>
      {datos.error && <div style={{ color: C.amarillo, padding: '10px 16px' }}>{datos.error}</div>}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '12px 12px 4px', flexWrap: 'wrap' }}>
        <ConLimpiar valor={buscarP} onLimpia={() => setBuscarP('')} bloque estilo={{ flex: '0 1 360px', minWidth: 160 }}><input type="text" role="searchbox" aria-label="Buscar en Planes" placeholder="Buscar por nombre, estrategia o valor…" value={buscarP} onChange={e => setBuscarP(e.target.value)} data-buscar="planes" style={{ ...campoSel, fontSize: 13, fontWeight: 400, padding: '5px 8px', minWidth: 0 }}/></ConLimpiar>
      </div>
      <div style={{ overflowX: 'auto', maxHeight: 560, overflowY: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }} data-tabla="planes">
          <thead><tr>{[['', AYUDA_PORTADA_MARCAR], ['Plan'], ['Cartera', AYUDA_PORTADA_CARTERA], ['Tu dinero'], ['Periodo'], ['Tienes al final', AYUDA_PORTADA_CIFRAS, 1], ['CAGR del plan', null, 1], ['Peor caída', null, 1], ['Frente a B&H QQQ', AYUDA_PORTADA_QQQ, 1], ['']].map(([h, a, num], i) => <th key={i} style={{ ...cabecera, verticalAlign: 'middle', padding: '7px 12px', whiteSpace: 'nowrap', textAlign: num ? 'right' : 'left' }}>{a ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{h}<Ayuda texto={a} etiqueta={h || 'Comparar'}/></span> : h}</th>)}</tr></thead>
          <tbody>
            {planesVis.map(p => (
              <tr key={p.id} data-fila-plan={p.id}>
                <td style={{ ...fila, width: 34 }}><input type="checkbox" data-marcar-plan={p.id} aria-label={`Marcar «${p.nombre}» para comparar`} title={marcadosVivos.includes(Number(p.id)) ? 'Marcado para comparar' : marcadosVivos.length >= MAX_COMPARAR ? `Se comparan ${MAX_COMPARAR} como mucho: desmarca otro antes` : 'Marcar para comparar'} checked={marcadosVivos.includes(Number(p.id))} disabled={!marcadosVivos.includes(Number(p.id)) && marcadosVivos.length >= MAX_COMPARAR} onChange={() => marca(p.id)} style={{ width: 'auto', cursor: 'pointer' }}/></td>
                <td style={{ ...fila, maxWidth: 340 }}><button data-nombre-plan style={{ ...S.enlace, color: B.titulo, fontWeight: 600, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }} title={`Abrir «${p.nombre}» con sus cifras`} onClick={() => setPlan({ planId: p.id, n: Date.now() })}><Resaltado texto={p.nombre} consulta={buscarP}/></button></td>
                <td data-celda-cartera style={{ ...fila, color: B.secundario, maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis' }} title={carteraDe(p)}>{carteraDe(p)}</td>
                <td data-celda-dinero style={{ ...fila, color: B.secundario }}>{textoDinero(p.plan)}</td>
                <td style={{ ...fila, color: B.secundario }}>{textoPeriodo(p.plan)}</td>
                <td style={cifraTd}>{celdaCifra(p, 'final')}</td>
                <td style={cifraTd}>{celdaCifra(p, 'twr')}</td>
                <td style={cifraTd}>{celdaCifra(p, 'caida')}</td>
                <td style={cifraTd}>{celdaCifra(p, 'qqq')}</td>
                <td style={{ ...fila, width: 70 }}><button data-abrir-plan={p.id} style={{ ...S.enlace, fontSize: 13, fontWeight: 700 }} onClick={() => setPlan({ planId: p.id, n: Date.now() })}>Abrir</button></td>
              </tr>
            ))}
            {!datos.cargando && !planesVis.length && <tr><td colSpan={10} style={{ ...celda, color: B.secundario }}>{!nPlanes ? 'Todavía no hay planes. Crea uno con «+ Nuevo plan» o, desde una estrategia, con «Usar en un plan».' : `Nada con «${buscarP.trim()}».`}</td></tr>}
            {datos.cargando && <tr><td colSpan={10} style={{ ...celda, color: B.secundario }}>Cargando…</td></tr>}
          </tbody>
        </table>
      </div>
      <div data-nota-cifras style={{ ...S.apagado, padding: '10px 12px' }}>Las cifras son las de cada plan tal como está guardado, vendiendo todo el último día. Con una lista de valores se calculan al abrirlo o en «Comparar planes».</div>
    </div>
  </>)
  return (
    <div style={S.pagina}>
      {zona === 'planes' ? portadaPlanes : <>
      <div ref={seccionMiTrabajo} data-cabecera-mi-trabajo style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '0 0 10px' }}>
        <span data-titulo-portada="estrategias" style={{ fontSize: 22, fontWeight: 700, color: B.titulo, display: 'inline-flex', alignItems: 'center', gap: 4 }}>Estrategias<Ayuda texto={AYUDA_MI_TRABAJO.queEs} etiqueta="Estrategias"/></span>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ ...S.secundario, fontSize: 13 }}>Nueva estrategia:</span>
          <button data-boton="en-blanco" style={{ ...S.botonVerde, ...botonPeque }} onClick={() => abreEditor({ id: null, name: '', definition: VACIA(), params: {} })}>En blanco</button>
          <MenuPlantillas plantillas={disponibles} onElige={p => abreEditor({ id: null, name: p.definicion().nombre, definition: p.definicion(), params: { ...p.valores } })}/>
          <button style={{ ...S.enlace, color: B.apagado, fontSize: 13, marginLeft: 8 }} onClick={() => onBacktestValor?.()} title="Donde las estrategias se ejecutan sobre un valor y se ven en el gráfico">Backtest de un valor</button>
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
        <span data-titulo-lista style={{ ...S.secundario, fontWeight: 700, color: B.titulo, marginBottom: 6 }}>Mis estrategias{cuenta(buscadasE, filasE) != null ? ` (${cuenta(buscadasE, filasE)})` : ''}</span>
      </div>
      <div style={{ ...S.tarjeta, borderTopLeftRadius: 0 }}>
        {datos.error && <div style={{ color: C.amarillo, padding: '10px 16px' }}>{datos.error}</div>}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '12px 12px 4px', flexWrap: 'wrap' }}>
            <ConLimpiar valor={buscar} onLimpia={() => setBuscar('')} bloque estilo={{ flex: '0 1 360px', minWidth: 160 }}><input ref={casillaMiTrabajo} type="text" role="searchbox" aria-label="Buscar en Mi trabajo" placeholder="Buscar por nombre o por la regla…" value={buscar} onChange={e => setBuscar(e.target.value)} data-buscar="mi-trabajo" style={{ ...campoSel, fontSize: 13, fontWeight: 400, padding: '5px 8px', minWidth: 0 }}/></ConLimpiar>
            <Ayuda texto={AYUDA_MI_TRABAJO.fila} etiqueta="Cada fila"/>
          </div>
          <div style={{ overflowX: 'auto', maxHeight: 560, overflowY: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }} data-tabla="estrategias">
              <thead><tr>{[['Estrategia'], ['Versión'], ['Velas', AYUDA_MI_TRABAJO.velas], ['En tus listas', AYUDA_MI_TRABAJO.listas], ['Planes', AYUDA_MI_TRABAJO.planes], ['Tesis', AYUDA_MI_TRABAJO.tesis], ['Qué toca ahora'], ['']].map(([h, a]) => <th key={h} style={{ ...cabecera, verticalAlign: 'middle', padding: '7px 12px', whiteSpace: 'nowrap' }}>{a ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>{h}<Ayuda texto={a} etiqueta={h}/></span> : h}</th>)}</tr></thead>
              <tbody>
                {visiblesE.map(f => (
                  <tr key={f.clave} data-fila-estrategia={f.estrategia.id}>
                    <td style={{ ...fila, maxWidth: 340 }}>
                      <button data-nombre style={{ ...S.enlace, color: B.titulo, fontWeight: 600, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }} onClick={() => abreEditor(f.estrategia)}
                        title={f.subtitulo || (f.origen === 'editor' ? 'Abrir en el editor por tarjetas' : 'Abrir: sus parámetros y su código')}>{f.origen === 'código' && <span data-icono-codigo title="Estrategia de código: no entra en los pasos 2 y 3" aria-label="De código" style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 400, color: B.apagado, marginRight: 6 }}>{'</>'}</span>}<Resaltado texto={f.nombre} consulta={buscar}/>{f.desactivada && <span style={{ ...S.apagado, fontWeight: 400 }}> · desactivada</span>}</button>
                    </td>
                    <td style={{ ...fila, color: B.secundario }}>{f.version}</td>
                    <td data-celda-velas style={fila}><PastillaVelas porDefecto={velasPorDefecto(f.estrategia)}/></td>
                    <td style={fila}><CeldaListas f={f} onVer={() => abreAzar(f.estrategia.id)}/>{f.azar?.hay && ' '}{f.azar?.hay && <CeldaAzar f={f} onVer={() => abreAzar(f.estrategia.id, true)} onBorrar={() => { setFalloBorrar(null); setBorrandoP(f.azar.fila) }}/>}</td>
                    <td style={fila}><CeldaPlanes planes={f.planes || []} onAbrir={id => setPlan({ planId: id, n: Date.now() })}/></td>
                    <td data-celda-tesis style={{ ...fila, maxWidth: 200 }}><TesisEnlace lista={tesisDe(datos.tesis, 'estrategia', f.estrategia.id)} onAbrir={onAbrirTesis} corto/></td>
                    <td style={fila}>{f.toca?.accion ? <button data-toca style={{ ...S.enlace, fontSize: 13, fontWeight: 700 }} title={f.toca.nota} onClick={() => accion(f)}>{f.toca.texto}</button> : <span title={f.toca?.nota} style={{ color: B.apagado }}>{f.toca?.texto || '—'}</span>}</td>
                    <td style={{ ...fila, width: 56 }}>
                      <button data-duplicar-estrategia={f.estrategia.id} aria-label={`Duplicar ${f.nombre}`} title="Duplicar: se abre una copia nueva, la original no cambia" style={iconoFila} onClick={() => abreEditor(filaCopia(f.estrategia))}><IconoDuplicar/></button>
                      <button data-borrar-estrategia={f.estrategia.id} aria-label={`Borrar ${f.nombre}`} title="Borrar esta estrategia" style={iconoFila} onClick={() => { setFalloBorrar(null); setBorrando(f) }}><Papelera tamano={15}/></button>
                    </td>
                  </tr>
                ))}
                {filasE && !visiblesE.length && <tr><td colSpan={8} style={{ ...celda, color: B.secundario }}>{!filasE.length ? 'Todavía no hay estrategias. Empieza en blanco o desde una plantilla.' : `Nada con «${buscar.trim()}».`}</td></tr>}
                {!filasE && <tr><td colSpan={8} style={{ ...celda, color: B.secundario }}>Cargando…</td></tr>}
              </tbody>
            </table>
          </div>
          {hayDeCodigo && <div data-nota-codigo style={{ ...S.apagado, padding: '10px 12px' }}>Las estrategias de código no se pueden validar aquí. Para hacerlo, rehazla en tarjetas.</div>}
      </div>
      </>}
      {borrando && <VentanaBorrarEstrategia nombre={borrando.estrategia.name} pruebas={datos.pruebasAzar && datos.pruebasAzar.filter(p => String(p.estrategia_id) === String(borrando.estrategia.id))} planes={borrando.planes || []} deTarjetas={borrando.origen !== 'código'} ocupado={borrandoYa} fallo={falloBorrar}
        onCancelar={() => setBorrando(null)} onBorrar={borraEstrategia} onAbrirPlan={id => { setBorrando(null); setPlan({ planId: id, n: Date.now() }) }}/>}
      {borrandoP && <VentanaBorrarPrueba prueba={borrandoP} ocupado={borrandoYa} fallo={falloBorrar} onCancelar={() => setBorrandoP(null)} onBorrar={borraPrueba}/>}
    </div>
  )
}
