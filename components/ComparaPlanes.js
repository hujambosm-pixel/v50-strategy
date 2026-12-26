// components/ComparaPlanes.js — la pantalla «COMPARAR PLANES» del paso 3 (docs/builder.md §128; boceto bocetos/comparar-planes.html,
// opción A). Solo pinta: los cálculos, en lib/builder/comparaPlanes.js; los resultados de cada plan (la misma respuesta de /api/plan
// que su pestaña) llegan de components/BuilderPlan.js, que es quien los pide.
// Con los dos tonos del screener (lib/screener/colores.js, botón «☀ Claro / ☾ Oscuro» de la barra de arriba): variables CSS en el div.
//   planes: los guardados ([{ id, nombre, plan }]); elegidos: sus ids (hasta 4); refs: los ids de QQQ/SPY marcados.
//   resultados: { id: { estado: 'calculando' | 'error' | 'motivo' | 'ok', texto?, respuesta?, plan? } }; enListas(id): cómo le va en
//   tus listas a su estrategia ({ texto, clave } o null). log / modo (null = el de por defecto) del gráfico.
//   §137: sin franja amarilla arriba: cada aviso va en el tooltip del ⚠ de sus cifras (avisoCelda); QQQ/SPY, «CAGR Buy&Hold …» con sus cuentas en el tooltip (textoRef).
//   plegado (§135; boceto bocetos/comparar-planes-v3.html, opción A): las tarjetas, en una línea por plan, y el gráfico más alto (470 px en vez de 330).
import { useMemo, useState, useEffect, useRef } from 'react'
import { B, S, varsTema, CSS_TABLA } from '../lib/screener/colores'
import Ayuda from './BuilderAyuda'
import { marcasLog, separaEtiquetas } from '../lib/builder/escalaGrafico'
import { AYUDA_COMPARAR, AYUDA_TABLA, COLUMNAS_TABLA, FILAS_COMPARAR, MAX_COMPARAR, TITULO_COPIA, bhTabla, filaTabla, mejoresTabla, mismoId, NOTA_EUROS_FUERA, REFS_COMPARAR, TEXTO_SIN_PLANES, avisoCelda, cifrasComparacion, comparable, diferencias,
  lineasGrafico, mejores, modoGrafico, notaCrecimiento, puntosFrente, tablaAnios, textoBloque, textoDinero, textoPeriodo, textoRef } from '../lib/builder/comparaPlanes'
import { euros, numero, pct } from '../lib/builder/planPantalla'
import { fotoDelPlan } from '../lib/builder/planesGuardados'

// El ancho real del gráfico (como useAncho de components/BuilderPlan.js, copiado aquí para que los dos archivos no se importen el uno al otro).
function useAncho(defecto) {
  const ref = useRef(null)
  const [w, setW] = useState(defecto)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const mide = () => { const x = el.clientWidth; if (x > 0) setW(Math.round(x)) }
    mide()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(mide) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  return [ref, w]
}

// Los colores de las líneas de cada plan y de QQQ/SPY, en los dos tonos (los del boceto).
const COLORES = {
  oscuro: { p: ['#57aefb', '#b48cff', '#34c759', '#e3a13b'], QQQ: '#9a9eab', SPY: '#d8dae1', aviso: '#4a4126' },
  claro: { p: ['#2f5f96', '#6a3fb5', '#2f6f35', '#b86e00'], QQQ: '#77716a', SPY: '#4a463f', aviso: '#e6d6a3' },
}
const v = (k) => `var(--sc-${k})`
const celda = { padding: '5px 12px', borderBottom: `1px solid ${v('rayado')}`, fontSize: 13 }
const btn = (on) => ({ ...S.boton, padding: '5px 11px', fontSize: 13, border: `1px solid ${on ? v('selBorde') : B.borde}`, ...(on ? { background: v('sel'), color: v('titulo'), fontWeight: 700 } : {}) })
const colorCifra = (k, x) => !Number.isFinite(x) ? undefined : k === 'caida' ? v('rojo') : ['aportado', 'impuestos', 'costes'].includes(k) ? undefined : x >= 0 ? v('verde') : v('rojo')
const valorCifra = (k, x) => ['twr', 'tir', 'caida', 't1', 't2'].includes(k) ? pct(x) : euros(x, 0)

function Ficha({ on, color, texto, onClick, titulo, data }) {
  return <button type="button" aria-pressed={on} title={titulo} onClick={onClick} {...data} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, cursor: 'pointer', fontFamily: B.letra, fontSize: 13,
    border: `1px solid ${on ? v('selBorde') : B.borde}`, background: on ? v('sel') : 'transparent', color: on ? B.titulo : B.secundario }}>
    <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: color, display: 'inline-block', opacity: on ? 1 : 0.5 }}/>{on ? '☑' : '☐'} {texto}</button>
}

function Grafico({ lineas, log, alto = 330 }) {
  const [ref, W] = useAncho(900)
  const IZQ = 76, DER = 120, H = alto, ARR = 14, ABA = 26
  const t = (f) => Date.parse(f)
  const todos = lineas.flatMap(l => l.v.filter(x => Number.isFinite(x) && x > 0))
  const fechas = lineas.flatMap(l => [l.fechas[0], l.fechas[l.fechas.length - 1]]).filter(Boolean)
  if (!todos.length || !fechas.length) return null
  const t0 = Math.min(...fechas.map(t)), t1 = Math.max(...fechas.map(t)), lo = Math.min(...todos), hi = Math.max(...todos)
  const f = log ? Math.log : (x) => x, lo2 = log ? lo : 0
  const x = (fe) => IZQ + (t(fe) - t0) / ((t1 - t0) || 1) * (W - IZQ - DER)
  const y = (val) => ARR + (1 - (f(Math.max(val, log ? lo : -Infinity)) - f(lo2)) / ((f(hi) - f(lo2)) || 1)) * (H - ARR - ABA)
  const marcas = log ? marcasLog(lo, hi) : [0, 1, 2, 3, 4].map(k => lo2 + (hi - lo2) * k / 4)
  const anios = []; for (let a = new Date(t0).getUTCFullYear() + 1; a <= new Date(t1).getUTCFullYear(); a++) anios.push(a)
  const paso = Math.max(1, Math.ceil(anios.length / Math.max(1, Math.floor((W - IZQ - DER) / 44))))
  const etq = separaEtiquetas(lineas.map(l => ({ t: euros(l.v[l.v.length - 1], 0), color: l.color, y: y(l.v[l.v.length - 1]), id: l.id })), ARR, H - ABA)
  const ruta = (l) => l.v.map((val, i) => Number.isFinite(val) ? `${x(l.fechas[i]).toFixed(1)},${y(val).toFixed(1)}` : null).filter(Boolean).join(' ')
  return (
    <div ref={ref} style={{ width: '100%' }}>
      <svg data-grafico="comparar" width={W} height={H} role="img" aria-label={`Plan a plan, ${log ? 'escala logarítmica' : 'escala normal'}: ${lineas.map(l => `${l.nombre} termina en ${euros(l.v[l.v.length - 1], 0)}`).join('; ')}.`} style={{ display: 'block', fontFamily: B.letra }}>
        {marcas.map((m, k) => <g key={k}><line x1={IZQ} x2={W - DER} y1={y(m)} y2={y(m)} stroke={v('rejilla')}/><text x={IZQ - 6} y={y(m) + 4} textAnchor="end" fontSize={12} fill={B.apagado}>{euros(m, 0)}</text></g>)}
        {anios.filter((_, k) => k % paso === 0).map(a => <text key={a} x={x(`${a}-01-01`)} y={H - 6} fontSize={12} fill={B.apagado} textAnchor="middle">{a}</text>)}
        {[...lineas].reverse().map(l => <polyline key={l.id} data-linea={l.id} points={ruta(l)} fill="none" stroke={l.color} strokeWidth={l.ref ? 1.3 : 1.8} strokeDasharray={l.ref ? '5 3' : undefined} strokeLinejoin="round"/>)}
        {etq.map(e => <text key={e.id} data-etiqueta={e.id} x={W - DER + 8} y={e.y + 4} fontSize={12} fontWeight={600} fill={e.color}>{e.t}</text>)}
      </svg>
    </div>
  )
}

// §169: en una copia sin guardar, en lugar de «Abrir» y «⧉», una etiqueta (no existe en la base) y (§173) «Guardar como plan».
const SinGuardar = ({ id, onGuardar }) => <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
  <span data-copia-sin-guardar title={TITULO_COPIA} style={{ fontSize: 12, color: v('amarillo'), border: `1px solid ${v('amarillo')}`, borderRadius: 4, padding: '1px 6px', cursor: 'help' }}>sin guardar</span>
  {onGuardar && <button type="button" data-guardar-copia={id} title="Guardarla como un plan nuevo en «Planes» (tú eliges el nombre)" onClick={() => onGuardar(id)} style={{ ...btn(false), padding: '3px 8px', fontSize: 12, color: v('verde'), borderColor: v('verde') }}>Guardar como plan</button>}</span>

// §172: cómo se escribe cada cifra de la vista «Tabla» (y su tooltip).
const conSigno = (x, d = 0) => !Number.isFinite(x) ? '—' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${euros(Math.abs(x), d)}`
const textoTabla = (k, c) => { const x = c?.[k]
  if (!Number.isFinite(x)) return '—'
  return k === 'operaciones' ? numero(x, 0) : k === 'ganancia' || k === 'caidaEur' ? conSigno(x) : k === 'pf' ? numero(x, 2) : k === 'ganadoras' || k === 'caidaPct' ? pct(x, 1) : k === 'enValores' || k === 'tiempo' ? pct(x, 0) : pct(x) }
const tituloTabla = (k, c) => k === 'ganancia' && Number.isFinite(c?.gananciaPct) ? `${c.gananciaPct >= 0 ? '+' : ''}${pct(c.gananciaPct, 1)} sobre lo aportado` : k === 'ganadoras' && Number.isFinite(c?.ganan) ? `${numero(c.ganan, 0)} de ${numero(c.operaciones, 0)} operaciones ganan`
  : k === 'enValores' && Number.isFinite(c?.enValoresEur) ? `De media, ${euros(c.enValoresEur, 0)}` : undefined
const colorTabla = (k, x) => !Number.isFinite(x) ? undefined : k === 'caidaPct' || k === 'caidaEur' ? (x < 0 ? v('rojo') : undefined) : k === 'pf' ? (x >= 1 ? v('verde') : v('rojo')) : k === 'cagr' || k === 'ganancia' ? (x >= 0 ? v('verde') : v('rojo')) : undefined

export default function ComparaPlanes({ planes = [], elegidos = [], refs = [], resultados = {}, enListas = () => null, log = true, modo = null, plegado = false, tema = 'oscuro', vista = 'tarjetas',
  onVista, onGuardarCopia, onElegir, onPlegar, onRef, onLog, onModo, onAbrir, onDuplicar, onVolver }) {
  const col = COLORES[tema === 'claro' ? 'claro' : 'oscuro']
  // §169: ids como texto (los guardados son números; las copias sin guardar, «v-…»).
  const elegidas = useMemo(() => elegidos.map(id => planes.find(p => mismoId(p.id, id))).filter(Boolean), [planes, elegidos])
  const colorDe = (id) => col.p[Math.max(0, planes.findIndex(p => mismoId(p.id, id))) % col.p.length]
  const dif = useMemo(() => diferencias(elegidas), [elegidas])
  const calculados = useMemo(() => elegidas.map(p => {
    const r = resultados[p.id]
    if (r?.estado !== 'ok') return null
    try { return { id: p.id, nombre: p.nombre, color: colorDe(p.id), c: cifrasComparacion(r.respuesta, r.plan) } } catch (_) { return null }
  }).filter(Boolean), [elegidas, resultados, tema])
  const porId = Object.fromEntries(calculados.map(x => [x.id, x]))
  const mej = mejores(calculados.map(x => x.c.valores), dif)
  const refsVis = REFS_COMPARAR.filter(r => refs.includes(r.id)).map(r => ({ ...r, color: col[r.id] }))
  const m = modoGrafico(modo, dif)
  const { lineas, refsFuera } = lineasGrafico(calculados, { modo: m, dif, refs: refsVis })
  const tabla = tablaAnios(calculados, refsVis)
  // §172: la vista «Tabla»: la fila de cada plan (de su «Detalle») y, abajo, el Buy&Hold de sus valores.
  const enTabla = vista === 'tabla'
  const [abiertas, setAbiertas] = useState([])
  const filasT = useMemo(() => !enTabla ? {} : Object.fromEntries(elegidas.map(p => { const r = resultados[p.id]; if (r?.estado !== 'ok') return [p.id, null]; try { return [p.id, filaTabla(r.respuesta, r.plan)] } catch (_) { return [p.id, null] } })), [enTabla, elegidas, resultados])
  const bhT = useMemo(() => { if (!enTabla) return null; const its = elegidas.map(p => resultados[p.id]?.estado === 'ok' && filasT[p.id] ? { plan: resultados[p.id].plan, respuesta: resultados[p.id].respuesta, aportado: filasT[p.id].aportado } : null)
    return its.length && its.every(Boolean) ? bhTabla(its) : null }, [enTabla, elegidas, resultados, filasT])
  const mejT = mejoresTabla(elegidas.map(p => filasT[p.id]?.cifras), dif)
  const desplegables = elegidas.filter(p => (filasT[p.id]?.valores || []).length > 1).map(p => String(p.id))
  const todasAbiertas = desplegables.length > 0 && desplegables.every(id => abiertas.includes(id))
  const celdaNum = { ...celda, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }
  const vistaTabla = () => (
    <div data-vista-tabla style={{ ...S.tarjeta, marginBottom: 12, overflowX: 'auto' }}><table data-tabla="comparar-estrategias" style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr><th style={{ ...celda, textAlign: 'left', background: v('cabecera'), color: B.secundario, fontSize: 12 }}>Plan · estrategia / valor</th>
        {COLUMNAS_TABLA.map(col => <th key={col.k} data-columna-tabla={col.k} style={{ ...celdaNum, background: v('cabecera'), color: B.secundario, fontSize: 12 }}>{col.t}</th>)}</tr></thead>
      <tbody>{elegidas.map(p => {
        const r = resultados[p.id], ft = filasT[p.id], id = String(p.id), abierta = abiertas.includes(id), puede = (ft?.valores || []).length > 1
        return [<tr key={id} data-fila-tabla={p.id} style={{ fontWeight: 700 }}>
          <td style={{ ...celda, minWidth: 220 }}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: colorDe(p.id), flex: 'none' }}/>
            {puede ? <button type="button" data-abre-valores={p.id} aria-expanded={abierta} title={abierta ? 'Ocultar sus valores' : 'Ver sus valores'} onClick={() => setAbiertas(a => abierta ? a.filter(x => x !== id) : [...a, id])}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: B.titulo, fontFamily: 'inherit', fontSize: 'inherit' }}>{abierta ? '▾' : '▸'}</button> : <span style={{ width: 9 }}/>}
            <div style={{ minWidth: 0 }}><div style={{ color: B.titulo, overflowWrap: 'anywhere' }}>{p.nombre}{p.copia && <span title={TITULO_COPIA} style={{ fontWeight: 400, color: v('amarillo'), fontSize: 12, cursor: 'help' }}> · sin guardar</span>}{p.copia && onGuardarCopia && <button type="button" data-guardar-copia={p.id} title="Guardarla como un plan nuevo en «Planes» (tú eliges el nombre)" onClick={() => onGuardarCopia(p.id)} style={{ ...btn(false), padding: '1px 7px', fontSize: 12, fontWeight: 400, marginLeft: 8, color: v('verde'), borderColor: v('verde') }}>Guardar como plan</button>}</div>
              <div style={{ fontWeight: 400, fontSize: 12, color: B.secundario }}>{fotoDelPlan(p.plan)?.name || ''}{ft?.unValor && ft.valores[0] ? ` · ${ft.valores[0].simbolo}` : ft ? ` · ${numero(ft.valores.length, 0)} valores con operaciones` : ''}</div></div></div></td>
          {!ft ? <td colSpan={COLUMNAS_TABLA.length} data-estado-plan={r?.estado || 'calculando'} style={{ ...celda, fontWeight: 400, color: r?.estado === 'error' ? v('rojo') : r?.estado === 'motivo' ? B.texto : B.secundario }}>
            {r?.estado === 'error' ? `✕ No se pudo calcular: ${r.texto}` : r?.estado === 'motivo' ? r.texto : r?.estado === 'ok' ? 'Sin el detalle de este plan.' : 'Calculando…'}</td>
          : COLUMNAS_TABLA.map(col => { const x = ft.cifras[col.k], comp = !col.tipo || comparable(col, dif), esMej = comp && Number.isFinite(x) && mejT[col.k] != null && x === mejT[col.k], av = col.tipo && Number.isFinite(x) ? avisoCelda(col, dif) : null
            return <td key={col.k} data-celda-tabla={col.k} data-mejor={esMej ? 'si' : undefined} title={av || tituloTabla(col.k, ft.cifras)} style={{ ...celdaNum, color: !comp ? B.apagado : colorTabla(col.k, x) || B.texto }}>
              {av && <span style={{ color: v('amarillo'), cursor: 'help' }}>⚠ </span>}{textoTabla(col.k, ft.cifras)}{esMej && <span style={{ color: v('amarillo') }}> ★</span>}</td> })}
        </tr>, ...(abierta && ft ? ft.valores.map(val => <tr key={`${id}-${val.simbolo}`} data-fila-valor={`${p.id}:${val.simbolo}`} style={{ color: B.secundario }}>
          <td style={{ ...celda, paddingLeft: 48 }}>{val.simbolo}</td>
          {COLUMNAS_TABLA.map(col => <td key={col.k} title={tituloTabla(col.k, val)} style={{ ...celdaNum, color: colorTabla(col.k, val[col.k]) || B.secundario }}>{textoTabla(col.k, val)}</td>)}
        </tr>) : [])] })}
        {bhT && <tr data-fila-tabla="bh" style={{ color: B.secundario }}>
          <td style={celda}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true" style={{ width: 10, height: 10, background: B.secundario, flex: 'none' }}/>{bhT.nombre}<span style={{ fontSize: 12 }}>· con las reglas de tu plan</span></div></td>
          {COLUMNAS_TABLA.map(col => <td key={col.k} title={tituloTabla(col.k, bhT)} style={{ ...celdaNum, color: colorTabla(col.k, bhT[col.k]) || B.secundario }}>{['operaciones', 'ganadoras', 'pf'].includes(col.k) ? '—' : textoTabla(col.k, bhT)}</td>)}
        </tr>}
      </tbody>
    </table></div>)

  // §135: plegado, una línea por plan con lo esencial (las mismas cifras, ⚠ y ★ que su tarjeta).
  const ESENCIAL = ['final', 'twr', 'caida'].map(k => FILAS_COMPARAR.find(f => f.k === k))
  const resumen = () => (
    <div data-resumen-planes style={{ ...S.tarjeta, marginBottom: 12, overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr><th style={{ ...celda, textAlign: 'left', background: v('cabecera'), color: B.secundario, fontSize: 12 }}>Plan</th>
        {ESENCIAL.map(f => <th key={f.k} style={{ ...celda, textAlign: 'right', background: v('cabecera'), color: B.secundario, fontSize: 12 }}>{f.t}</th>)}
        {refsVis.map(rf => <th key={rf.id} title={`Puntos de CAGR que cada plan le saca (verde) o le pierde (rojo) a ${rf.nombre} (comprar y mantener ${rf.id} con el mismo dinero, periodo, impuestos y comisiones de ese plan). Pasa el ratón por cada cifra para ver sus cuentas.`} style={{ ...celda, textAlign: 'right', background: v('cabecera'), color: B.secundario, fontSize: 12 }}>CAGR frente a {rf.id}</th>)}
        <th style={{ ...celda, background: v('cabecera') }}/></tr></thead>
      <tbody>{elegidas.map(p => {
        const r = resultados[p.id], cc = porId[p.id], pr = enListas(p.id), distinto = !dif.dinero || !dif.periodo
        return <tr key={p.id} data-linea-plan={p.id}>
          <td style={{ ...celda, minWidth: 200 }} title={pr?.texto}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: colorDe(p.id), flex: 'none' }}/>
            <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, color: B.titulo, overflowWrap: 'anywhere' }}>{p.nombre}</div>
              <div style={{ fontSize: 12, color: distinto ? v('amarillo') : B.secundario }}>{textoPeriodo(p.plan)} · {textoDinero(p.plan)}</div></div></div></td>
          {!cc ? <td colSpan={ESENCIAL.length + refsVis.length} data-estado-plan={r?.estado || 'calculando'} style={{ ...celda, color: r?.estado === 'error' ? v('rojo') : r?.estado === 'motivo' ? B.texto : B.secundario }}>
            {r?.estado === 'error' ? `✕ No se pudo calcular: ${r.texto}` : r?.estado === 'motivo' ? r.texto : 'Calculando…'}</td>
          : <>{ESENCIAL.map(f => { const x = cc.c.valores[f.k], comp = comparable(f, dif), hay = Number.isFinite(x), esMej = comp && hay && mej[f.k] != null && x === mej[f.k], av = hay ? avisoCelda(f, dif) : null
              return <td key={f.k} data-valor={f.k} data-comparable={comp ? 'si' : 'no'} data-mejor={esMej ? 'si' : undefined} data-aviso={av ? 'si' : undefined} title={av || undefined}
                style={{ ...celda, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: !comp && hay ? B.apagado : colorCifra(f.k, x) || B.texto, fontWeight: esMej ? 700 : 400 }}>
                {av && <span style={{ color: v('amarillo'), cursor: 'help' }}>⚠ </span>}{hay ? valorCifra(f.k, x) : '—'}{esMej && <span style={{ color: v('amarillo') }}> ★</span>}</td> })}
            {refsVis.map(rf => { const b = cc.c.refs[rf.id]
              return <td key={rf.id} data-puntos={rf.id} title={textoRef(rf, p.plan, b, cc.c.valores.twr) || undefined} style={{ ...celda, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: !b ? B.apagado : cc.c.valores.twr >= b.twr ? v('verde') : v('rojo') }}>{b ? puntosFrente(cc.c.valores.twr, b.twr) : '—'}</td> })}</>}
          <td style={{ ...celda, whiteSpace: 'nowrap', textAlign: 'right' }}>{p.copia ? <SinGuardar id={p.id} onGuardar={onGuardarCopia}/> : <>
            <button type="button" data-abrir-plan={p.id} title="Abrir este plan en su pestaña" onClick={() => onAbrir?.(p.id)} style={{ ...btn(false), padding: '3px 8px', fontSize: 12, marginRight: 4 }}>Abrir</button>
            <button type="button" data-duplicar-plan={p.id} title="Duplicar este plan" aria-label="Duplicar este plan" onClick={() => onDuplicar?.(p.id)} style={{ ...btn(false), padding: '3px 8px', fontSize: 12 }}>⧉</button></>}</td>
        </tr> })}</tbody>
    </table></div>)

  const tarjeta = (p) => {
    const r = resultados[p.id], cc = porId[p.id], pr = enListas(p.id), distinto = !dif.dinero || !dif.periodo
    return (
      <div key={p.id} data-tarjeta-plan={p.id} style={{ ...S.tarjeta, borderTop: `3px solid ${colorDe(p.id)}`, display: 'flex', flexDirection: 'column' }}>
        <div style={{ background: v('cabecera'), padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: B.titulo, fontSize: 14, overflowWrap: 'anywhere' }}>{p.nombre}</div>
            <div style={{ color: B.secundario, fontSize: 12 }}>{textoBloque(p.plan)}</div>
            <div data-condiciones style={{ fontSize: 12, marginTop: 2, color: distinto ? v('amarillo') : B.texto, fontWeight: distinto ? 600 : 400 }}>{textoPeriodo(p.plan)} · {textoDinero(p.plan)}</div>
          </div>
          <div style={{ display: 'flex', gap: 4, flex: 'none' }}>{p.copia ? <SinGuardar id={p.id} onGuardar={onGuardarCopia}/> : <>
            <button type="button" data-abrir-plan={p.id} title="Abrir este plan en su pestaña" onClick={() => onAbrir?.(p.id)} style={{ ...btn(false), padding: '3px 8px', fontSize: 12 }}>Abrir</button>
            <button type="button" data-duplicar-plan={p.id} title="Duplicar este plan" aria-label="Duplicar este plan" onClick={() => onDuplicar?.(p.id)} style={{ ...btn(false), padding: '3px 8px', fontSize: 12 }}>⧉</button></>}
          </div>
        </div>
        {!cc ? <div data-estado-plan={r?.estado || 'calculando'} style={{ padding: 12, fontSize: 13, color: r?.estado === 'error' ? v('rojo') : r?.estado === 'motivo' ? B.texto : B.secundario }}>
          {r?.estado === 'error' ? `✕ No se pudo calcular: ${r.texto}` : r?.estado === 'motivo' ? r.texto : 'Calculando…'}</div>
        : <table style={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
          {FILAS_COMPARAR.map(f => {
            const x = cc.c.valores[f.k], comp = comparable(f, dif), hay = Number.isFinite(x), esMej = comp && hay && mej[f.k] != null && x === mej[f.k], av = hay ? avisoCelda(f, dif) : null
            return <tr key={f.k} data-fila={f.k}><td style={{ ...celda, color: B.texto }}>{f.t}</td>
              <td data-valor={f.k} data-comparable={comp ? 'si' : 'no'} data-mejor={esMej ? 'si' : undefined} data-aviso={av ? 'si' : undefined} title={av || undefined}
                style={{ ...celda, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: !comp && hay ? B.apagado : colorCifra(f.k, x) || B.texto, fontWeight: esMej ? 700 : 400 }}>
                {av && <span style={{ color: v('amarillo'), cursor: 'help' }}>⚠ </span>}{hay ? valorCifra(f.k, x) : '—'}{esMej && <span style={{ color: v('amarillo') }}> ★</span>}</td></tr>
          })}
          {refsVis.length > 0 && <tr><td colSpan={2} style={{ ...celda, color: B.secundario, fontSize: 12, borderTop: `1px solid ${B.borde}` }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>Sin estrategia, con tu mismo dinero y periodo<Ayuda texto={AYUDA_COMPARAR.refs} etiqueta="Sin estrategia"/></span></td></tr>}
          {refsVis.map(rf => { const b = cc.c.refs[rf.id]; if (!b) return null; const gana = cc.c.valores.twr >= b.twr
            return <tr key={rf.id} data-ref-fila={rf.id} title={textoRef(rf, p.plan, b, cc.c.valores.twr)} style={{ cursor: 'help' }}><td style={{ ...celda, color: B.texto }}>CAGR {rf.nombre}</td>
              <td style={{ ...celda, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: B.texto }}>{pct(b.twr)} <span data-puntos={rf.id} style={{ fontSize: 12, color: gana ? v('verde') : v('rojo') }}>({puntosFrente(cc.c.valores.twr, b.twr)})</span></td></tr> })}
        </tbody></table>}
        <div style={{ flex: 1 }}/>
        {pr && <div data-en-listas={pr.clave} style={{ padding: '6px 12px', fontSize: 12, color: pr.clave === 'usa' ? v('verde') : pr.clave === 'desc' ? v('rojo') : B.apagado }}>Estrategia: {pr.texto}</div>}
      </div>
    )
  }

  return (
    <div data-comparar data-tema={tema} style={{ ...varsTema(tema), colorScheme: tema === 'claro' ? 'light' : 'dark', background: B.fondo, color: B.texto, fontFamily: B.letra, fontSize: B.base, borderRadius: B.radioTarjeta, padding: 14, border: `1px solid ${B.borde}` }}>
      <style>{`${CSS_TABLA} [data-comparar] [data-tabla] tbody tr:hover td{background:var(--sc-hover)} [data-comparar] [data-tarjeta-plan] tbody tr:hover td{background:var(--sc-hover)}`}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <span style={{ fontSize: 18, fontWeight: 700, color: B.titulo, display: 'inline-flex', alignItems: 'center', gap: 2 }}>Comparar planes<Ayuda texto={AYUDA_COMPARAR.pantalla} etiqueta="Comparar planes"/></span>
        <span style={{ flex: 1 }}/>
        <button type="button" data-boton="volver-plan" onClick={onVolver} style={btn(false)}>← Volver al plan</button>
      </div>
      {planes.length < 2 ? <div data-sin-planes style={{ color: B.secundario }}>{TEXTO_SIN_PLANES}</div> : <>
        <div data-elegir style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ color: B.secundario, fontSize: 13 }}>Planes (hasta {MAX_COMPARAR}):</span>
          {planes.map(p => { const on = elegidos.some(x => mismoId(x, p.id)), lleno = !on && elegidos.length >= MAX_COMPARAR
            return <Ficha key={p.id} on={on} color={colorDe(p.id)} texto={p.nombre} data={{ 'data-elige-plan': p.id }} titulo={lleno ? `Como mucho ${MAX_COMPARAR}: quita uno antes` : on && elegidos.length === 1 ? 'Al menos uno' : p.copia ? TITULO_COPIA : undefined} onClick={() => onElegir?.(p.id)}/> })}
          <span aria-hidden="true" style={{ width: 1, height: 20, background: B.borde, margin: '0 4px' }}/>
          <span style={{ color: B.secundario, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 2 }}>Sin estrategia:<Ayuda texto={AYUDA_COMPARAR.refs} etiqueta="Sin estrategia"/></span>
          {REFS_COMPARAR.map(r => <Ficha key={r.id} on={refs.includes(r.id)} color={col[r.id]} texto={r.nombre} data={{ 'data-elige-ref': r.id }} onClick={() => onRef?.(r.id)}/>)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, color: B.titulo, fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 2 }}>Cifras de cada plan{enTabla && <Ayuda texto={AYUDA_TABLA} etiqueta="La vista «Tabla»"/>}</span>
          <span role="group" aria-label="Cómo se ven las cifras" style={{ display: 'inline-flex', gap: 4 }}>
            <button type="button" data-vista="tabla" aria-pressed={enTabla} onClick={() => onVista?.('tabla')} style={btn(enTabla)}>Tabla</button>
            <button type="button" data-vista="tarjetas" aria-pressed={!enTabla} onClick={() => onVista?.('tarjetas')} style={btn(!enTabla)}>Tarjetas</button></span>
          {enTabla ? desplegables.length > 0 && <button type="button" data-boton="expandir-todo" onClick={() => setAbiertas(todasAbiertas ? [] : desplegables)} style={{ ...btn(false), color: v('enlace') }}>{todasAbiertas ? 'Plegar todo ▲' : 'Expandir todo ▼'}</button>
          : <button type="button" data-boton="plegar" aria-expanded={!plegado} title={plegado ? 'Ver todas las cifras de cada plan' : 'Dejar cada plan en una línea para que el gráfico tenga más sitio'} onClick={() => onPlegar?.(!plegado)} style={{ ...btn(false), color: v('enlace') }}>{plegado ? 'Mostrar todas las cifras ▼' : 'Ocultar ▲'}</button>}
        </div>
        {enTabla ? vistaTabla() : plegado ? resumen() : <div data-tarjetas style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10, marginBottom: 12 }}>{elegidas.map(tarjeta)}</div>}
        <div data-tarjeta="grafico-comparar" style={{ ...S.tarjeta, marginBottom: 12 }}>
          <div style={{ background: v('cabecera'), padding: '8px 14px', fontWeight: 700, color: B.titulo, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>Plan a plan<Ayuda texto={AYUDA_COMPARAR.grafico} etiqueta="Plan a plan"/></span>
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 4, fontWeight: 400, flexWrap: 'wrap' }}>
              <button type="button" data-modo="crec" aria-pressed={m === 'crec'} onClick={() => onModo?.('crec')} style={btn(m === 'crec')}>Crecimiento de 100 €</button>
              <button type="button" data-modo="eur" aria-pressed={m === 'eur'} onClick={() => onModo?.('eur')} style={btn(m === 'eur')}>Tu dinero en €</button>
              <span aria-hidden="true" style={{ width: 1, background: B.borde, margin: '0 4px' }}/>
              <button type="button" data-escala="log" aria-pressed={log} onClick={() => onLog?.(true)} style={btn(log)}>Log</button>
              <button type="button" data-escala="normal" aria-pressed={!log} onClick={() => onLog?.(false)} style={btn(!log)}>Normal</button>
            </span>
          </div>
          <div data-nota-grafico style={{ fontSize: 12, color: m === 'eur' && refsFuera ? v('amarillo') : B.secundario, padding: '6px 14px 0' }}>{m === 'crec' ? notaCrecimiento(calculados, dif) : refsFuera || (!dif.dinero || !dif.periodo) ? NOTA_EUROS_FUERA : 'Todos meten el mismo dinero en el mismo periodo: las líneas se comparan.'}</div>
          <div style={{ padding: '6px 10px' }}>{lineas.length ? <Grafico lineas={lineas} log={log} alto={plegado || enTabla ? 470 : 330}/> : <div style={{ color: B.secundario, padding: 8 }}>Calculando…</div>}</div>
        </div>
        <div data-tarjeta="anios-comparar" style={S.tarjeta}>
          <div style={{ background: v('cabecera'), padding: '8px 14px', fontWeight: 700, color: B.titulo, display: 'flex', alignItems: 'center', gap: 2 }}>Año a año · rentabilidad del año<Ayuda texto={AYUDA_COMPARAR.anios} etiqueta="Año a año"/></div>
          <div style={{ overflowX: 'auto' }}><table data-tabla="anios-comparar" style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
            <thead><tr><th style={{ ...celda, textAlign: 'left', color: B.secundario, background: v('cabecera'), fontSize: 12 }}>Año</th>{tabla.cols.map(c => <th key={c.id} style={{ ...celda, textAlign: 'right', background: v('cabecera'), fontSize: 12, color: c.color, opacity: c.ref ? 0.8 : 1 }}>{c.nombre}</th>)}</tr></thead>
            <tbody>{tabla.filas.map(f => { const xs = f.valores.filter((x, i) => !tabla.cols[i].ref && Number.isFinite(x)), mx = xs.length > 1 ? Math.max(...xs) : null
              return <tr key={f.anio} data-anio={f.anio}><td style={celda}>{f.anio}</td>{f.valores.map((x, i) => <td key={tabla.cols[i].id} style={{ ...celda, textAlign: 'right', fontVariantNumeric: 'tabular-nums', opacity: tabla.cols[i].ref ? 0.8 : 1,
                color: Number.isFinite(x) ? (x >= 0 ? v('verde') : v('rojo')) : B.apagado, fontWeight: !tabla.cols[i].ref && x != null && x === mx ? 700 : 400 }}>{Number.isFinite(x) ? pct(x, 1) : '—'}</td>)}</tr> })}</tbody>
          </table></div>
        </div>
      </>}
    </div>
  )
}
