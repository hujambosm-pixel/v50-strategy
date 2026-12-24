// components/RecuadroValor.js — el recuadro que sale al dejar quieto el ratón sobre un valor de la Watchlist (docs/builder.md §434; boceto
// bocetos/recuadro-watchlist.html, opción B): el precio del último año, las ventas y el beneficio de 5 años y lo que dicen los analistas.
// Lo maneja quien pinta la lista con `mando.current.entra(valor, elemento)` y `.sale()`: así, pasar el ratón no vuelve a pintar toda la app.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ctxConSesion } from '../lib/supabase'
import { deColumnasBd } from '../lib/cachePrecios'
import { analistasDe, cuentasDe, precioDe, ritmoDe } from '../lib/recuadroValor'

export const ESPERA_MS = 250
const VALE_MS = 30 * 60000, ANCHO = 480, ANCHO_CORTO = 340, ALTO = 430
const LETRA = "system-ui,-apple-system,'Segoe UI',sans-serif", G = '#a8bfd4', VE = '#2fd08d', RO = '#ff6078', AM = '#ffcf5c', AZ = '#5aa9ff', LI = '#24344a'
const nu = (x, d = 1) => x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−')
const pc = (x, d = 0) => `${x > 0 ? '+' : ''}${nu(x, d)} %`
const color = (x) => x >= 0 ? VE : RO
const MONEDA = { USD: '$', EUR: '€' }, mon = (m) => MONEDA[m] || m || ''
const precio = (x) => nu(x, x < 1 ? 4 : x >= 10000 ? 0 : 2)
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const MEMORIA = new Map()   // símbolo → { t, precio, empresa: { nombre, cuentas }, analistas }
export const olvidaRecuadros = () => MEMORIA.clear()
const jsonDe = async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() }
export const leeDeVerdad = {
  async precio(s) {
    const c = ctxConSesion(), d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - 5)
    return deColumnasBd(await jsonDe(await c.fetch(`${c.url}/rest/v1/rpc/leer_velas?p_simbolo=${encodeURIComponent(s)}&p_desde=${d.toISOString().slice(0, 10)}`, { headers: c.headers })))
  },
  async empresa(s) {
    const c = ctxConSesion(), pide = async (x) => jsonDe(await c.fetch(`${c.url}/rest/v1/${x}`, { headers: c.headers }))
    const [e] = await pide(`screener_empresas?simbolo=eq.${encodeURIComponent(s)}&select=cik,nombre`)
    return { nombre: e?.nombre || null, filas: e?.cik ? await pide(`screener_cuentas?cik=eq.${e.cik}&concepto=in.(ventas,beneficio_neto)&fin=gte.${new Date().getUTCFullYear() - 8}-01-01&select=concepto,periodo,fin,valor,unidad,etiqueta&order=fin.asc`) : [] }
  },
  async analistas(s) { return jsonDe(await fetch(`/api/fundamentales?symbol=${encodeURIComponent(s)}`)) },
}

function GraficoPrecio({ p, w }) {
  const h = 116, pie = 18, ys = p.puntos.flatMap(x => x.m ? [x.c, x.m] : [x.c]), mn = Math.min(...ys), mx = Math.max(...ys), der = w - 58, n = p.puntos.length
  const x = (i) => i / (n - 1) * der, y = (v) => 5 + (1 - (v - mn) / (mx - mn || 1)) * (h - pie - 9), c = color(p.variacion)
  const linea = (k) => p.puntos.map((q, i) => q[k] ? `${x(i).toFixed(1)},${y(q[k]).toFixed(1)}` : null).filter(Boolean).join(' ')
  const marcas = p.puntos.map((q, i) => ({ i, m: +q.f.slice(5, 7) - 1, nuevo: i > 0 && q.f.slice(0, 7) !== p.puntos[i - 1].f.slice(0, 7) })).filter(q => q.nuevo && q.m % 3 === 0 && x(q.i) > 10 && x(q.i) < der - 10)
  return (
    <svg data-recuadro-precio viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ display: 'block' }}>
      {marcas.map(q => <g key={q.i}><line x1={x(q.i)} x2={x(q.i)} y1="3" y2={h - pie} stroke={LI} /><text x={x(q.i)} y={h - 4} textAnchor="middle" fontSize="11" fill={G}>{MESES[q.m]}</text></g>)}
      <polygon points={`0,${h - pie} ${linea('c')} ${der},${h - pie}`} fill={c} opacity="0.12" />
      <polyline points={linea('m')} fill="none" stroke={AM} strokeWidth="1.3" strokeDasharray="4 3" />
      <polyline points={linea('c')} fill="none" stroke={c} strokeWidth="1.8" />
      <text x={der + 5} y={y(p.ultimo) + 4} fontSize="12" fontWeight="600" fill="var(--text)">{precio(p.ultimo)}</text>
    </svg>
  )
}

function Barras({ c, tinta, escala, w }) {
  const h = 116, X = c.barras, mx = Math.max(0, ...X.map(b => b.v)), mn = Math.min(0, ...X.map(b => b.v)), ab = mn < 0 ? 14 : 0
  const y = (v) => 15 + (mx - v) / (mx - mn || 1) * (h - 33 - ab), bw = w / X.length
  const cifra = (v) => { const a = Math.abs(v) / escala; return nu(v / escala, a >= 100 ? 0 : a >= 1 || a === 0 ? 1 : 2) }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ display: 'block' }}>
      {X.map((b, i) => { const a = y(Math.max(0, b.v)), z = y(Math.min(0, b.v)), cx = i * bw + bw / 2
        return <g key={b.t} data-barra={b.t}>
          <rect x={i * bw + 3} y={a} width={bw - 6} height={Math.max(1, z - a)} rx="1.5" fill={b.v < 0 ? RO : tinta} opacity={b.doce ? 0.5 : 1} />
          <text x={cx} y={b.v < 0 ? z + 12 : a - 4} textAnchor="middle" fontSize="11" fill="var(--text)">{cifra(b.v)}</text>
          <text x={cx} y={h - 3} textAnchor="middle" fontSize="11" fill={G}>{b.t}</text>
        </g> })}
      {mn < 0 && <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke={G} strokeWidth="0.7" />}
    </svg>
  )
}

const Titulo = ({ t, children }) => <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, margin: '9px 0 3px', fontSize: 13 }}><b style={{ fontWeight: 600 }}>{t}</b><span style={{ color: G }}>{children}</span></div>
const Ritmo = ({ c }) => { const r = ritmoDe(c); return r ? <span style={{ color: r.sube ? VE : RO }}>{r.texto || `${pc(r.pct)} al año`}</span> : null }

export default function RecuadroValor({ mando, lee = leeDeVerdad, espera = ESPERA_MS }) {
  const [v, setV] = useState(null), [d, setD] = useState({}), reloj = useRef(null), turno = useRef(0)
  useEffect(() => {
    const sale = () => { clearTimeout(reloj.current); turno.current++; setV(null) }
    const abre = (valor, el) => {
      const s = (valor.symbol || '').toUpperCase(), r = el?.getBoundingClientRect?.() || { right: 0, top: 0 }, yo = ++turno.current
      const previa = MEMORIA.get(s), m = previa && Date.now() - previa.t < VALE_MS ? previa : { t: Date.now() }
      MEMORIA.set(s, m); setD({ ...m }); setV({ s, nombre: valor.name || '', x: r.right + 8, y: r.top })
      const pide = (k, prepara) => { if (k in m) return; lee[k](s).then(prepara, () => undefined).then(x => { if (x !== undefined) m[k] = x; if (turno.current === yo) setD(a => ({ ...a, [k]: x ?? null })) }) }   // un fallo no se guarda: se vuelve a pedir la próxima vez
      pide('precio', precioDe)
      pide('empresa', ({ nombre, filas: f }) => { const ventas = cuentasDe(f, 'ventas'), beneficio = cuentasDe(f, 'beneficio_neto'); return { nombre, cuentas: ventas || beneficio ? { ventas, beneficio } : null } })
      pide('analistas', analistasDe)
    }
    const entra = (valor, el) => { clearTimeout(reloj.current); reloj.current = setTimeout(() => abre(valor, el), espera) }
    mando.current = { entra, sale }
    window.addEventListener?.('scroll', sale, true)
    return () => { clearTimeout(reloj.current); window.removeEventListener?.('scroll', sale, true); mando.current = null }
  }, [mando, lee, espera])
  if (!v) return null
  const { precio: p, analistas: a } = d, c = d.empresa?.cuentas
  const w = c ? ANCHO : ANCHO_CORTO, dentro = w - 30, mitad = (dentro - 18) / 2
  const todas = c ? [c.ventas, c.beneficio].filter(Boolean) : [], tope = Math.max(0, ...todas.flatMap(x => x.barras.map(b => Math.abs(b.v)))), escala = tope >= 1e9 ? 1e9 : 1e6
  const y = Math.max(8, Math.min(v.y, (window.innerHeight || 800) - ALTO - 8)), x = Math.min(v.x, (window.innerWidth || 1200) - w - 8)
  return createPortal(
    <div data-recuadro={v.s} style={{ position: 'fixed', left: x, top: y, width: w, boxSizing: 'border-box', padding: '11px 14px 12px', zIndex: 4000, pointerEvents: 'none', fontFamily: LETRA, fontSize: 13, color: 'var(--text)', background: '#0f1722', border: `1px solid ${LI}`, borderRadius: 8, boxShadow: '0 8px 26px rgba(0,0,0,0.55)' }}>
      <div style={{ display: 'flex', gap: 9, alignItems: 'baseline' }}><b style={{ fontSize: 15 }}>{v.s}</b><span style={{ color: G, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.nombre && v.nombre !== v.s ? v.nombre : d.empresa?.nombre || ''}</span></div>
      <Titulo t="Precio">{p && <><span style={{ color: color(p.variacion) }}>{pc(p.variacion)}</span> {p.entero ? 'en 1 año' : `desde el ${p.puntos[0].f.split('-').reverse().join('/')}`} · <span style={{ color: AM }}>EMA 200</span></>}</Titulo>
      {p ? <GraficoPrecio p={p} w={dentro} /> : <div style={{ height: 116, color: G }}>{p === undefined ? 'Cargando…' : 'Sin precios guardados'}</div>}
      {c && <><div style={{ display: 'flex', gap: 18 }}>
        {[['Ventas', c.ventas, AZ], ['Beneficio', c.beneficio, VE]].map(([t, z, tinta]) => <div key={t} data-recuadro-cuentas={t} style={{ width: mitad }}>
          <Titulo t={t}><Ritmo c={z} /></Titulo>{z ? <Barras c={z} tinta={tinta} escala={escala} w={mitad} /> : <span style={{ color: G }}>Sin dato</span>}</div>)}
      </div><div style={{ color: G, fontSize: 12, marginTop: 5 }}>En {escala === 1e9 ? 'miles de millones' : 'millones'} de {mon(todas[0].unidad)}{todas.some(t => t.barras.some(b => b.doce)) ? ' · 12 m = últimos 12 meses' : ''}</div>{c.ventas?.dudosa && <div data-recuadro-dudosa style={{ color: AM, fontSize: 12, marginTop: 3 }}>⚠ Las ventas de algún año pueden estar incompletas</div>}</>}
      {a && <div data-recuadro-analistas style={{ marginTop: 9, paddingTop: 8, borderTop: `1px solid ${LI}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontWeight: 600 }}>{a.n ? `${a.n} ${a.n === 1 ? 'analista' : 'analistas'}` : 'Analistas'}</b>{a.consenso && <b style={{ color: a.tono === 'sube' ? VE : a.tono === 'baja' ? RO : AM }}>{a.consenso}</b>}</div>
        <div style={{ color: G, marginTop: 2 }}>Objetivo a 12 meses <b style={{ color: 'var(--text)' }}>{precio(a.objetivo)} {mon(a.moneda)}</b> <b style={{ color: color(a.potencial) }}>{pc(a.potencial)}</b>{a.min != null && a.max != null && <> · de {precio(a.min)} a {precio(a.max)}</>}</div>
      </div>}
    </div>, document.body)
}
