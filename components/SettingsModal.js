import { useState } from 'react'
import { MONO } from '../lib/utils'
import { getSupaUrl, getSupaKey } from '../lib/supabase'
import { loadSettings, saveSettingsRemote } from '../lib/settings'
import { textoErrorGroq, GROQ_MODELO } from '../lib/groq'
import Tip from './Tip'

export default function SettingsModal({ onClose, strategies=[], initialTab='integraciones' }) {
  const [tab, setTab] = useState(initialTab)
  const [settings, setSettings] = useState(loadSettings)
  const [groqStatus, setGroqStatus] = useState(null) // null | 'testing' | 'ok' | 'err'
  const [groqDetalle, setGroqDetalle] = useState(null) // con 'err': «HTTP 404 · model_not_found: …»
  const [dirty, setDirty] = useState(false)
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
                Los backtests, el multiactivo y el panel del activo leen las velas diarias ya cerradas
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
