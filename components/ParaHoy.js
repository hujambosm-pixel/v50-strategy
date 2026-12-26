// components/ParaHoy.js — «Para hoy» (arriba de la lista de la Watchlist) y la FICHA del valor (panel derecho). docs/builder.md §427; boceto
// bocetos/oportunidades-hoy.html. El cálculo, en lib/paraHoy.js (/api/para-hoy).
//   useParaHoy    lee las combinaciones encendidas en «Mejores combinaciones», qué valores mira cada una HOY y qué haría la estrategia con ellos.
//   PanelParaHoy  la lista corta: primero las órdenes sin tocar, después las que ya han entrado.
//   FichaValor    por qué está ahí, dónde entra, dónde sale, cuánto se arriesga y la empresa.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { hayConfigSupabase, ctxConSesion, fetchConSesion } from '../lib/supabase'
import { leerCombinaciones } from '../lib/combinaciones'
import { listarVistas } from '../lib/screener/vistasBase'
import { conTecnico, empresasDeFilas, leerFilasEmpresas, leerReferencias } from '../lib/screener/datos'
import { cifrasTecnicas, MERCADO } from '../lib/screener/tecnico'
import { accionesPara, juntaParaHoy, valoresDeLista } from '../lib/paraHoy'
import { esDeTarjetas, intervaloDe, resultadoDe, RESULTADOS, claveDe } from '../lib/buscador'
import { esCompraYMantiene } from '../lib/operacionesPorFiltro'
import Ayuda from './BuilderAyuda'

const LETRA = "system-ui,-apple-system,'Segoe UI',sans-serif"
const T = 'var(--text)', G = '#a8bfd4', BORDE = 'var(--border)', VE = '#2fd08d', RO = '#ff6078', AM = '#ffcf5c', AZ = '#00d4ff'
export const COLOR_ENTRADA = '#29c5e6', COLOR_SALIDA = '#ff9f43'
const boton = { fontFamily: LETRA, fontSize: 13, padding: '6px 11px', borderRadius: 6, border: `1px solid ${BORDE}`, background: 'var(--bg3)', color: T, cursor: 'pointer' }
const nu = (x, d = 1) => x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−')
const sg = (x, d = 1) => (x > 0 ? '+' : '') + nu(x, d)
const precio = (x) => nu(x, x != null && Math.abs(x) < 1 ? 4 : 2)
const corta = (f) => f ? f.split('-').reverse().slice(0, 2).join('/') : '—'
const color = (x) => x == null ? G : x >= 0 ? VE : RO
export const ventaja = (c) => c.azar?.mediana?.[2] != null ? c.r[2] - c.azar.mediana[2] : null

const TANDA = 10, A_LA_VEZ = 2, VALE_MS = 30 * 60000
const MEMORIA = new Map()   // `${huella}|${símbolo}` → { t, r }
export const olvidaParaHoy = () => MEMORIA.clear()
const paraApi = (e) => ({ id: e.id, definition: e.definition, params: e.params })
const pideDeVerdad = async (cuerpo) => {
  const r = await fetchConSesion('/api/para-hoy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }, (jwt) => ({ 'Content-Type': 'application/json', ...(jwt ? { 'x-supa-jwt': jwt } : {}) }))
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.error || `HTTP ${r.status}`)
  return j.resultados || {}
}
const leeDeVerdad = async () => {
  const c = ctxConSesion(), [combinaciones, vistas, filas, refs] = await Promise.all([leerCombinaciones(c), listarVistas(c), leerFilasEmpresas(c), leerReferencias(c).catch(() => ({}))])
  return { combinaciones: Object.values(combinaciones), vistas, empresas: conTecnico(empresasDeFilas(filas), refs), mercado: refs[MERCADO] ? cifrasTecnicas(refs[MERCADO]).emaDist : null }
}

// activo: la Watchlist está a la vista (y hay sesión). Devuelve { cargando, error, encendidas, filas, progreso, empresas, mercado, recarga }.
export function useParaHoy({ activo, estrategias = [], watchlist = [], lee = leeDeVerdad, pide = pideDeVerdad }) {
  const [d, setD] = useState(null), [error, setError] = useState(null), [vuelta, setVuelta] = useState(0), [progreso, setProgreso] = useState(null)
  const vivo = useRef(true)
  const recarga = useCallback(async () => {
    if (lee === leeDeVerdad && !hayConfigSupabase()) return
    try { const x = await lee(); if (vivo.current) { setD(x); setError(null) } } catch (e) { if (vivo.current) setError(e.message) }
  }, [lee])
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  // Al entrar en la Watchlist (por si has encendido otra combinación o ha cambiado una vista) y cada media hora.
  useEffect(() => { if (!activo) return; recarga(); const t = setInterval(recarga, VALE_MS); return () => clearInterval(t) }, [activo, recarga])
  const encendidas = useMemo(() => (d?.combinaciones || []).filter(c => c.enHoy && estrategias.some(e => e.id === c.estrategiaId && esDeTarjetas(e))), [d, estrategias])
  const valores = useMemo(() => Object.fromEntries(encendidas.map(c => [c.clave, d ? valoresDeLista(c.listaId, { empresas: d.empresas, vistas: d.vistas, watchlist }) : null])), [encendidas, d, watchlist])
  const usadas = useMemo(() => estrategias.filter(e => encendidas.some(c => c.estrategiaId === e.id)), [estrategias, encendidas])
  const huella = useMemo(() => JSON.stringify(usadas.map(paraApi)), [usadas])
  const simbolos = useMemo(() => [...new Set(Object.values(valores).flatMap(v => v || []))].sort(), [valores])
  const clave = huella + '|' + simbolos.join(',')
  useEffect(() => {
    if (!activo || !usadas.length || !simbolos.length) { setProgreso(null); return }
    const ahora = Date.now(), faltan = simbolos.filter(s => !(ahora - (MEMORIA.get(huella + '|' + s)?.t || 0) < VALE_MS))
    if (!faltan.length) { setProgreso(null); return }
    let cortar = false, hechos = 0, i = 0
    const tandas = []; for (let k = 0; k < faltan.length; k += TANDA) tandas.push(faltan.slice(k, k + TANDA))
    setProgreso({ hechos: 0, total: faltan.length })
    const una = async (t) => {
      let r = {}
      try { r = await pide({ estrategias: usadas.map(paraApi), simbolos: t }) } catch (e) { r = Object.fromEntries(t.map(s => [s, { error: e.message }])) }
      // Un fallo no se recuerda: se vuelve a pedir la próxima vez.
      for (const s of t) MEMORIA.set(huella + '|' + s, { t: r[s] && !r[s].error ? Date.now() : 0, r: r[s] || { error: 'sin respuesta' } })
      hechos += t.length
      if (!cortar && vivo.current) { setProgreso(hechos >= faltan.length ? null : { hechos, total: faltan.length }); setVuelta(v => v + 1) }
    }
    ;(async () => { await Promise.all(Array.from({ length: A_LA_VEZ }, async () => { while (i < tandas.length && !cortar) await una(tandas[i++]) })) })()
    return () => { cortar = true }
  }, [clave, activo, d])   // eslint-disable-line react-hooks/exhaustive-deps
  const resultados = useMemo(() => Object.fromEntries(simbolos.map(s => [s, MEMORIA.get(huella + '|' + s)?.r])), [clave, vuelta])   // eslint-disable-line react-hooks/exhaustive-deps
  const filas = useMemo(() => juntaParaHoy({ combinaciones: encendidas, valores, resultados, empresas: d?.empresas, watchlist, ventaja }), [encendidas, valores, resultados, d, watchlist])
  const fallan = simbolos.filter(s => resultados[s]?.error), todas = useMemo(() => Object.fromEntries((d?.combinaciones || []).map(c => [claveDe(c.estrategiaId, c.listaId), c])), [d])   // §451: las referencias de cada conclusión
  return { cargando: !d && !error, error, encendidas, todas, perdidas: encendidas.filter(c => d && valores[c.clave] === null), mirados: simbolos.length, filas, fallan, resultados, progreso, empresas: d?.empresas || [], mercado: d?.mercado ?? null, recarga }
}

const AYUDA = `Los valores en los que hoy hay algo que hacer, según las combinaciones que has encendido en Backtesting › «Mejores combinaciones».

PENDIENTES: la orden de compra está puesta y aún no se ha tocado.
YA HAN ENTRADO: la orden saltó hace poco: en las 3 últimas sesiones o, con velas semanales, desde la semana pasada.

RIESGO: lo que perderías desde la entrada hasta la salida de esa estrategia. Ejemplo: entra a 100 y sale a 95 → 5 %.

Se calcula con sesiones ya cerradas. Primero salen los más fuertes frente al resto del screener.
Que un valor salga aquí no quiere decir que vaya a subir: ninguna combinación se da por buena hasta que su conclusión sea «Úsala».`

const Riesgo = ({ p }) => <span style={{ marginLeft: 'auto', whiteSpace: 'nowrap', color: G, fontSize: 12 }}>riesgo {nu(p.riesgo)} %</span>
const CLAVE_PLEGADO = 'watchlist.paraHoy'

export function PanelParaHoy({ estado: h, simbolo, onElegir, onCombinaciones, almacen = typeof window !== 'undefined' ? window.localStorage : null }) {
  const [abierto, setAbierto] = useState(true)
  useEffect(() => { try { if (almacen?.getItem(CLAVE_PLEGADO) === 'plegado') setAbierto(false) } catch (_) {} }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const alterna = () => setAbierto(a => { try { almacen?.setItem(CLAVE_PLEGADO, a ? 'plegado' : 'abierto') } catch (_) {} return !a })
  const X = h.filas, n = X.length, pend = X.filter(x => x.motivos[0].plan.estado === 'pendiente').length, nota = { padding: '8px 10px', color: G, fontSize: 13, lineHeight: 1.4 }
  const enlace = <button type="button" data-ir-combinaciones onClick={onCombinaciones} style={{ ...boton, marginTop: 7, padding: '4px 10px', color: AZ, borderColor: AZ }}>Elegir combinaciones ›</button>
  return <div data-para-hoy style={{ fontFamily: LETRA, color: T, borderBottom: `2px solid ${BORDE}`, flexShrink: 0, display: 'flex', flexDirection: 'column', maxHeight: '42%', background: 'rgba(0,212,255,.03)' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', flexShrink: 0 }}>
      <button type="button" data-plegar-hoy aria-expanded={abierto} onClick={alterna} style={{ background: 'transparent', border: 'none', color: T, fontFamily: LETRA, fontSize: 14, fontWeight: 700, cursor: 'pointer', padding: 0 }}>{abierto ? '▾' : '▸'} Para hoy</button>
      <Ayuda texto={AYUDA} etiqueta="Qué es «Para hoy»"/>
      <span data-cuenta-hoy style={{ marginLeft: 'auto', color: G, fontSize: 12 }} title={h.progreso ? undefined : `${h.mirados} valores mirados`}>{h.progreso ? `mirando ${h.progreso.hechos} de ${h.progreso.total}…` : n ? `${n} ${n === 1 ? 'valor' : 'valores'}` : ''}</span>
    </div>
    {abierto && <div style={{ overflowY: 'auto', minHeight: 0 }}>
      {h.error ? <div role="status" style={{ ...nota, color: AM }}>⚠ {h.error}</div>
        : h.cargando ? <div style={nota}>Leyendo…</div>
        : !h.encendidas.length ? <div data-hoy-sin-encender style={nota}>Aún no has encendido ninguna combinación.<br/>{enlace}</div>
        : !n && !h.progreso ? <div data-hoy-nada style={nota}><b style={{ color: T }}>Hoy no hay nada.</b><br/>Ningún valor de {h.mirados} da entrada con {h.encendidas.length === 1 ? 'la combinación encendida' : `las ${h.encendidas.length} combinaciones encendidas`}.</div> : null}
      {X.map((x, i) => { const p = x.motivos[0].plan, sel = x.simbolo === simbolo, ent = p.estado === 'entro'
        return <div key={x.simbolo}>
          {(i === 0 || i === pend) && <div data-separador style={{ padding: '4px 10px', fontSize: 11.5, color: G, background: 'rgba(168,191,212,.08)' }}>{ent ? 'Ya han entrado' : 'Pendientes: orden aún sin tocar'}</div>}
          <div data-hoy={x.simbolo} role="button" tabIndex={0} aria-pressed={sel} onClick={() => onElegir(x)} onKeyDown={e => { if (e.key === 'Enter') onElegir(x) }}
            style={{ padding: '5px 10px', cursor: 'pointer', borderBottom: `1px solid ${BORDE}`, background: sel ? 'rgba(0,212,255,.13)' : 'transparent' }}>
            <div style={{ display: 'flex', gap: 7, alignItems: 'baseline' }}><b style={{ fontSize: 13 }}>{x.simbolo}</b><span style={{ color: G, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{x.nombre}</span><Riesgo p={p}/></div>
            <div style={{ display: 'flex', gap: 7, fontSize: 12 }}><span style={{ color: G, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{x.motivos[0].combinacion.estrategia}{x.motivos.length > 1 ? ` y ${x.motivos.length - 1} más` : ''}</span>
              <span style={{ marginLeft: 'auto', whiteSpace: 'nowrap', color: ent ? G : COLOR_ENTRADA }}>{ent ? `entró el ${corta(p.entro)}` : p.orden === 'apertura' ? 'entra al abrir' : `entra a ${precio(p.entrada)}`}</span></div>
          </div></div> })}
      {h.perdidas.length > 0 && <div style={{ ...nota, color: AM }}>⚠ Ya no existe la lista de: {h.perdidas.map(c => c.lista).join(', ')}.</div>}
      {h.fallan.length > 0 && !h.progreso && <div style={{ ...nota, color: AM }} title={h.fallan.join(', ')}>⚠ Sin poder mirar {h.fallan.length} {h.fallan.length === 1 ? 'valor' : 'valores'}.</div>}
    </div>}
  </div>
}

// Las líneas de entrada y salida, para el gráfico grande (prop lineasReplay de CandleChart, sin arrastrar).
export function lineasDePlan(plan) {
  if (!plan) return null
  return [{ id: 'hoy-entrada', precio: plan.entrada, color: COLOR_ENTRADA, estilo: 2, texto: plan.estado === 'entro' ? 'Entró' : 'Entrada' }, ...(plan.salida != null ? [{ id: 'hoy-salida', precio: plan.salida, color: COLOR_SALIDA, estilo: 2, texto: plan.por === 'stop' ? 'Stop' : 'Salida' }] : [])]
}
const Par = ({ n, children, title }) => <div title={title} style={{ display: 'flex', gap: 10, padding: '3px 0' }}><span style={{ color: G }}>{n}</span><span style={{ marginLeft: 'auto', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{children}</span></div>
const H3 = ({ children }) => <h3 style={{ fontSize: 13, fontWeight: 700, margin: '14px 0 4px', color: T }}>{children}</h3>

const CLAVE_HISTORIA = 'ficha.historia.abierta'
const AYUDA_HISTORIA = `Lo que habría hecho cada estrategia en este valor, con todo el dinero en él, empezando sin nada comprado, sin comisiones ni impuestos, con las velas de cada una y sin los filtros que tengas puestos en el ⚙ del gráfico.

CAGR: lo que ganó al año. Peor caída: lo máximo que llegó a bajar desde su punto más alto.

NO DICE CUÁL IRÁ MEJOR. Medido con unos 680 valores entre 2016 y 2025: la que mejor había ido en un valor volvió a ser la mejor al año siguiente solo el 8 % de las veces (al azar, el 5 %). Con un solo valor hay pocas operaciones y pesa mucho la suerte.

«Ver» la pone en el gráfico, con sus velas, y pasa a ser la estrategia activa.`
// §455: la tabla «Cómo fue cada estrategia»: 3, 5 o 10 años, de mayor a menor CAGR, con comprar y mantener en su sitio.
function HistoriaEstrategias({ simbolo, periodos, estrategias, activa, onUsar }) {
  const [anios, setAnios] = useState(5), P = periodos.find(p => p.anios === anios) || periodos[0]
  const filas = [{ id: '', n: 'Comprar y mantener', r: P.mantener, bh: true }, ...estrategias.filter(s => !esCompraYMantiene(s.definition)).map(s => ({ id: s.id, n: s.name, s, r: P.estrategias[s.id] }))].filter(o => o.r && !o.r.error).sort((x, y) => (y.r.cagr ?? -999) - (x.r.cagr ?? -999))
  const th = { fontWeight: 400, color: G, fontSize: 12, padding: '4px 4px', textAlign: 'right' }, td = { padding: '5px 4px', textAlign: 'right', whiteSpace: 'nowrap', borderTop: `1px solid ${BORDE}`, fontVariantNumeric: 'tabular-nums' }
  const corto = (Date.now() - Date.parse(P.desde)) / (365.25 * 864e5) < anios - 0.2
  return <div data-historia={simbolo}>
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', margin: '8px 0 4px' }}>
      {periodos.map(p => <button key={p.anios} type="button" data-anios={p.anios} aria-pressed={p.anios === P.anios} onClick={() => setAnios(p.anios)} style={{ ...boton, padding: '3px 9px', ...(p.anios === P.anios ? { border: `1px solid ${AZ}`, color: AZ } : {}) }}>{p.anios} años</button>)}
      <Ayuda titulo="Cómo fue cada estrategia" texto={AYUDA_HISTORIA}/>
    </div>
    <p style={{ color: corto ? AM : G, margin: '2px 0 4px' }}>{corto ? 'Solo hay precios desde' : 'Desde'} el {P.desde.split('-').reverse().join('/')}. Es el pasado: no dice cuál irá mejor.</p>
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
      <thead><tr><th style={{ ...th, textAlign: 'left' }}>Estrategia</th><th style={th}>CAGR</th><th style={th}>Peor caída</th><th style={th}/></tr></thead>
      <tbody>{filas.map(({ id, n, s, r, bh }) => { const on = !bh && String(id) === String(activa)
        return <tr key={id || 'bh'} data-historia-fila={id || 'mantener'} style={bh ? { background: 'rgba(0,212,255,0.08)' } : undefined}>
          <td style={{ ...td, textAlign: 'left', whiteSpace: 'normal', fontWeight: bh || on ? 700 : 400 }}>{n}{!bh && <div style={{ color: G, fontSize: 12, fontWeight: 400 }}>{intervaloDe(s) === 'semanal' ? 'semanal' : 'diaria'} · {r.ops === 1 ? '1 operación' : `${r.ops} operaciones`}</div>}</td>
          <td style={{ ...td, color: r.ops === 0 ? G : color(r.cagr) }}>{r.ops === 0 ? '—' : `${sg(r.cagr)} %`}</td><td style={{ ...td, color: G }}>{r.ops === 0 ? '—' : `−${nu(r.caida, 0)} %`}</td>
          <td style={td}>{bh || !onUsar ? null : on ? <span data-en-grafico style={{ color: VE, fontSize: 12 }}>activa</span> : <button type="button" data-usar-estrategia={id} title={`Pone «${n}» en el gráfico de ${simbolo}`} onClick={() => onUsar(s)} style={{ ...boton, padding: '2px 8px', fontSize: 12 }}>Ver</button>}</td>
        </tr> })}</tbody>
    </table>
  </div>
}
// activa / onUsar(estrategia): la estrategia puesta en el gráfico y cómo ponerla (§455).
export function FichaValor({ simbolo, nombre = '', estado: h, estrategias = [], arriesgo = null, capital = null, onAlerta, activa = null, onUsar = null, pide = pideDeVerdad }) {
  const x = h.filas.find(f => f.simbolo === simbolo), e = h.empresas.find(c => c.simbolo === simbolo), [k, setK] = useState(0), [hist, setHist] = useState(null)
  const [abierta, setAbierta] = useState(false)
  useEffect(() => { try { setAbierta(localStorage.getItem(CLAVE_HISTORIA) === '1') } catch (_) {} }, [])
  useEffect(() => { setK(0); setHist(null) }, [simbolo])
  const m = x?.motivos[Math.min(k, (x?.motivos.length || 1) - 1)], p = m?.plan, dinero = arriesgo > 0 ? arriesgo : 100, ac = p && accionesPara(p, dinero)
  const deTarjetas = estrategias.filter(esDeTarjetas), ult = h.resultados?.[simbolo], va = p && ult?.cierre ? (ult.cierre / p.entrada - 1) * 100 : null
  const verHistoria = async () => {
    if (hist) return
    const s = simbolo; setHist({ s, cargando: true })
    try { const r = (await pide({ estrategias: deTarjetas.map(paraApi), simbolos: [s], historia: true }))[s]; if (r?.error) throw new Error(r.error); setHist(v => v?.s === s ? { s, periodos: r.historia } : v) } catch (er) { setHist(v => v?.s === s ? { s, error: er.message } : v) }
  }
  useEffect(() => { if (abierta && !hist && deTarjetas.length) verHistoria() }, [abierta, hist, simbolo, deTarjetas.length])
  return <div data-ficha-valor={simbolo} style={{ fontFamily: LETRA, fontSize: 13, lineHeight: 1.45, color: T, padding: '10px 12px' }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}><b style={{ fontSize: 16 }}>{simbolo}</b><span style={{ color: G }}>{e?.nombre || nombre}</span></div>
    {h.mercado != null && h.mercado < 0 && <div data-aviso-mercado style={{ color: AM, border: `1px solid ${AM}55`, background: `${AM}12`, borderRadius: 6, padding: '6px 9px', marginTop: 8 }}>⚠ El S&P 500 está por debajo de su media de 200 sesiones ({nu(h.mercado)} %).</div>}
    {!x ? <p style={{ color: G, margin: '10px 0' }}>Hoy no está en «Para hoy».</p> : <>
      <H3>Por qué está aquí</H3>
      {x.motivos.map((o, i) => { const c = o.combinacion, v = ventaja(c), r = resultadoDe(c, h.todas), on = o === m
        return <div key={c.clave} data-motivo={c.clave} role={x.motivos.length > 1 ? 'button' : undefined} tabIndex={x.motivos.length > 1 ? 0 : undefined} onClick={() => setK(i)} onKeyDown={ev => { if (ev.key === 'Enter') setK(i) }}
          style={{ borderLeft: `3px solid ${on ? AZ : '#4c5f78'}`, padding: '1px 0 1px 10px', margin: '0 0 8px', cursor: x.motivos.length > 1 ? 'pointer' : undefined, opacity: on ? 1 : 0.75 }}>
          <b>{c.estrategia}</b> en {c.lista}
          <div style={{ color: G }}>Velas {o.plan.semanal ? 'semanales' : 'diarias'} · señal del {corta(o.plan.senal)}</div>
          <span style={{ display: 'inline-block', borderRadius: 10, padding: '0 8px', fontSize: 12, border: `1px solid ${RESULTADOS[r].color}88`, color: RESULTADOS[r].color }}>{RESULTADOS[r].nombre}{r === 'usa' ? '' : ' · sin validar'}</span>
          {v != null && v < 0 && <div style={{ color: AM }}>Gana menos que comprar al azar en su lista ({sg(v)} puntos al año).</div>}
        </div> })}
      <H3>La operación</H3>
      <Par n={p.estado === 'entro' ? `Entró el ${corta(p.entro)}, a` : p.orden === 'apertura' ? 'Entra al abrir, a unos' : 'Entra si toca'}><b style={{ color: COLOR_ENTRADA }}>{precio(p.entrada)}</b></Par>
      {va != null && <Par n={`Último cierre (${corta(ult.fecha)})`}>{precio(ult.cierre)} <span style={{ color: p.estado === 'entro' ? color(va) : G }}>{sg(va)} %</span></Par>}
      <Par n={p.por === 'stop' ? (p.estado === 'entro' ? 'Su stop, ahora en' : 'Stop') : p.por === 'media' ? `Sale bajo su ${p.media}, ahora en` : 'Mínimo de 10 velas'}><b style={{ color: COLOR_SALIDA }}>{precio(p.salida)}</b></Par>
      <Par n="Riesgo"><b>{nu(p.riesgo)} %</b></Par>
      {ult?.faltan?.length > 0 && <p data-dias-sin-precio style={{ color: AM, margin: '4px 0' }}>⚠ Yahoo no da el precio del {ult.faltan.map(corta).join(' y del ')}: la entrada o la salida pueden cambiar.</p>}
      {p.por !== 'stop' && <p data-sin-stop style={{ color: G, margin: '4px 0' }}>Esta estrategia no pone un stop al comprar{p.por === 'media' ? ': sale cuando el precio pierde esa media' : '; el riesgo se mide hasta el mínimo de las 10 últimas velas'}. Puedes perder más de ese {nu(p.riesgo)} %.</p>}
      {ac && <p data-acciones style={{ margin: '6px 0' }} title={arriesgo > 0 ? 'Lo que arriesgas por operación en tu perfil de Risk Mgmt. No tiene en cuenta el cambio de divisa.' : 'No tienes puesto un riesgo por operación en Risk Mgmt: se usa 100 de ejemplo.'}>{ac.acciones > 0 ? <>Para arriesgar unos {nu(dinero, 0)}: <b>{ac.acciones} {ac.acciones === 1 ? 'acción' : 'acciones'}</b>, {nu(ac.importe, 0)} en total.{capital > 0 && ac.importe > capital ? <span style={{ color: AM }}> Es más que tu capital ({nu(capital, 0)}).</span> : null}</> : `Arriesgando ${nu(dinero, 0)} no llega para una acción.`}</p>}
      {p.estado === 'pendiente' && p.orden === 'toca' && <button type="button" data-alerta-hoy onClick={() => onAlerta(p.entrada)} style={{ ...boton, marginTop: 4 }}>🔔 Avisarme en {precio(p.entrada)}</button>}
    </>}
    <H3>La empresa</H3>
    {!e ? <p style={{ color: G, margin: 0 }}>{h.cargando ? 'Leyendo…' : 'No está en el screener: no hay cuentas suyas.'}</p> : <>
      <Par n="Sector">{e.sector || '—'}</Par>
      <Par n="ROCE" title="Lo que gana la empresa por cada 100 que tiene invertidos en el negocio">{e.m?.roce == null ? '—' : `${nu(e.m.roce, 0)} %`}</Par>
      <Par n="Ventas en 5 años">{e.m?.ventas5 == null ? '—' : `${sg(e.m.ventas5, 0)} %`}</Par>
      <Par n="PER" title="Años de beneficio que cuesta la empresa">{e.m?.per == null ? '—' : nu(e.m.per, 0)}</Par>
      <Par n="Más fuerte que el" title="Subida de los 12 últimos meses frente a las empresas del screener">{e.t?.frPct == null ? '—' : `${nu(e.t.frPct, 0)} % del screener`}</Par>
    </>}
    {deTarjetas.length > 0 && <div style={{ marginTop: 14 }}>
      <button type="button" data-ver-historia aria-expanded={abierta} onClick={() => { const v = !abierta; setAbierta(v); try { localStorage.setItem(CLAVE_HISTORIA, v ? '1' : '0') } catch (_) {} }} style={{ ...boton, width: '100%', textAlign: 'left', color: AZ }}>{abierta ? '▾' : '▸'} Cómo fue cada estrategia en {simbolo}</button>
      {abierta && (!hist || hist.cargando ? <p style={{ color: G }}>Calculando…</p> : hist.error ? <p style={{ color: AM }}>⚠ {hist.error}</p> : <HistoriaEstrategias simbolo={simbolo} periodos={hist.periodos} estrategias={deTarjetas} activa={activa} onUsar={onUsar}/>)}
    </div>}
  </div>
}
