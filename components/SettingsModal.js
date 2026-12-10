import { useState, useRef, useEffect } from 'react'
import { MONO, pctOf, numeroEs, textoEs } from '../lib/utils'
import { comisionesDelRanking } from '../lib/comisiones'
import { condicionesDelRanking } from '../lib/condicionesSimulacion'
import { filtrosDelRanking, tandaDelRanking, diasToleranciaDelRanking } from '../lib/rankingRecalculo'
import FiltrosPanel from './FiltrosPanel'
import { getSupaUrl, getSupaKey } from '../lib/supabase'
import { loadSettings, saveSettingsRemote } from '../lib/settings'
import { textoErrorGroq, GROQ_MODELO } from '../lib/groq'
import Tip from './Tip'

export default function SettingsModal({ onClose, strategies=[], initialTab='integraciones', wlData={} }) {
  const [tab, setTab] = useState(initialTab)
  const [settings, setSettings] = useState(loadSettings)
  const [groqStatus, setGroqStatus] = useState(null) // null | 'testing' | 'ok' | 'err'
  const [groqDetalle, setGroqDetalle] = useState(null) // con 'err': «HTTP 404 · model_not_found: …»
  const [dirty, setDirty] = useState(false)
  // ── Visor de distribución (pestaña Ranking) — bajo demanda, no altera ningún cálculo ──
  const [distrib, setDistrib] = useState(null)   // null = colapsado
  // Plegado de los dos paneles de filtros del ranking. Abiertos: si los has desplegado es
  // porque quieres verlos, y aqui no hay sitio donde se estorben.
  const [fltRankOpen, setFltRankOpen] = useState(true)
  const [fltRankActOpen, setFltRankActOpen] = useState(true)
  // Percentiles reales de las cuatro métricas del score en las DOS poblaciones que ordenan el
  // watchlist: la estrategia ACTIVA de cada activo y su TOP estrategia (~160 filas cada una).
  // Filtrado: se descartan los null y, en cagr, el centinela -99 ("no calculable"),
  // que si no hundiría la mediana y el P10. Cálculo síncrono sobre ~320 valores.
  const calcularDistribucion = () => {
    const METRICAS = [
      ['Win rate',      'winRate',  false],
      ['CAGR',          'cagr',     true],   // true = filtrar el centinela -99
      ['Robustez',      'robustez', false],  // 0-100 por construcción: sin centinelas
      ['Max drawdown',  'maxDD',    false],
    ]
    const pobla = (cual) => METRICAS.map(([label,campo,esCagr])=>{
      const vals = Object.values(wlData||{})
        .map(d => d?.[cual]?.[campo])
        .filter(v => v!=null && !isNaN(v) && (!esCagr || v > -99))   // -99 = centinela
      return { label, n: vals.length,
        p10: vals.length?pctOf(vals,0.1):null,
        p50: vals.length?pctOf(vals,0.5):null,
        p90: vals.length?pctOf(vals,0.9):null }
    })
    const active = pobla('active'), top = pobla('top')
    const nAct = Math.max(...active.map(m=>m.n), 0)
    const nTop = Math.max(...top.map(m=>m.n), 0)
    setDistrib({ active, top, nAct, nTop })
  }

  const upd = (path, val) => {
    setSettings(s => {
      const n = {...s}
      const parts = path.split('.')
      let cur = n
      for (let i=0; i<parts.length-1; i++) { cur[parts[i]] = cur[parts[i]]||{}; cur = cur[parts[i]] }
      cur[parts[parts.length-1]] = val
      return n
    })
    setDirty(true)
  }

  const handleSave = () => { saveSettingsRemote(settings); setDirty(false); onClose() }

  const testGroq = async () => {
    setGroqStatus('testing'); setGroqDetalle(null)
    try {
      const r = await fetch('/api/groq-help', {
        method:'POST',
        headers:{'Content-Type':'application/json','x-groq-key': settings.integrations?.groqKey||''},
        body: JSON.stringify({topic:'EMA Rápida'})
      })
      if (r.ok) { setGroqStatus('ok'); return }
      // El error de Groq viaja en el cuerpo (lib/groq.js: cuerpoErrorGroq); si no, el de la ruta.
      const j = await r.json().catch(() => null)
      setGroqStatus('err'); setGroqDetalle(j?.groq ? textoErrorGroq(j.groq) : `HTTP ${r.status}${j?.error ? `: ${j.error}` : ''}`)
    } catch(e) { setGroqStatus('err'); setGroqDetalle(`sin respuesta: ${e?.message || e}`) }
  }

  const TABS = [
    { id:'integraciones', label:'🔌 Integraciones' },
    { id:'grafico',       label:'📈 Gráfico' },
    { id:'ranking',       label:'🏆 Ranking' },
    { id:'watchlist',     label:'📋 Watchlist' },
    { id:'tradelog_cfg',  label:'📒 TradeLog' },
  ]

  const inp = (val, onChange, opts={}) => (
    <input
      type={opts.type||'text'} value={val||''} onChange={e=>onChange(e.target.value)}
      placeholder={opts.placeholder||''}
      style={{
        background:'#080c14', border:'1px solid #1a2d45', borderRadius:4,
        color:'#e2eaf5', fontFamily:MONO, fontSize:13, padding:'8px 12px',
        width:'100%', boxSizing:'border-box',
        ...(opts.mono ? {letterSpacing:'0.04em'} : {})
      }}
    />
  )

  const row = (label, tip, children) => (
    <div style={{marginBottom:14}}>
      <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:5}}>
        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0',letterSpacing:'0.06em',textTransform:'uppercase'}}>{label}</span>
        {tip&&<span style={{fontFamily:MONO,fontSize:10,color:'var(--text3)'}}>{tip}</span>}
      </div>
      {children}
    </div>
  )

  // Campo de texto con coma decimal, igual que el del panel de condiciones: un
  // <input type="number"> no acepta la coma en todos los navegadores y «0,36» dejaría el campo
  // vacío. El texto a medio escribir es estado suyo; al salir del campo se confirma.
  const CampoComision = ({ valor, alCambiar, dec = 2 }) => {
    const [txt, setTxt] = useState(() => textoEs(valor, dec))
    useEffect(() => { setTxt(textoEs(valor, dec)) }, [valor, dec])
    return (
      <input type="text" inputMode="decimal" value={txt}
        onChange={e => setTxt(e.target.value)}
        onBlur={() => { const n = numeroEs(txt); if (n != null && n >= 0) alCambiar(n); else setTxt(textoEs(valor, dec)) }}
        style={{width:90,background:'#080c14',border:'1px solid #1a2d45',color:'#e2eaf5',
          fontFamily:MONO,fontSize:11,padding:'4px 6px',borderRadius:4,textAlign:'right'}}/>
    )
  }

  const sep = (title) => (
    <div style={{fontFamily:MONO,fontSize:10,color:'#4a6a85',letterSpacing:'0.10em',textTransform:'uppercase',
      borderBottom:'1px solid #1a2d45',paddingBottom:6,marginBottom:14,marginTop:6}}>{title}</div>
  )

  return (
    <div style={{position:'fixed',inset:0,zIndex:900,display:'flex',alignItems:'center',justifyContent:'center',
      background:'rgba(0,0,0,0.65)'}} onClick={onClose}>
      {/* Casi pantalla completa (margen de 2vw/2vh) para que el contenido no se corte por abajo:
          el body se lleva todo el alto sobrante y el scroll queda solo como red de seguridad. */}
      <div onClick={e=>e.stopPropagation()} style={{
        background:'#0a101a', border:'1px solid #1a2d45', borderRadius:10,
        width:'96vw', height:'96vh', display:'flex', flexDirection:'column',
        boxShadow:'0 16px 60px rgba(0,0,0,0.7)', fontFamily:MONO
      }}>

        {/* Header */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',
          padding:'14px 20px 0', borderBottom:'1px solid #0d1520', paddingBottom:0, flexShrink:0}}>
          <div style={{fontSize:16,fontWeight:700,color:'#e2eaf5',letterSpacing:'0.04em'}}>⚙ Configuración</div>
          <button onClick={onClose} style={{background:'none',border:'none',color:'#5a7a95',fontSize:16,cursor:'pointer',padding:'0 4px',lineHeight:1}}>✕</button>
        </div>

        {/* Tabs + acciones (Cancelar/Guardar viven aquí arriba: con el modal a pantalla casi
            completa, un pie fijo quedaba demasiado lejos del contenido que se está editando) */}
        <div style={{display:'flex',alignItems:'center',borderBottom:'1px solid #0d1520',padding:'0 20px',marginTop:0,flexShrink:0}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{
              background:'none', border:'none', borderBottom: tab===t.id ? '2px solid #00d4ff' : '2px solid transparent',
              color: tab===t.id ? '#00d4ff' : '#5a7a95', fontFamily:MONO, fontSize:11, padding:'12px 18px 10px',
              cursor:'pointer', letterSpacing:'0.06em', textTransform:'uppercase', transition:'color .15s'
            }}>{t.label}</button>
          ))}
          <div style={{marginLeft:'auto',display:'flex',gap:8,flexShrink:0,paddingLeft:12}}>
            <button onClick={onClose} style={{padding:'7px 16px',borderRadius:4,border:'1px solid #1a2d45',
              background:'transparent',color:'#7a9bc0',fontFamily:MONO,fontSize:11,cursor:'pointer'}}>
              Cancelar
            </button>
            <button onClick={handleSave} style={{padding:'7px 16px',borderRadius:4,border:'none',
              background: dirty ? '#00d4ff' : '#1a2d45',
              color: dirty ? '#080c14' : '#5a7a95',
              fontFamily:MONO,fontSize:11,fontWeight:700,cursor:'pointer',transition:'all .15s'}}>
              {dirty ? '✓ Guardar' : 'Guardado'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{overflowY:'auto',flex:1,minHeight:0,padding:'12px 16px'}}>

          {/* ── INTEGRACIONES ── */}
          {tab==='integraciones'&&(
            <div>
              {sep('Supabase — Base de datos en la nube')}
              {row('URL del proyecto','(ej: https://xxxx.supabase.co)',
                <input
                  type="text" value={settings.integrations?.supabaseUrl||''} placeholder="https://xxxx.supabase.co"
                  onChange={e=>upd('integrations.supabaseUrl',e.target.value)}
                  style={{width:'100%',background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                    color:'#e2eaf5',fontFamily:MONO,fontSize:12,padding:'6px 10px',letterSpacing:'0.04em'}}
                />
              )}
              {row('Anon Key','(se guarda solo en tu navegador)',
                <input
                  type="password" value={settings.integrations?.supabaseKey||''} placeholder="sb_publishable_..."
                  onChange={e=>upd('integrations.supabaseKey',e.target.value)}
                  style={{width:'100%',background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                    color:'#e2eaf5',fontFamily:MONO,fontSize:12,padding:'6px 10px',letterSpacing:'0.06em'}}
                />
              )}
              <div style={{fontSize:10,color:'var(--text3)',lineHeight:1.6,marginTop:-6,marginBottom:16}}>
                Las credenciales se almacenan únicamente en localStorage de tu navegador. Sin configurar, el tradelog funciona en modo local.
              </div>

              {sep('Groq AI — Tooltips de ayuda')}
              {row('Groq API Key','(se guarda solo en tu navegador)',
                <div style={{display:'flex',gap:8}}>
                  <input
                    type="password" value={settings.integrations?.groqKey||''} placeholder="gsk_..."
                    onChange={e=>upd('integrations.groqKey',e.target.value)}
                    style={{flex:1,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                      color:'#e2eaf5',fontFamily:MONO,fontSize:12,padding:'6px 10px',letterSpacing:'0.06em'}}
                  />
                  <button onClick={testGroq} disabled={groqStatus==='testing'} style={{
                    padding:'6px 12px', borderRadius:4, border:'1px solid #1a2d45',
                    background: groqStatus==='ok'?'rgba(0,229,160,0.12)':groqStatus==='err'?'rgba(255,77,109,0.12)':'rgba(13,21,32,0.9)',
                    color: groqStatus==='ok'?'#00e5a0':groqStatus==='err'?'#ff4d6d':'#7a9bc0',
                    fontFamily:MONO, fontSize:11, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0
                  }}>
                    {groqStatus==='testing'?'⟳ ...' : groqStatus==='ok'?'✓ OK' : groqStatus==='err'?'✗ Error' : 'Probar'}
                  </button>
                </div>
              )}
              {groqStatus==='err'&&groqDetalle&&<div data-prueba="groq-error" style={{fontFamily:MONO,fontSize:10,color:'#ff4d6d',lineHeight:1.5,marginTop:-6,marginBottom:8,wordBreak:'break-word'}}>{groqDetalle}</div>}
              <div style={{fontSize:10,color:'var(--text3)',lineHeight:1.6,marginTop:-6}}>
                Modelo: {GROQ_MODELO}. La clave se almacena únicamente en localStorage de tu navegador. Obtén una clave gratuita en <a href="https://console.groq.com" target="_blank" rel="noreferrer" style={{color:'#4a9fd4'}}>console.groq.com</a>
              </div>

              {sep('Caché de precios')}
              <label style={{display:'flex',alignItems:'center',gap:8,marginBottom:8,cursor:'pointer'}}>
                <input type="checkbox"
                  checked={settings.precios?.usarCache===true}
                  onChange={e=>upd('precios.usarCache',e.target.checked)}
                  style={{accentColor:'#00d4ff',width:13,height:13}}/>
                <span style={{fontSize:11,color:'#cce0f5'}}>Usar caché de precios</span>
              </label>
              <div style={{fontSize:10,color:'var(--text3)',lineHeight:1.6}}>
                Los backtests, el multiactivo, el panel del activo y el ranking leen las velas diarias ya cerradas
                de la caché de Supabase y solo piden a Yahoo las últimas, la vela en curso y lo que falte. Los
                resultados son los mismos. Si la caché falla o tarda más de 2 segundos, se descarga de Yahoo como
                siempre. Apagada por defecto.
              </div>
            </div>
          )}


          {/* ── GRÁFICO ── */}
          {tab==='grafico'&&(
            <div>
              {/* NO HAY «Colores de velas». Se configuraban y no pintaban nada: las velas las
                  dibujan CandleChart.js y BacktestCharts.js con `#00e5a0` y `#ff4d6d` escritos
                  a mano, sin leer los ajustes. Igual que «Auto-ajustar al cargar» y «Calidad de
                  curvas equity», que tambien estaban aqui. Lo que quede guardado en
                  user_settings o en localStorage se ignora: nadie lo lee. */}
              {/* «Capital por defecto» y «Comisiones por defecto» se han ido: el capital, el
                  periodo y las comisiones se configuran en el panel «Condiciones simulación» de
                  cada pantalla, que es donde se usan, y alli se recuerdan. Lo que hubiera guardado
                  en esos dos ajustes se sigue leyendo como valor inicial la primera vez: ver
                  condicionesGuardadas en lib/condicionesSimulacion.js. */}
              {sep('Estrategia por defecto')}
              <div style={{marginBottom:16}}>
                <div style={{fontSize:10,color:'#5a7a95',marginBottom:8,lineHeight:1.6}}>
                  La estrategia seleccionada se cargará automáticamente al abrir la app.
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <select value={settings.defaultStrategyId||''} onChange={e=>upd('defaultStrategyId',e.target.value||null)}
                    style={{flex:1,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                      color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'6px 8px'}}>
                    <option value="">Sin estrategia por defecto</option>
                    {strategies.map(s=>(
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  {settings.defaultStrategyId&&<span style={{fontFamily:MONO,fontSize:9,color:'#00e5a0'}}>✓</span>}
                </div>
              </div>

              {sep('Vista por defecto — Tabla resumen')}
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12}}>
                <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>Layout inicial tabla resumen</span>
                <select value={settings.ui?.defaultMetricsLayout??'multi'} onChange={e=>upd('ui.defaultMetricsLayout',e.target.value)}
                  style={{background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                    color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'4px 8px'}}>
                  <option value="grid">Grid</option>
                  <option value="panel">Panel simple</option>
                  <option value="multi">Panel vista multi-columna</option>
                </select>
              </div>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:16}}>
                <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>Etiquetas trades por defecto</span>
                <select value={String(settings.ui?.defaultLabelMode??0)} onChange={e=>upd('ui.defaultLabelMode',Number(e.target.value))}
                  style={{background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                    color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'4px 8px'}}>
                  <option value="0">Sin etiquetas</option>
                  <option value="1">Solo porcentaje</option>
                  <option value="2">% + € + días</option>
                </select>
              </div>

              {sep('Vista reciente (botón ⊡ / ⊞)')}
              <div style={{marginBottom:16}}>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4}}>
                  <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>Meses de historia (vista reciente)</span>
                  <span style={{fontFamily:MONO,fontSize:12,fontWeight:700,color:'#00d4ff',minWidth:28,textAlign:'right'}}>{settings.chart?.recentMonths??3}m</span>
                  <input type="range" min={1} max={24} value={settings.chart?.recentMonths??3}
                    onChange={e=>upd('chart.recentMonths',Number(e.target.value))}
                    style={{width:100,accentColor:'#00d4ff'}}/>
                </div>
                <div style={{fontFamily:MONO,fontSize:9,color:'var(--text3)',lineHeight:1.5}}>
                  El botón ⊡ muestra los últimos N meses. ⊞ muestra todo el periodo del backtest.
                </div>
              </div>
            </div>
          )}

          {/* ── WATCHLIST ── */}
          {tab==='watchlist'&&(
            <div>
              {sep('Filtros visibles en la Watchlist')}
              <div style={{fontSize:10,color:'#5a7a95',lineHeight:1.6,marginBottom:14}}>
                Elige qué filtros aparecen en la barra de la Watchlist. Los que desactives quedan ocultos
                pero siguen funcionando si los activas programáticamente.
              </div>
              {[
                ['watchlist.showFilterLista',    'Filtro por Lista',           true,  'Desplegable para filtrar por nombre de lista (General, Acciones, Índices…)'],
                ['watchlist.showFilterSearch',   'Buscador',                   true,  'Caja de búsqueda de símbolo o nombre de activo'],
                ['watchlist.showFilterFavorites','Solo Favoritos',             true,  'Toggle ★ para mostrar únicamente favoritos'],
                ['watchlist.showFilterAlarms',   'Filtro por Alarma activa',   true,  'Desplegable para filtrar activos que tienen una alarma específica activa'],
              ].map(([key,label,def,hint])=>(
                <div key={key} style={{marginBottom:12}}>
                  <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>
                    <input type="checkbox"
                      checked={settings[key.split('.')[0]]?.[key.split('.')[1]]??def}
                      onChange={e=>upd(key,e.target.checked)}
                      style={{accentColor:'#00d4ff',width:13,height:13}}/>
                    <span style={{fontFamily:MONO,fontSize:11,color:'#cce0f5',fontWeight:600}}>{label}</span>
                  </label>
                  <div style={{fontFamily:MONO,fontSize:9,color:'var(--text3)',lineHeight:1.5,marginLeft:21,marginTop:2}}>{hint}</div>
                </div>
              ))}
              {sep('Apariencia')}
              {[
                ['watchlist.showRankBadge',  'Mostrar badge de ranking (🥇#2…)', true],
                ['watchlist.showListBadge',  'Mostrar etiqueta de lista en cada activo', true],
              ].map(([key,label,def])=>(
                <label key={key} style={{display:'flex',alignItems:'center',gap:8,marginBottom:8,cursor:'pointer'}}>
                  <input type="checkbox"
                    checked={settings[key.split('.')[0]]?.[key.split('.')[1]]??def}
                    onChange={e=>upd(key,e.target.checked)}
                    style={{accentColor:'#00d4ff',width:13,height:13}}/>
                  <span style={{fontSize:11,color:'#cce0f5'}}>{label}</span>
                </label>
              ))}

            </div>
          )}

          {/* ── TEMA ── */}

          {/* ── RANKING ── */}
          {tab==='ranking'&&(
            <div>
              {/* ── Bloque informativo ── */}
              <div style={{background:'#0f1f2e',borderLeft:'3px solid #06b6d4',borderRadius:'0 4px 4px 0',
                padding:'8px 12px',fontSize:12,color:'#94a3b8',marginBottom:10,lineHeight:1.55}}>
                <div style={{fontWeight:700,color:'#22d3ee',marginBottom:6}}>ℹ️ Cómo se usan estos pesos</div>
                <div style={{marginBottom:4}}>
                  <span style={{color:'#e2e8f0',fontWeight:600}}>Score por métricas:</span>{' '}
                  usa solo el bloque <em>Métricas históricas</em>. Se guarda en Supabase y es uno de los criterios por los que puedes ordenar el Watchlist.
                  Ojo: la <em>Top estrategia</em> de cada activo NO la decide este score, sino el <b style={{color:'#cce0f5'}}>CAGR más alto</b> entre todas las estrategias habilitadas.
                </div>
                <div>
                  <span style={{color:'#e2e8f0',fontWeight:600}}>Score por métricas + señales:</span>{' '}
                  combina ambos bloques. Se calcula en la fase 3/3 del botón <b style={{color:'#cce0f5'}}>↻ Actualizar</b> de Mantenimiento Watchlist (o solo, cada 24 h — ver abajo),
                  sirve para ordenar el Watchlist y prioriza entradas en el modo <em>Capital Concentrado</em> del backtesting multiactivo.
                </div>
              </div>
              {/* ── Dos columnas ── */}
              {/* minmax(0,1fr) + minWidth:0 — sin esto los ítems del grid no encogen por debajo de su
                  contenido mínimo (sliders + etiquetas) y desbordan, cortando los títulos. */}
              <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:12,marginTop:10}}>

                {/* Columna izquierda — Métricas de mercado */}
                <div style={{minWidth:0,background:'rgba(59,130,246,0.06)',border:'0.5px solid rgba(59,130,246,0.22)',borderRadius:8,padding:'10px 12px'}}>
                  <div title="Estas métricas usan datos de precios actuales. Alimentan el Score mét.+señales, que es una columna ordenable de la tabla y dos de los cuatro modos de ordenación del Watchlist, y prioriza slots en el modo Capital Concentrado del backtesting multiactivo. NO intervienen en la elección de la Top Estrategia de cada activo (esa se decide por CAGR)."
                    style={{fontFamily:MONO,fontSize:12,fontWeight:700,color:'#3b82f6',marginBottom:8,letterSpacing:'0.04em',cursor:'help',textDecoration:'underline dotted',textDecorationColor:'rgba(59,130,246,0.4)'}}>Métricas de mercado actuales<span style={{marginLeft:6,fontSize:11,color:'#5a7a95',textDecoration:'none'}}>ⓘ</span></div>
                  {/* Peso global del bloque */}
                  {(()=>{const wm=settings.ranking?.rankingWeightMercado??20; return(
                    <div style={{display:'flex',alignItems:'center',gap:8,paddingBottom:8,marginBottom:10,borderBottom:'1px solid rgba(59,130,246,0.2)'}}>
                      <span title="Porcentaje de peso del bloque de métricas de mercado en el score COMPLETO. Solo afecta a la priorización de slots en Capital Concentrado." style={{fontFamily:MONO,fontSize:11,color:'#88b4d8',flex:1,cursor:'help',textDecoration:'underline dotted',textDecorationColor:'rgba(59,130,246,0.4)'}}>Peso del bloque</span>
                      <span style={{fontFamily:MONO,fontSize:11,fontWeight:700,color:'#3b82f6',minWidth:30,textAlign:'right'}}>{wm}%</span>
                      <input type="range" min={0} max={100} step={5} value={wm}
                        onChange={e=>upd('ranking.rankingWeightMercado',Number(e.target.value))}
                        style={{width:70,accentColor:'#3b82f6'}}/>
                    </div>
                  )})()}

                  {/* Momentum */}
                  <div style={{marginBottom:8}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                      <span style={{fontSize:13,fontWeight:500,color:'#d0e8fa',flex:1}}>Momentum</span>
                      <span style={{fontFamily:MONO,fontSize:11,fontWeight:700,color:'#3b82f6',minWidth:30,textAlign:'right'}}>{settings.ranking?.rankingMomentumPct??33}%</span>
                      <input type="range" min={0} max={100} step={5} value={settings.ranking?.rankingMomentumPct??33}
                        onChange={e=>upd('ranking.rankingMomentumPct',Number(e.target.value))}
                        style={{width:64,accentColor:'#3b82f6'}}/>
                    </div>
                    <div style={{fontSize:12,color:'#7a9bc0',lineHeight:1.5,marginBottom:7}}>% de subida del activo en las últimas N velas (en semanal, N semanas)</div>
                    <div style={{display:'flex',alignItems:'center',gap:8}}>
                      <span style={{fontFamily:MONO,fontSize:11,color:'#5a7a95'}}>N velas:</span>
                      <input type="number" min={5} max={120} value={settings.ranking?.rankingMomentumN??20}
                        onChange={e=>upd('ranking.rankingMomentumN',Math.max(5,Math.min(120,Number(e.target.value)||20)))}
                        style={{width:60,background:'#080c14',border:'1px solid #1a2d45',borderRadius:3,
                          color:'#cce0f5',fontFamily:MONO,fontSize:11,padding:'3px 6px',textAlign:'center'}}/>
                    </div>
                  </div>

                  {/* Fuerza relativa vs SP500 */}
                  <div style={{marginBottom:8}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                      <span style={{fontSize:13,fontWeight:500,color:'#d0e8fa',flex:1}}>Fuerza relativa vs SP500</span>
                      <span style={{fontFamily:MONO,fontSize:11,fontWeight:700,color:'#3b82f6',minWidth:30,textAlign:'right'}}>{settings.ranking?.rankingFRPct??33}%</span>
                      <input type="range" min={0} max={100} step={5} value={settings.ranking?.rankingFRPct??33}
                        onChange={e=>upd('ranking.rankingFRPct',Number(e.target.value))}
                        style={{width:64,accentColor:'#3b82f6'}}/>
                    </div>
                    <div style={{fontSize:12,color:'#7a9bc0',lineHeight:1.5}}>Rendimiento del activo menos el del SP500.</div>
                    <div style={{fontSize:11,color:'#5a7a95',lineHeight:1.4,marginTop:5}}>Ventana fija, no configurable: <span style={{color:'#9fb8d0'}}>63 velas en diario</span> y <span style={{color:'#9fb8d0'}}>13 en semanal</span> (~3 meses en ambos). El score de <b>estrategia activa</b> la mide en el timeframe de esa estrategia; el de <b>top estrategia</b>, en el de la top de cada activo.</div>
                  </div>

                  {/* Proximidad máximo 52 semanas */}
                  <div style={{marginBottom:8}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                      <span style={{fontSize:13,fontWeight:500,color:'#d0e8fa',flex:1}}>Proximidad máximo 52s</span>
                      <span style={{fontFamily:MONO,fontSize:11,fontWeight:700,color:'#3b82f6',minWidth:30,textAlign:'right'}}>{settings.ranking?.rankingMax52Pct??34}%</span>
                      <input type="range" min={0} max={100} step={5} value={settings.ranking?.rankingMax52Pct??34}
                        onChange={e=>upd('ranking.rankingMax52Pct',Number(e.target.value))}
                        style={{width:64,accentColor:'#3b82f6'}}/>
                    </div>
                    <div style={{fontSize:12,color:'#7a9bc0',lineHeight:1.5}}>Precio actual respecto al máximo de las últimas 252 velas</div>
                  </div>

                  {/* Total bloque mercado */}
                  {(()=>{
                    const total=(settings.ranking?.rankingMomentumPct??33)+(settings.ranking?.rankingFRPct??33)+(settings.ranking?.rankingMax52Pct??34)
                    const ok=total===100
                    return(
                      <div style={{display:'flex',alignItems:'center',gap:6,padding:'5px 10px',borderRadius:4,
                        background:ok?'rgba(59,130,246,0.08)':'rgba(255,209,102,0.08)',
                        border:`1px solid ${ok?'rgba(59,130,246,0.25)':'rgba(255,209,102,0.4)'}`}}>
                        <span style={{fontFamily:MONO,fontSize:10,fontWeight:700,color:ok?'#3b82f6':'#ffd166'}}>
                          {ok?`✓ Total: ${total}%`:`⚠ Total: ${total}%`}
                        </span>
                      </div>
                    )
                  })()}
                </div>

                {/* Columna derecha — Métricas históricas */}
                <div style={{minWidth:0,background:'rgba(34,211,238,0.05)',border:'0.5px solid rgba(34,211,238,0.18)',borderRadius:8,padding:'10px 12px'}}>
                  <div title="Estas métricas evalúan el rendimiento pasado de la estrategia con cada activo. Se aplican tanto al score de estrategia activa como al de top estrategia. Se usan para el ranking del Watchlist, para determinar la Top Estrategia de cada activo, y también (combinadas con las de mercado) para la priorización de slots en Capital Concentrado. CÓMO SE PUNTÚAN: con umbrales ABSOLUTOS que defines tú (suelo = 0 puntos, techo = 100 puntos, proporcional en medio). Antes se comparaba cada activo contra el resto de la watchlist, así que su score cambiaba al añadir o quitar activos; ahora un mismo valor da siempre los mismos puntos. Para calibrar los umbrales usa el visor 'Distribución real de tus métricas', más abajo: te da la mediana y el rango habitual de cada métrica en tu propia cartera."
                    style={{fontFamily:MONO,fontSize:12,fontWeight:700,color:'#22d3ee',marginBottom:8,letterSpacing:'0.04em',cursor:'help',textDecoration:'underline dotted',textDecorationColor:'rgba(34,211,238,0.4)'}}>Métricas históricas de estrategia<span style={{marginLeft:6,fontSize:11,color:'#5a7a95',textDecoration:'none'}}>ⓘ</span></div>
                  {/* Peso global del bloque */}
                  {(()=>{const wh=settings.ranking?.rankingWeightHistorico??80; return(
                    <div style={{display:'flex',alignItems:'center',gap:8,paddingBottom:8,marginBottom:10,borderBottom:'1px solid rgba(34,211,238,0.18)'}}>
                      <span title="Porcentaje de peso del bloque de métricas históricas en el score COMPLETO y en el score HISTÓRICO puro." style={{fontFamily:MONO,fontSize:11,color:'#88d4d4',flex:1,cursor:'help',textDecoration:'underline dotted',textDecorationColor:'rgba(34,211,238,0.4)'}}>Peso del bloque</span>
                      <span style={{fontFamily:MONO,fontSize:11,fontWeight:700,color:'#22d3ee',minWidth:30,textAlign:'right'}}>{wh}%</span>
                      <input type="range" min={0} max={100} step={5} value={wh}
                        onChange={e=>upd('ranking.rankingWeightHistorico',Number(e.target.value))}
                        style={{width:70,accentColor:'#22d3ee'}}/>
                    </div>
                  )})()}
                  {/* Nota común a las cuatro métricas */}
                  <div style={{fontSize:11,color:'#5a7a95',lineHeight:1.4,marginBottom:8}}>
                    Las cuatro se aplican tanto al score de <b>estrategia activa</b> como al de <b>top estrategia</b>.
                    Cada una se convierte a puntos con sus <b style={{color:'#7a9bc0'}}>umbrales fijos</b>: suelo → 0 pts,
                    techo → 100 pts, proporcional en medio. Esos puntos se multiplican por su peso.
                  </div>
                  {[
                    {key:'ranking.rankingWinRatePct', label:'Win rate', val:settings.ranking?.rankingWinRatePct??33,
                     hint:'% de trades ganadores. Mide la consistencia.',
                     flKey:'ranking.rankingWinRateFloor', flDef:25, ceKey:'ranking.rankingWinRateCeil', ceDef:65,
                     tip:'Porcentaje de operaciones cerradas en positivo sobre el total. Mide con qué frecuencia acierta la estrategia, no cuánto gana: un win rate alto con ganancias pequeñas puede rendir menos que uno bajo con ganancias grandes. PUNTOS: por debajo del suelo da 0, por encima del techo da 100, y en medio proporcionalmente; esos puntos se multiplican por el peso que le asignes y SUMAN al score.'},
                    {key:'ranking.rankingCAGRPct', label:'CAGR', val:settings.ranking?.rankingCAGRPct??33,
                     hint:'Tasa de crecimiento anual anualizada.',
                     flKey:'ranking.rankingCAGRFloor', flDef:0, ceKey:'ranking.rankingCAGRCeil', ceDef:40,
                     tip:'Rentabilidad anualizada del backtest: a qué ritmo habría crecido el capital al año. Se calcula sobre el resultado en modo Simple (sin reinvertir) y el periodo real de la prueba. Si el capital final quedara en cero o negativo se marca como no calculable y se descarta. PUNTOS: por debajo del suelo da 0, por encima del techo da 100, y en medio proporcionalmente; esos puntos se multiplican por el peso que le asignes y SUMAN al score.'},
                    {key:'ranking.rankingCAGRRobustoPct', label:'Robustez (independencia del mejor trade)', val:settings.ranking?.rankingCAGRRobustoPct??34,
                     hint:'Qué parte de las ganancias NO depende de una sola operación.',
                     flKey:'ranking.rankingRobustezFloor', flDef:30, ceKey:'ranking.rankingRobustezCeil', ceDef:85,
                     tip:'Mide qué porcentaje de las ganancias NO depende del mejor trade: 100 menos el peso del mejor trade sobre la suma de TODOS los trades ganadores. Un valor alto significa beneficio repartido entre varias operaciones (sólido); uno bajo, que casi todo viene de una sola (frágil). Si la estrategia pierde dinero en total, vale 0. PUNTOS: por debajo del suelo da 0, por encima del techo da 100, y en medio proporcionalmente; esos puntos se multiplican por el peso que le asignes y SUMAN al score.'},
                    {key:'ranking.rankingMaxDDPct', label:'Max drawdown', val:settings.ranking?.rankingMaxDDPct??0,
                     hint:'Penaliza el riesgo: cuanto menos drawdown, más puntos.',
                     flKey:'ranking.rankingMaxDDFloor', flDef:50, ceKey:'ranking.rankingMaxDDCeil', ceDef:10, invertido:true,
                     tip:'Máxima caída desde un máximo de la curva de capital hasta el mínimo posterior: cuánto habrías llegado a perder en el peor tramo. OJO, EL SENTIDO ESTÁ INVERTIDO respecto a las demás: menos drawdown = MÁS puntos. PUNTOS: con un drawdown igual o peor que el suelo da 0, igual o mejor que el techo da 100, y en medio proporcionalmente; así es como penaliza el riesgo, restando score a los activos con caídas grandes. Con peso 0 el riesgo no influye y el score solo premia rentabilidad, consistencia y robustez.'},
                  ].map(({key,label,val,hint,tip,flKey,flDef,ceKey,ceDef,invertido})=>{
                    const fl=settings.ranking?.[flKey.split('.')[1]]??flDef
                    const ce=settings.ranking?.[ceKey.split('.')[1]]??ceDef
                    const numIn=(v,k,def)=>(
                      <input type="number" value={v} step={1}
                        onChange={e=>upd(k, e.target.value===''?def:Number(e.target.value))}
                        style={{width:46,background:'#080c14',border:'1px solid #1a2d45',borderRadius:3,
                          color:'#cce0f5',fontFamily:MONO,fontSize:11,padding:'2px 4px',textAlign:'center'}}/>
                    )
                    return(
                    <div key={key} style={{marginBottom:8}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                        <span style={{fontSize:13,fontWeight:500,color:'#d0e8fa',flex:1}}>
                          {label}
                          <span title={tip} style={{marginLeft:6,fontSize:11,color:'#5a7a95',textDecoration:'none',cursor:'help'}}>ⓘ</span>
                        </span>
                        <span style={{fontFamily:MONO,fontSize:11,fontWeight:700,color:'#22d3ee',minWidth:30,textAlign:'right'}}>{val}%</span>
                        <input type="range" min={0} max={100} step={5} value={val}
                          onChange={e=>upd(key,Number(e.target.value))}
                          style={{width:64,accentColor:'#22d3ee'}}/>
                      </div>
                      <div style={{fontSize:12,color:'#7a9bc0',lineHeight:1.5,marginBottom:4}}>{hint}</div>
                      {/* Umbrales absolutos de esta métrica */}
                      <div style={{display:'flex',alignItems:'center',gap:5,flexWrap:'wrap',fontFamily:MONO,fontSize:10,color:'#5a7a95'}}>
                        <span>0 pts si {invertido?'≥':'≤'}</span>{numIn(fl,flKey,flDef)}
                        <span style={{color:'#31506e'}}>·</span>
                        <span>100 pts si {invertido?'≤':'≥'}</span>{numIn(ce,ceKey,ceDef)}
                      </div>
                    </div>
                  )})}
                  {/* Total bloque histórico */}
                  {(()=>{
                    const total=(settings.ranking?.rankingWinRatePct??33)+(settings.ranking?.rankingCAGRPct??33)+(settings.ranking?.rankingCAGRRobustoPct??34)+(settings.ranking?.rankingMaxDDPct??0)
                    const ok=total===100
                    return(
                      <div style={{display:'flex',alignItems:'center',gap:6,padding:'5px 10px',borderRadius:4,
                        background:ok?'rgba(34,211,238,0.07)':'rgba(255,209,102,0.08)',
                        border:`1px solid ${ok?'rgba(34,211,238,0.2)':'rgba(255,209,102,0.4)'}`}}>
                        <span style={{fontFamily:MONO,fontSize:10,fontWeight:700,color:ok?'#22d3ee':'#ffd166'}}>
                          {ok?`✓ Total: ${total}%`:`⚠ Total: ${total}%`}
                        </span>
                        {!ok&&<button onClick={()=>upd('ranking',{...(settings.ranking||{}),rankingWinRatePct:33,rankingCAGRPct:33,rankingCAGRRobustoPct:34,rankingMaxDDPct:0})}
                          style={{marginLeft:'auto',fontFamily:MONO,fontSize:9,padding:'2px 7px',borderRadius:3,
                            border:'1px solid rgba(255,209,102,0.5)',background:'transparent',color:'#ffd166',cursor:'pointer'}}>
                          Restaurar
                        </button>}
                      </div>
                    )
                  })()}
                </div>
              </div>

              {/* ── Ajustes del ranking ── */}
              {sep('Ajustes del ranking')}
              <div style={{marginBottom:16}}>
                <div style={{fontSize:10,color:'#5a7a95',marginBottom:10,lineHeight:1.6}}>
                  El ranking compara estrategias entre sí, así que las mide a TODAS en estas mismas
                  condiciones. La temporalidad es la excepción: la pone cada estrategia, porque una
                  estrategia semanal ejecutada en diario es otra estrategia.
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>Periodo (últimos N años)</span>
                  <input type="number" min={1} max={20} step={1}
                    value={settings.ranking?.rankingYears??5}
                    onChange={e=>upd('ranking.rankingYears',Number(e.target.value))}
                    style={{width:90,background:'#080c14',border:'1px solid #1a2d45',color:'#e2eaf5',
                      fontFamily:MONO,fontSize:11,padding:'4px 6px',borderRadius:4,textAlign:'right'}}/>
                  <span style={{fontFamily:MONO,fontSize:11,color:'#4a6a85',width:12}}>a</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>Capital inicial</span>
                  <input type="number" min={100} max={1000000} step={100}
                    value={settings.ranking?.rankingCapital??10000}
                    onChange={e=>upd('ranking.rankingCapital',Number(e.target.value))}
                    style={{width:90,background:'#080c14',border:'1px solid #1a2d45',color:'#e2eaf5',
                      fontFamily:MONO,fontSize:11,padding:'4px 6px',borderRadius:4,textAlign:'right'}}/>
                  <span style={{fontFamily:MONO,fontSize:11,color:'#4a6a85',width:12}}>€</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>Mínimo de operaciones para contar</span>
                  <input type="number" min={1} max={50} step={1}
                    value={settings.ranking?.minTrades??3}
                    onChange={e=>upd('ranking.minTrades',Number(e.target.value))}
                    style={{width:90,background:'#080c14',border:'1px solid #1a2d45',color:'#e2eaf5',
                      fontFamily:MONO,fontSize:11,padding:'4px 6px',borderRadius:4,textAlign:'right'}}/>
                  <span style={{fontFamily:MONO,fontSize:11,color:'#4a6a85',width:12}}>ops</span>
                </div>
                {/* El ranking tiene sus PROPIAS comisiones, sin depender de nada. Antes caian a
                    «Comisiones por defecto», que ya no existe: el capital, el periodo y las
                    comisiones de los backtests se configuran en el panel de cada pantalla, y el
                    ranking no es una pantalla, es una medida comun. */}
                {[{k:'compra',et:'Comisión fija por compra',u:'€',dec:2},
                  {k:'venta', et:'Comisión fija por venta', u:'€',dec:2},
                  {k:'porcentaje',et:'Comisión por operación',u:'%',dec:3}].map(c=>(
                  <div key={c.k} style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                    <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1}}>{c.et}</span>
                    <CampoComision valor={comisionesDelRanking(settings)[c.k]} dec={c.dec}
                      alCambiar={v=>upd('ranking.rankingComisiones.'+c.k,v)}/>
                    <span style={{fontFamily:MONO,fontSize:11,color:'#4a6a85',width:12}}>{c.u}</span>
                  </div>
                ))}
                {/* ── Filtros del ranking ── */}
                {/* Por defecto NINGUNO: el ranking usaba los de la pantalla, asi que bastaba
                    tener indiceEma encendido para explorar y todo el ranking salia filtrado.
                    Y un filtro de mercado no resta lo mismo a todas las estrategias, asi que
                    deja de ser una condicion comun. Ver lib/rankingRecalculo.js. */}
                <label style={{display:'flex',alignItems:'center',gap:8,marginTop:12,marginBottom:4,cursor:'pointer'}}>
                  <input type="checkbox" checked={!!settings.ranking?.rankingFiltrosPropios}
                    onChange={e=>upd('ranking.rankingFiltrosPropios',e.target.checked)}
                    style={{accentColor:'#00d4ff',width:13,height:13}}/>
                  <span style={{fontFamily:MONO,fontSize:10,color:'#cce0f5'}}>Usar filtros propios en el ranking</span>
                </label>
                <div style={{fontFamily:MONO,fontSize:10,color:'#5a7a95',paddingLeft:21,marginBottom:8}}>
                  {settings.ranking?.rankingFiltrosPropios
                    ? 'Solo estos. Los de la pantalla no entran en el ranking.'
                    : 'El ranking mide SIN filtros. Los de la pantalla no entran.'}
                </div>
                {settings.ranking?.rankingFiltrosPropios&&(
                  <div style={{border:'1px solid #1a2d45',borderRadius:4,marginBottom:10,background:'#080c14'}}>
                    <FiltrosPanel ambito="mercado" titulo="FILTROS DE MERCADO (RANKING)" variant="mc"
                      filtros={filtrosDelRanking(settings)}
                      setFiltros={f=>upd('ranking.rankingFiltros',typeof f==='function'?f(filtrosDelRanking(settings)):f)}
                      open={fltRankOpen} setOpen={setFltRankOpen}/>
                    <FiltrosPanel ambito="activo" titulo="FILTROS DEL ACTIVO (RANKING)" variant="mc"
                      filtros={filtrosDelRanking(settings)}
                      setFiltros={f=>upd('ranking.rankingFiltros',typeof f==='function'?f(filtrosDelRanking(settings)):f)}
                      open={fltRankActOpen} setOpen={setFltRankActOpen}/>
                  </div>
                )}
                {/* ── Recalculo por tandas ── */}
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span title="El recálculo completo recorre toda la watchlist en tandas de este tamaño, una tras otra. Tandas pequeñas = más puntos donde detener sin perder trabajo." style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1,cursor:'help'}}>Activos por tanda (recálculo)</span>
                  <input type="number" min={1} max={200} step={1}
                    value={tandaDelRanking(settings)}
                    onChange={e=>upd('ranking.rankingTandaTam',Number(e.target.value))}
                    style={{width:90,background:'#080c14',border:'1px solid #1a2d45',color:'#e2eaf5',
                      fontFamily:MONO,fontSize:11,padding:'4px 6px',borderRadius:4,textAlign:'right'}}/>
                  <span style={{fontFamily:MONO,fontSize:11,color:'#4a6a85',width:12}}>act</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span title="«Recalcular pendientes» mira el periodo guardado en cada fila. Como el periodo se calcula desde HOY, una fila de ayer trae el periodo de ayer: este es el desfase que se tolera antes de considerarla pendiente." style={{fontFamily:MONO,fontSize:10,color:'#cce0f5',flex:1,cursor:'help'}}>Desfase tolerado (pendientes)</span>
                  <input type="number" min={0} max={365} step={1}
                    value={diasToleranciaDelRanking(settings)}
                    onChange={e=>upd('ranking.rankingPendientesDias',Number(e.target.value))}
                    style={{width:90,background:'#080c14',border:'1px solid #1a2d45',color:'#e2eaf5',
                      fontFamily:MONO,fontSize:11,padding:'4px 6px',borderRadius:4,textAlign:'right'}}/>
                  <span style={{fontFamily:MONO,fontSize:11,color:'#4a6a85',width:12}}>d</span>
                </div>
                <div style={{fontFamily:MONO,fontSize:10,color:'#4a6a85',marginTop:10}}>
                  Al cambiar cualquiera de estos valores, el ranking guardado deja de ser comparable:
                  hay que volver a pulsar ↻ Actualizar.
                </div>
              </div>
              {/* ── Visor de distribución (colapsado: en reposo solo el botón) ── */}
              <div style={{marginTop:10}}>
                <div style={{display:'flex',alignItems:'center',gap:10}}>
                  <span style={{fontFamily:MONO,fontSize:12,color:'#cce0f5',flex:1}}>
                    Distribución real de tus métricas
                    <span title="Para cada una de las cuatro métricas del score: el valor del 10% peor de tus activos, la mediana y el valor del 10% mejor (percentiles 10, 50 y 90). Se muestran las dos poblaciones que ordenan el watchlist: la estrategia activa de cada activo y su top estrategia. Sirve para calibrar umbrales; no cambia ningún cálculo."
                      style={{marginLeft:6,fontSize:11,color:'#5a7a95',textDecoration:'none',cursor:'help'}}>ⓘ</span>
                  </span>
                  <button onClick={()=>distrib?setDistrib(null):calcularDistribucion()} style={{
                    padding:'6px 12px', borderRadius:4, border:'1px solid #1a2d45',
                    background:distrib?'rgba(34,211,238,0.12)':'rgba(13,21,32,0.9)',
                    color:distrib?'#22d3ee':'#7a9bc0',
                    fontFamily:MONO, fontSize:11, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0
                  }}>{distrib?'Ocultar':'Calcular distribución'}</button>
                </div>
                {distrib&&(()=>{
                  const f=v=>v==null?'—':`${v.toFixed(1)}%`
                  const G='104px repeat(3,1fr) 12px repeat(3,1fr)'
                  const pocaActiva=distrib.nAct < distrib.nTop/2
                  return(
                    <div style={{marginTop:8,padding:'8px 10px',background:'rgba(34,211,238,0.04)',
                      border:'0.5px solid rgba(34,211,238,0.12)',borderRadius:5}}>
                      {/* Cabecera de poblaciones */}
                      <div style={{display:'grid',gridTemplateColumns:G,gap:4,fontSize:10,marginBottom:3}}>
                        <span/>
                        <span style={{gridColumn:'2 / span 3',textAlign:'center',color:'#22d3ee',fontWeight:700}}>
                          Activa <span style={{color:'var(--text3)',fontWeight:400}}>(n={distrib.nAct})</span>
                        </span>
                        <span/>
                        <span style={{gridColumn:'6 / span 3',textAlign:'center',color:'#ff9500',fontWeight:700}}>
                          Top <span style={{color:'var(--text3)',fontWeight:400}}>(n={distrib.nTop})</span>
                        </span>
                      </div>
                      {/* Cabecera de columnas: en lenguaje llano, no en percentiles */}
                      <div style={{display:'grid',gridTemplateColumns:G,gap:4,fontSize:9,color:'var(--text3)',marginBottom:3}}>
                        <span/>
                        <span style={{textAlign:'right',whiteSpace:'nowrap'}}>el 10% peor</span><span style={{textAlign:'right'}}>mediana</span><span style={{textAlign:'right',whiteSpace:'nowrap'}}>el 10% mejor</span>
                        <span/>
                        <span style={{textAlign:'right',whiteSpace:'nowrap'}}>el 10% peor</span><span style={{textAlign:'right'}}>mediana</span><span style={{textAlign:'right',whiteSpace:'nowrap'}}>el 10% mejor</span>
                      </div>
                      {distrib.active.map((mA,i)=>{
                        const mT=distrib.top[i]
                        // Max drawdown va al revés: menos es MEJOR, así que su P10 (el drawdown más bajo)
                        // es el mejor caso, no el peor. Se intercambian las columnas SOLO en esa fila para
                        // que "el 10% peor" contenga de verdad el peor valor. Además así la columna
                        // izquierda coincide siempre con el SUELO (0 pts) y la derecha con el TECHO (100 pts).
                        const inv = mA.label==='Max drawdown'
                        const peorA=inv?mA.p90:mA.p10, mejorA=inv?mA.p10:mA.p90
                        const peorT=inv?mT.p90:mT.p10, mejorT=inv?mT.p10:mT.p90
                        return(
                          <div key={mA.label} style={{display:'grid',gridTemplateColumns:G,gap:4,fontSize:11,marginBottom:2}}>
                            <span style={{color:'#7a9bc0'}}>{mA.label}</span>
                            <span style={{color:'#5a8aaa',textAlign:'right'}}>{f(peorA)}</span>
                            <span style={{color:'#e2eaf5',fontWeight:600,textAlign:'right'}}>{f(mA.p50)}</span>
                            <span style={{color:'#5a8aaa',textAlign:'right'}}>{f(mejorA)}</span>
                            <span/>
                            <span style={{color:'#5a8aaa',textAlign:'right'}}>{f(peorT)}</span>
                            <span style={{color:'#e2eaf5',fontWeight:600,textAlign:'right'}}>{f(mT.p50)}</span>
                            <span style={{color:'#5a8aaa',textAlign:'right'}}>{f(mejorT)}</span>
                          </div>
                        )
                      })}
                      {pocaActiva&&(
                        <div style={{fontSize:10,color:'#f59e0b',marginTop:6,lineHeight:1.45}}>
                          ⚠ La población &ldquo;Activa&rdquo; tiene muy pocos datos (n={distrib.nAct} frente a {distrib.nTop}):
                          probablemente no hay una estrategia activa cargada. No la uses para calibrar.
                        </div>
                      )}
                      <div style={{fontSize:10,color:'#5a7a95',marginTop:6,lineHeight:1.45}}>
                        En <strong style={{color:'#7a9bc0',fontWeight:600}}>Max drawdown</strong> menos es mejor, así que
                        sus columnas van intercambiadas respecto a las demás: &ldquo;el 10% peor&rdquo; es el drawdown
                        más alto. En las cuatro métricas, la columna izquierda corresponde al suelo (0 pts) y la
                        derecha al techo (100 pts).<br/>
                        Se excluyen los valores sin dato y los CAGR marcados como no calculables (centinela −99).
                      </div>
                    </div>
                  )
                })()}
              </div>
              {/* Actualización automática Score mét.+señales */}
              {(()=>{
                const hours = settings.ranking?.autoRefreshScoreMetSenHours ?? 24
                const enabled = hours > 0
                return(
                  <div style={{marginTop:10}}>
                    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:enabled?8:0}}>
                      <input type="checkbox" checked={enabled}
                        onChange={e=>upd('ranking.autoRefreshScoreMetSenHours', e.target.checked ? 24 : 0)}
                        style={{accentColor:'#22d3ee',cursor:'pointer'}}/>
                      <span style={{fontFamily:MONO,fontSize:12,color:'#cce0f5',flex:1,cursor:'pointer'}}
                        onClick={()=>upd('ranking.autoRefreshScoreMetSenHours', enabled ? 0 : 24)}>
                        Actualización automática Score mét.+señales al cargar
                        <span title="Solo recompone los scores a partir de las métricas ya guardadas. No descarga precios ni ejecuta backtests, así que es instantáneo. No renueva las métricas."
                          onClick={e=>e.stopPropagation()}
                          style={{marginLeft:6,fontSize:11,color:'#5a7a95',textDecoration:'none',cursor:'help'}}>ⓘ</span>
                      </span>
                    </div>
                    {enabled&&(
                      <div style={{display:'flex',alignItems:'center',gap:8,paddingLeft:22}}>
                        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0'}}>Actualizar si han pasado más de</span>
                        <input type="number" value={hours} min={1} max={168}
                          onChange={e=>upd('ranking.autoRefreshScoreMetSenHours', Math.max(1,Number(e.target.value)))}
                          style={{width:52,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                            color:'#e2eaf5',fontFamily:MONO,fontSize:12,padding:'3px 6px',textAlign:'center'}}/>
                        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0'}}>horas sin actualizar</span>
                      </div>
                    )}
                  </div>
                )
              })()}
              {/* Recordatorio de métricas completas (backtest) — distinto del anterior */}
              {(()=>{
                const days  = settings.ranking?.metricsReminderDays  ?? 15
                const batch = settings.ranking?.metricsReminderBatch ?? 30
                const enabled = days > 0
                return(
                  <div style={{marginTop:10,paddingTop:10,borderTop:'1px solid #16233a'}}>
                    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:enabled?8:0}}>
                      <input type="checkbox" checked={enabled}
                        onChange={e=>upd('ranking.metricsReminderDays', e.target.checked ? 15 : 0)}
                        style={{accentColor:'#f59e0b',cursor:'pointer'}}/>
                      <span style={{fontFamily:MONO,fontSize:12,color:'#cce0f5',flex:1,cursor:'pointer'}}
                        onClick={()=>upd('ranking.metricsReminderDays', enabled ? 0 : 15)}>
                        Recordar recalcular métricas completas (con backtest)
                        <span title="Recalcula las métricas de verdad: descarga precios actualizados y backtestea cada activo contra todas las estrategias habilitadas (y después recompone sus scores). Tarda varios minutos, por eso solo aparece un aviso al cargar la app con un botón para lanzarlo: nunca se ejecuta solo."
                          onClick={e=>e.stopPropagation()}
                          style={{marginLeft:6,fontSize:11,color:'#5a7a95',textDecoration:'none',cursor:'help'}}>ⓘ</span>
                      </span>
                    </div>
                    {enabled&&(
                      <div style={{display:'flex',alignItems:'center',gap:8,paddingLeft:22,flexWrap:'wrap'}}>
                        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0'}}>Avisar si hay activos con más de</span>
                        <input type="number" value={days} min={1} max={365}
                          onChange={e=>upd('ranking.metricsReminderDays', Math.max(1,Number(e.target.value)))}
                          style={{width:52,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                            color:'#e2eaf5',fontFamily:MONO,fontSize:12,padding:'3px 6px',textAlign:'center'}}/>
                        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0'}}>días sin recalcular</span>
                        <span style={{fontFamily:MONO,fontSize:11,color:'var(--text3)',padding:'0 2px'}}>·</span>
                        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0'}}>actualizar por lote los</span>
                        <input type="number" value={batch} min={1} max={200}
                          onChange={e=>upd('ranking.metricsReminderBatch', Math.max(1,Number(e.target.value)))}
                          style={{width:52,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,
                            color:'#e2eaf5',fontFamily:MONO,fontSize:12,padding:'3px 6px',textAlign:'center'}}/>
                        <span style={{fontFamily:MONO,fontSize:11,color:'#7a9bc0'}}>más antiguos</span>
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          )}

          {/* ── TRADELOG CONFIG ── */}
          {tab==='tradelog_cfg'&&(
            <div>


              {sep('Valores por defecto al registrar operación')}
              <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:14}}>
                {[
                  ['tradelog.defaultBroker','Broker por defecto','ibkr'],
                  ['tradelog.defaultCurrency','Divisa por defecto','USD'],
                  ['tradelog.defaultCommission','Comisión por defecto (€)','0'],
                ].map(([key,label,def])=>(
                  <div key={key} style={{display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontFamily:MONO,fontSize:10,color:'#7a9bc0',width:200,flexShrink:0}}>{label}</span>
                    {key==='tradelog.defaultBroker'
                      ? <select value={settings.tradelog?.defaultBroker||'ibkr'} onChange={e=>upd(key,e.target.value)}
                          style={{flex:1,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'5px 8px'}}>
                          <option value="ibkr">IBKR</option><option value="degiro">Degiro</option>
                          <option value="myinvestor">MyInvestor</option><option value="binance">Binance</option>
                          <option value="manual">Manual</option>
                        </select>
                      : key==='tradelog.defaultCurrency'
                      ? <select value={settings.tradelog?.defaultCurrency||'USD'} onChange={e=>upd(key,e.target.value)}
                          style={{flex:1,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'5px 8px'}}>
                          <option value="USD">USD</option><option value="EUR">EUR</option>
                          <option value="GBP">GBP</option><option value="CHF">CHF</option>
                        </select>
                      : <input type="number" min="0" step="0.01"
                          value={settings.tradelog?.defaultCommission??0}
                          onChange={e=>upd(key,parseFloat(e.target.value)||0)}
                          style={{flex:1,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'5px 8px'}}/>
                    }
                  </div>
                ))}
              </div>

              {/* Fila + hint: mismo patrón que los ajustes con explicación de la pestaña Gráfico —
                  el contenedor exterior se queda el marginBottom, la fila va sin margen propio y el
                  hint detrás, alineado bajo el control (200 de etiqueta + 8 de gap). */}
              <div style={{marginBottom:14}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <span style={{fontFamily:MONO,fontSize:10,color:'#7a9bc0',width:200,flexShrink:0}}>Cómo escribe las fechas el broker</span>
                  <select value={settings.tradelog?.ibkrDateFormat||'DD/MM'} onChange={e=>upd('tradelog.ibkrDateFormat',e.target.value)}
                    style={{flex:1,background:'#080c14',border:'1px solid #1a2d45',borderRadius:4,color:'#e2eaf5',fontFamily:MONO,fontSize:11,padding:'5px 8px'}}>
                    <option value="DD/MM">Día/Mes/Año — p.ej. 08/05/2026 = 8 de mayo</option>
                    <option value="MM/DD">Mes/Día/Año — p.ej. 08/05/2026 = 5 de agosto (Interactive Brokers)</option>
                  </select>
                </div>
                <div style={{fontFamily:MONO,fontSize:9,color:'var(--text3)',lineHeight:1.5,marginLeft:208,marginTop:2}}>
                  Solo afecta a la lectura del texto pegado. En la app las fechas siempre se muestran como Día/Mes/Año.
                </div>
              </div>
            </div>
          )}
        {/* AQUI se cierra el cuerpo con scroll que abre arriba (overflowY + padding). Estaba
            cerrandose justo despues de la pestaña «Gráfico», asi que Watchlist, Ranking y
            TradeLog quedaban FUERA: sin su padding y debajo del hueco que dejaba el cuerpo
            vacio, que se lleva todo el alto con flex:1. De ahi el espacio en blanco de arriba y
            la maquetacion descolocada de esas tres. */}
        </div>
        {/* Sin footer: Cancelar/Guardar están arriba, en la fila de pestañas */}
      </div>
    </div>
  )
}
