import { THtml, T } from '../lib/tono'   // §435: el tono claro
import { cargaGraficos } from '../lib/tono/graficos'   // §435
import { useRef, useEffect, useState, useMemo, createContext, useContext } from 'react'
import { graficoIndicadores } from '../lib/indicadoresGrafico'   // §294: los indicadores de la estrategia (pieza común)
import { movidoPorTi } from '../lib/movidoPorTi'
import { ruedaTrasClic } from '../lib/ruedaTrasClic'

// Normaliza param.time de lightweight-charts a 'YYYY-MM-DD' (puede venir como string
// o como {year,month,day} según versión). Devuelve '' si no se reconoce.
function normalizeTime(t) {
  if (t == null) return ''
  if (typeof t === 'string') return t
  if (typeof t === 'object' && t.year != null) {
    const p = n => String(n).padStart(2, '0')
    return `${t.year}-${p(t.month)}-${p(t.day)}`
  }
  return ''
}

// Líneas de impuesto para el tooltip (cuando afterTax activo y la serie tiene taxByDate).
function taxTooltipLines(taxByDate, timeKey, color) {
  if (!taxByDate) return []
  const tx = taxByDate[timeKey]
  if (!tx) return []
  const out = []
  if (tx.accum > 0) out.push(`<span style="color:${color}">Impuesto acumulado: ${Math.round(tx.accum).toLocaleString('es-ES')}€</span>`)
  if (tx.paid > 0) out.push(`<span style="color:${color}">Pagado aquí: ${Math.round(tx.paid).toLocaleString('es-ES')}€</span>`)
  return out
}

// §498: en la etiqueta que sale al pasar el ratón, las curvas de más a menos dinero ese día, como se ven en el gráfico.
export const deMasAMenos = (curvas, param) => { const v = (c) => param.seriesData.get(c.s)?.value ?? -Infinity; return [...curvas].sort((a, b) => v(b) - v(a)) }

export function MultiCartChart({simpleCurve,compoundCurve,bhCurve,sp500BHCurve,capitalIni,
  maxDDSimple,maxDDSimpleDate,maxDDCompound,maxDDCompoundDate,maxDDBH,maxDDBHDate,
  maxDDSP500,maxDDSP500Date,
  floatSimpleCurve,floatCompoundCurve,showFloat,
  maxDDFloatSimple,maxDDFloatSimpleDate,maxDDFloatCompound,maxDDFloatCompoundDate,
  showSimple,showCompound,showBH,showSP500,onReady,onAxisWidth,syncRef,chartHeight=300,
  afterTax=false,taxByDateCompound=null,taxByDateBH=null,extraCurves=null}) {
  const ref=useRef(null),chartRef=useRef(null),roRef=useRef(null)

  useEffect(()=>{
    if(!ref.current||ref.current.clientWidth<=0) return
    let cancelled=false
    cargaGraficos().then(({createChart,CrosshairMode,LineStyle})=>{
      if(cancelled) return
      if(chartRef.current){chartRef.current.remove();chartRef.current=null}
      if(!ref.current||ref.current.clientWidth<=0) return
      const chart=createChart(ref.current,{
        width:ref.current.clientWidth,height:chartHeight,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0'},
        grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45'},
        timeScale:{borderColor:'#1a2d45',timeVisible:false},
        localization:{priceFormatter:(price)=>{
          const abs=Math.abs(price)
          if(abs>=1000000) return (price/1000000).toFixed(1)+'M'
          if(abs>=1000)    return (price/1000).toFixed(0)+'k'
          return price.toFixed(0)
        }},
      })
      ruedaTrasClic(chart)   // §362: la rueda, solo tras un clic en el gráfico
      chartRef.current=chart
      // Resolve float vs closed curves
      const stCurve=(showFloat&&floatSimpleCurve?.length)?floatSimpleCurve:simpleCurve
      const coCurve=(showFloat&&floatCompoundCurve?.length)?floatCompoundCurve:compoundCurve
      const stDD=(showFloat&&floatSimpleCurve?.length)?maxDDFloatSimple:maxDDSimple
      const stDDDate=(showFloat&&floatSimpleCurve?.length)?maxDDFloatSimpleDate:maxDDSimpleDate
      const cDD=(showFloat&&floatCompoundCurve?.length)?maxDDFloatCompound:maxDDCompound
      const cDDDate=(showFloat&&floatCompoundCurve?.length)?maxDDFloatCompoundDate:maxDDCompoundDate
      const base=stCurve||coCurve||bhCurve||sp500BHCurve
      if(base?.length) chart.addLineSeries({color:'#2a3f55',lineWidth:1,lineStyle:LineStyle.Dotted,lastValueVisible:false,priceLineVisible:false})
        .setData([{time:base[0].date,value:capitalIni},{time:base[base.length-1].date,value:capitalIni}])
      const _seriesEntries=[]
      if(showSimple&&stCurve?.length){const _s=chart.addLineSeries({color:'#00d4ff',lineWidth:2,lastValueVisible:true,priceLineVisible:false,priceFormat:{type:'price',precision:0,minMove:1}});_s.setData(stCurve.map(p=>({time:p.date,value:p.value})));_seriesEntries.push({s:_s,color:'#00d4ff',name:'Simple'})}
      if(showCompound&&coCurve?.length){const _s=chart.addLineSeries({color:'#00e5a0',lineWidth:2,lastValueVisible:true,priceLineVisible:false,priceFormat:{type:'price',precision:0,minMove:1}});_s.setData(coCurve.map(p=>({time:p.date,value:p.value})));_seriesEntries.push({s:_s,color:'#00e5a0',name:'Compuesto',taxByDate:afterTax?taxByDateCompound:null})}
      if(showBH&&bhCurve?.length){const _s=chart.addLineSeries({color:'#a0b4c8',lineWidth:2,lineStyle:LineStyle.Dashed,lastValueVisible:true,priceLineVisible:false,priceFormat:{type:'price',precision:0,minMove:1}});_s.setData(bhCurve.map(p=>({time:p.date,value:p.value})));_seriesEntries.push({s:_s,color:'#a0b4c8',name:'B&H',taxByDate:afterTax?taxByDateBH:null})}
      if(showSP500&&sp500BHCurve?.length){const _s=chart.addLineSeries({color:'#9b72ff',lineWidth:2,lineStyle:LineStyle.Dotted,lastValueVisible:true,priceLineVisible:false,priceFormat:{type:'price',precision:0,minMove:1}});_s.setData(sp500BHCurve.map(p=>({time:p.date,value:p.value})));_seriesEntries.push({s:_s,color:'#9b72ff',name:'SP500'})}
      // Referencias adicionales (universo dinámico: B&H de QQQ y del universo), discontinuas. Quien las pasa las memoriza.
      for(const c of (extraCurves||[])){if(!c?.data?.length)continue;const _s=chart.addLineSeries({color:c.color,lineWidth:2,lineStyle:LineStyle.Dashed,lastValueVisible:true,priceLineVisible:false,priceFormat:{type:'price',precision:0,minMove:1}});_s.setData(c.data.map(p=>({time:p.date,value:p.value})));_seriesEntries.push({s:_s,color:c.color,name:c.name})}
      // Tooltip crosshair: muestra valor exacto sin decimales al hacer hover
      ref.current.querySelectorAll('.lw-eq-tip').forEach(el=>el.remove())
      const _tip=document.createElement('div');_tip.className='lw-eq-tip'
      Object.assign(_tip.style,{position:'absolute',display:'none',background:'rgba(10,20,35,0.92)',border:'1px solid #1a2d45',borderRadius:'6px',padding:'6px 10px',fontSize:'12px',color:'#e0e8f0',pointerEvents:'none',zIndex:'100',whiteSpace:'nowrap',fontFamily:'"JetBrains Mono","Fira Code",monospace'})
      ref.current.appendChild(_tip)
      chart.subscribeCrosshairMove(param=>{
        if(!param.point||!param.seriesData?.size){_tip.style.display='none';return}
        const lines=[]
        const _tk=afterTax?normalizeTime(param.time):''
        deMasAMenos(_seriesEntries,param).forEach(({s,color,name,taxByDate})=>{const d=param.seriesData.get(s);if(d?.value!=null){lines.push(`<span style="color:${color}">${name}: ${Math.round(d.value).toLocaleString('es-ES')}€</span>`);if(_tk)lines.push(...taxTooltipLines(taxByDate,_tk,color))}})
        if(!lines.length){_tip.style.display='none';return}
        _tip.innerHTML=THtml(lines.join('<br>'));_tip.style.display='block'
        const _cw=ref.current.offsetWidth,_tw=_tip.offsetWidth||160,_goLeft=param.point.x+_tw+20>_cw
        _tip.style.left=(_goLeft?param.point.x-_tw-10:param.point.x+15)+'px';_tip.style.top=Math.max(0,param.point.y-10)+'px'
      })
      const addDD=(curve,date,dd,color)=>{
        if(!date||!dd||!curve?.length||!curve[0]) return
        let peak={date:curve[0].date,value:curve[0].value}
        for(const p of curve){if(!p)continue;if(p.date>date)break;if(p.value>peak.value)peak=p}
        const trough=curve.find(p=>p.date===date)
        if(!trough||peak.date===trough.date) return
        const s=chart.addLineSeries({color,lineWidth:1,lineStyle:LineStyle.Dashed,lastValueVisible:false,priceLineVisible:false})
        s.setData([{time:peak.date,value:peak.value},{time:trough.date,value:trough.value}])
        s.setMarkers([{time:trough.date,position:'belowBar',color,shape:'circle',size:0,text:`↓ -${dd.toFixed(1)}%`}])
      }
      if(showSimple) addDD(stCurve,stDDDate,stDD,'#ff4d6d')
      if(showCompound) addDD(coCurve,cDDDate,cDD,'#00a870')
      if(showBH) addDD(bhCurve,maxDDBHDate,maxDDBH,'#ff9a3c')
      if(showSP500) addDD(sp500BHCurve,maxDDSP500Date,maxDDSP500,'#7b5fe0')
      // Cross-chart sync
      if(syncRef?.current){
        const syncId=Symbol()
        const unsub=chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(!range||syncRef.current.syncing||!movidoPorTi(chart)) return   // §361: solo si lo mueves tú
          syncRef.current.syncing=true
          syncRef.current.listeners.forEach(fn=>{if(fn.id!==syncId)try{fn.handler(range)}catch(_){}})
          syncRef.current.syncing=false
        })
        const handler=(range)=>{try{chart.timeScale().setVisibleRange(range)}catch(_){}}
        syncRef.current.listeners.push({id:syncId,handler})
        chart.__syncCleanup=()=>{try{unsub()}catch(_){};if(syncRef.current)syncRef.current.listeners=syncRef.current.listeners.filter(e=>e.id!==syncId)}
      }
      chart.timeScale().fitContent()
      if(onReady) onReady({fitAll:()=>{try{chart.timeScale().fitContent()}catch(_){}},getPriceScaleWidth:()=>{try{return chart.priceScale('right').width()}catch(_){return 0}}})
      const reportW=()=>{try{const w=chart.priceScale('right').width();if(w>0)onAxisWidth?.(w)}catch(_){}}
      requestAnimationFrame(()=>requestAnimationFrame(reportW))
      if(roRef.current){try{roRef.current.disconnect()}catch(_){}}
      const ro=new ResizeObserver(()=>{if(ref.current&&chartRef.current){try{chart.applyOptions({width:ref.current.clientWidth})}catch(_){};requestAnimationFrame(reportW)}})
      ro.observe(ref.current)
      roRef.current=ro
    })
    return()=>{
      cancelled=true
      if(roRef.current){try{roRef.current.disconnect()}catch(_){};roRef.current=null}
      if(chartRef.current){try{chartRef.current.__syncCleanup?.()}catch(_){};try{chartRef.current.remove()}catch(_){};chartRef.current=null}
    }
  },[simpleCurve,compoundCurve,bhCurve,sp500BHCurve,capitalIni,maxDDSimple,maxDDSimpleDate,maxDDCompound,maxDDCompoundDate,maxDDBH,maxDDBHDate,maxDDSP500,maxDDSP500Date,floatSimpleCurve,floatCompoundCurve,showFloat,maxDDFloatSimple,maxDDFloatSimpleDate,maxDDFloatCompound,maxDDFloatCompoundDate,showSimple,showCompound,showBH,showSP500,afterTax,taxByDateCompound,taxByDateBH,extraCurves])

  useEffect(()=>{
    if(chartRef.current) try{chartRef.current.applyOptions({height:chartHeight})}catch(_){}
  },[chartHeight])



  return <div ref={ref} style={{minHeight:chartHeight,position:'relative'}}/>
}

// ── OccupancyBarChart — individual asset capital invested chart ────
// showMode: 'compound'|'simple' — independent filter, own toggle
export function OccupancyBarChart({trades, chartData, capitalIni, syncRef, showMode='compound', axisWidth=90}) {
  const ref=useRef(null), chartRef=useRef(null), roRef=useRef(null)
  useEffect(()=>{
    if(!ref.current||!trades?.length||!chartData?.length||ref.current.clientWidth<=0) return
    let cancelled=false
    cargaGraficos().then(({createChart,CrosshairMode})=>{
      if(cancelled) return
      if(chartRef.current){chartRef.current.__syncCleanup?.();chartRef.current.remove();chartRef.current=null}
      if(!ref.current||ref.current.clientWidth<=0) return
      const chart=createChart(ref.current,{
        width:ref.current.clientWidth,height:100,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0'},
        grid:{vertLines:{color:'transparent'},horzLines:{color:'rgba(26,45,69,0.4)'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45',minimumWidth:axisWidth,scaleMargins:{top:0.08,bottom:0.0}},
        timeScale:{borderColor:'#1a2d45',timeVisible:false},
        leftPriceScale:{visible:false},
      })
      ruedaTrasClic(chart)   // §362: la rueda, solo tras un clic en el gráfico
      chartRef.current=chart
      // Accumulate capital at each bar
      const color=showMode==='compound'?'rgba(0,229,160,':'rgba(0,212,255,'
      let lastCap=capitalIni
      const barData=chartData.map(d=>{
        const inPos=trades.some(t=>d.date>=t.entryDate&&d.date<=t.exitDate)
        if(showMode==='compound'){
          const t=trades.filter(x=>x.exitDate<=d.date)
          if(t.length) lastCap=t[t.length-1].capitalTras
          else lastCap=capitalIni
        } else { lastCap=capitalIni }
        return{time:d.date,value:inPos?lastCap:0}
      })
      // Area series for smooth filled look
      const area=chart.addAreaSeries({
        topColor:`${color}0.5)`,
        bottomColor:`${color}0.03)`,
        lineColor:`${color}0.9)`,
        lineWidth:1,
        crosshairMarkerVisible:false,
        lastValueVisible:false,priceLineVisible:false,
      })
      area.setData(barData)
      if(syncRef?.current){
        const syncId=Symbol()
        const unsub=chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(!range||syncRef.current.syncing||!movidoPorTi(chart)) return   // §361: solo si lo mueves tú
          syncRef.current.syncing=true
          syncRef.current.listeners.forEach(fn=>{if(fn.id!==syncId)try{fn.handler(range)}catch(_){}})
          syncRef.current.syncing=false
        })
        const handler=(range)=>{try{chart.timeScale().setVisibleRange(range)}catch(_){}}
        syncRef.current.listeners.push({id:syncId,handler})
        chart.__syncCleanup=()=>{try{unsub()}catch(_){};if(syncRef.current)syncRef.current.listeners=syncRef.current.listeners.filter(e=>e.id!==syncId)}
      }
      chart.timeScale().fitContent()
      if(roRef.current){try{roRef.current.disconnect()}catch(_){}}
      const ro=new ResizeObserver(()=>{try{if(!ref.current||!chartRef.current)return;const w=ref.current.clientWidth;if(w>0)chartRef.current.applyOptions({width:w})}catch(_){}})
      ro.observe(ref.current)
      roRef.current=ro
    })
    return()=>{
      cancelled=true
      if(roRef.current){try{roRef.current.disconnect()}catch(_){};roRef.current=null}
      if(chartRef.current){try{chartRef.current.__syncCleanup?.()}catch(_){};try{chartRef.current.remove()}catch(_){};chartRef.current=null}
    }
  },[trades,chartData,showMode,capitalIni,axisWidth])
  return <div ref={ref} style={{minHeight:100}}/>
}

// ── McOccupancyChart — MC capital empleado, multi-series ──
export function McOccupancyChart({series=[], capitalIni, syncRef, axisWidth=72}) {
  const ref=useRef(null), chartRef=useRef(null), roRef=useRef(null)
  useEffect(()=>{
    const validSeries=series.filter(s=>s.occupancyCurve?.length)
    if(!ref.current||!validSeries.length||ref.current.clientWidth<=0) return
    let cancelled=false
    cargaGraficos().then(({createChart,CrosshairMode})=>{
      if(cancelled) return
      if(chartRef.current){chartRef.current.__syncCleanup?.();chartRef.current.remove();chartRef.current=null}
      if(!ref.current||ref.current.clientWidth<=0) return
      const chart=createChart(ref.current,{
        width:ref.current.clientWidth,height:100,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0'},
        grid:{vertLines:{color:'transparent'},horzLines:{color:'rgba(26,45,69,0.4)'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45',minimumWidth:axisWidth,scaleMargins:{top:0.08,bottom:0.0}},
        timeScale:{borderColor:'#1a2d45',timeVisible:false},
        localization:{priceFormatter:(price)=>{
          const abs=Math.abs(price)
          if(abs>=1000000) return (price/1000000).toFixed(1)+'M'
          if(abs>=1000)    return (price/1000).toFixed(0)+'k'
          return price.toFixed(0)
        }},
      })
      ruedaTrasClic(chart)   // §362: la rueda, solo tras un clic en el gráfico
      chartRef.current=chart
      // One area series per strategy entry
      validSeries.forEach(s=>{
        const color=s.color
        const area=chart.addAreaSeries({
          lineColor:color,topColor:`${color}55`,bottomColor:`${color}08`,
          lineWidth:2,lastValueVisible:true,priceLineVisible:false,
          priceFormat:{type:'price',precision:0,minMove:1},
        })
        // occupancyCurve.value ya son euros reales actualizados a mercado (no porcentaje)
        area.setData(s.occupancyCurve.map(p=>({time:p.date,value:p.value})))
      })
      // Sync
      if(syncRef?.current){
        const syncId=Symbol()
        const unsub=chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(!range||syncRef.current.syncing||!movidoPorTi(chart)) return   // §361: solo si lo mueves tú
          syncRef.current.syncing=true
          syncRef.current.listeners.forEach(fn=>{if(fn.id!==syncId)try{fn.handler(range)}catch(_){}})
          syncRef.current.syncing=false
        })
        const handler=(range)=>{try{chart.timeScale().setVisibleRange(range)}catch(_){}}
        syncRef.current.listeners.push({id:syncId,handler})
        chart.__syncCleanup=()=>{try{unsub()}catch(_){};if(syncRef.current)syncRef.current.listeners=syncRef.current.listeners.filter(e=>e.id!==syncId)}
      }
      chart.timeScale().fitContent()
      if(roRef.current){try{roRef.current.disconnect()}catch(_){}}
      const ro=new ResizeObserver(()=>{try{if(!ref.current||!chartRef.current)return;const w=ref.current.clientWidth;if(w>0)chartRef.current.applyOptions({width:w})}catch(_){}})
      ro.observe(ref.current)
      roRef.current=ro
    })
    return()=>{
      cancelled=true
      if(roRef.current){try{roRef.current.disconnect()}catch(_){};roRef.current=null}
      if(chartRef.current){try{chartRef.current.__syncCleanup?.()}catch(_){};try{chartRef.current.remove()}catch(_){};chartRef.current=null}
    }
  },[series,capitalIni,syncRef,axisWidth])
  return <div ref={ref} style={{minHeight:100}}/>
}

// ── StratCompareChart — multiple strategy equity curves ──────────────────────
// `formato` decide cómo se rotulan los valores. 'eur' es lo de siempre —miles como k, millones como M,
// sin decimales— y es el valor por defecto, así que los usos existentes no cambian ni se enteran. 'pct'
// rotula porcentajes con un decimal, para curvas que no son dinero sino rendimiento.
export function StratCompareChart({curves,capitalIni,showMaxDD=true,chartHeight=300,syncRef,onReady,onAxisWidth,afterTax=false,formato='eur'}) {
  const esPct=formato==='pct'
  const ref=useRef(null),chartRef=useRef(null),roRef=useRef(null)
  useEffect(()=>{
    if(!ref.current||!curves?.length||ref.current.clientWidth<=0) return
    let cancelled=false
    cargaGraficos().then(({createChart,CrosshairMode,LineStyle})=>{
      if(cancelled) return
      if(chartRef.current){chartRef.current.__syncCleanup?.();chartRef.current.remove();chartRef.current=null}
      if(!ref.current||ref.current.clientWidth<=0) return
      const chart=createChart(ref.current,{
        width:ref.current.clientWidth,height:chartHeight,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0'},
        grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45'},
        timeScale:{borderColor:'#1a2d45',timeVisible:false},
        localization:{priceFormatter:(price)=>{
          if(esPct) return price.toFixed(1)+'%'
          const abs=Math.abs(price)
          if(abs>=1000000) return (price/1000000).toFixed(1)+'M'
          if(abs>=1000)    return (price/1000).toFixed(0)+'k'
          return price.toFixed(0)
        }},
      })
      ruedaTrasClic(chart)   // §362: la rueda, solo tras un clic en el gráfico
      chartRef.current=chart
      // Línea de referencia: el nivel de "ni gano ni pierdo" de lo que dibujan las series. Con series de
      // patrimonio es el capital inicial; con series de beneficio, que arrancan en cero, quien llama pasa
      // un CERO y la línea va en cero, que es igual de válido. La guarda mira solo que haya datos, nunca
      // el valor: un `if(capitalIni)` trataría ese cero como ausente y se cargaría la referencia.
      // Ojo: esta línea es una fuente más del price scale, así que el autoescalado obliga al eje a
      // contenerla. Por eso importa que valga cero y no 10.000 cuando las series son beneficio.
      const base=curves.find(c=>c.data?.length)?.data
      if(base?.length) chart.addLineSeries({color:'#2a3f55',lineWidth:1,lineStyle:LineStyle.Dotted,lastValueVisible:false,priceLineVisible:false})
        .setData([{time:base[0].date,value:capitalIni},{time:base[base.length-1].date,value:capitalIni}])
      const _seriesEntries=[]
      curves.forEach(c=>{
        if(!c.show||!c.data?.length) return
        const _s=chart.addLineSeries({color:c.color,lineWidth:2,lastValueVisible:true,priceLineVisible:false,
          lineStyle:c.dashed?LineStyle.Dashed:LineStyle.Solid,
          priceFormat:esPct?{type:'price',precision:1,minMove:0.1}:{type:'price',precision:0,minMove:1}})
        _s.setData(c.data.map(p=>({time:p.date,value:p.value})))
        _seriesEntries.push({s:_s,color:c.color,name:c.name,taxByDate:afterTax?c.taxByDate:null})
      })
      // Tooltip crosshair: muestra valor exacto sin decimales al hacer hover
      ref.current.querySelectorAll('.lw-eq-tip').forEach(el=>el.remove())
      const _tip=document.createElement('div');_tip.className='lw-eq-tip'
      Object.assign(_tip.style,{position:'absolute',display:'none',background:'rgba(10,20,35,0.92)',border:'1px solid #1a2d45',borderRadius:'6px',padding:'6px 10px',fontSize:'12px',color:'#e0e8f0',pointerEvents:'none',zIndex:'100',whiteSpace:'nowrap',fontFamily:'"JetBrains Mono","Fira Code",monospace'})
      ref.current.appendChild(_tip)
      chart.subscribeCrosshairMove(param=>{
        if(!param.point||!param.seriesData?.size){_tip.style.display='none';return}
        const lines=[]
        const _tk=afterTax?normalizeTime(param.time):''
        deMasAMenos(_seriesEntries,param).forEach(({s,color,name,taxByDate})=>{const d=param.seriesData.get(s);if(d?.value!=null){lines.push(`<span style="color:${color}">${name}: ${esPct?d.value.toFixed(1)+'%':Math.round(d.value).toLocaleString('es-ES')+'€'}</span>`);if(_tk)lines.push(...taxTooltipLines(taxByDate,_tk,color))}})
        if(!lines.length){_tip.style.display='none';return}
        _tip.innerHTML=THtml(lines.join('<br>'));_tip.style.display='block'
        const _cw=ref.current.offsetWidth,_tw=_tip.offsetWidth||160,_goLeft=param.point.x+_tw+20>_cw
        _tip.style.left=(_goLeft?param.point.x-_tw-10:param.point.x+15)+'px';_tip.style.top=Math.max(0,param.point.y-10)+'px'
      })
      if(showMaxDD){
        const addDD=(curve,date,dd,color)=>{
          if(!date||!dd||!curve?.length||!curve[0]) return
          let peak={date:curve[0].date,value:curve[0].value}
          for(const p of curve){if(!p)continue;if(p.date>date)break;if(p.value>peak.value)peak=p}
          const trough=curve.find(p=>p.date===date)
          if(!trough||peak.date===trough.date) return
          const s=chart.addLineSeries({color,lineWidth:1,lineStyle:LineStyle.Dashed,lastValueVisible:false,priceLineVisible:false})
          s.setData([{time:peak.date,value:peak.value},{time:trough.date,value:trough.value}])
          s.setMarkers([{time:trough.date,position:'belowBar',color,shape:'circle',size:0,text:`↓ -${dd.toFixed(1)}%`}])
        }
        curves.forEach(c=>{
          if(!c.show||!c.data?.length||!c.maxDD||!c.maxDDDate) return
          addDD(c.data,c.maxDDDate,c.maxDD,c.color)
        })
      }
      if(syncRef?.current){
        const syncId=Symbol()
        const unsub=chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(!range||syncRef.current.syncing||!movidoPorTi(chart)) return   // §361: solo si lo mueves tú
          syncRef.current.syncing=true
          syncRef.current.listeners.forEach(fn=>{if(fn.id!==syncId)try{fn.handler(range)}catch(_){}})
          syncRef.current.syncing=false
        })
        const handler=(range)=>{try{chart.timeScale().setVisibleRange(range)}catch(_){}}
        syncRef.current.listeners.push({id:syncId,handler})
        chart.__syncCleanup=()=>{try{unsub()}catch(_){};if(syncRef.current)syncRef.current.listeners=syncRef.current.listeners.filter(e=>e.id!==syncId)}
      }
      chart.timeScale().fitContent()
      if(onReady) onReady({fitAll:()=>{try{chart.timeScale().fitContent()}catch(_){}},getPriceScaleWidth:()=>{try{return chart.priceScale('right').width()}catch(_){return 0}}})
      const reportW=()=>{try{const w=chart.priceScale('right').width();if(w>0)onAxisWidth?.(w)}catch(_){}}
      requestAnimationFrame(()=>requestAnimationFrame(reportW))
      if(roRef.current){try{roRef.current.disconnect()}catch(_){}}
      const ro=new ResizeObserver(()=>{if(ref.current&&chartRef.current){try{chart.applyOptions({width:ref.current.clientWidth})}catch(_){};requestAnimationFrame(reportW)}})
      ro.observe(ref.current)
      roRef.current=ro
    })
    return()=>{
      cancelled=true
      if(roRef.current){try{roRef.current.disconnect()}catch(_){};roRef.current=null}
      if(chartRef.current){try{chartRef.current.__syncCleanup?.()}catch(_){};try{chartRef.current.remove()}catch(_){};chartRef.current=null}
    }
  },[curves,capitalIni,showMaxDD,afterTax,esPct])
  useEffect(()=>{
    if(chartRef.current) try{chartRef.current.applyOptions({height:chartHeight})}catch(_){}
  },[chartHeight])
  return <div ref={ref} style={{minHeight:chartHeight,position:'relative'}}/>
}

// ── AssetSignalChart — candles + strategy entry/exit markers, lazy-loaded ──
// stratSignals: [{id, name, color, entries:[{date,price}], exits:[{date,price}]}]
// syncRef: {isSyncing:bool, charts:[], lastRange} — shared across all instances for logical-range sync
const _MONO='"Roboto Mono",monospace'
// `rangoVisible` {from,to} acota el rango que se ve al construir el chart. Sin él se hace fitContent, que
// es lo de siempre y lo que hace la parrilla. Sirve para dejar fuera las velas posteriores al periodo
// simulado: /api/chartdata solo sabe descargar hacia atrás desde hoy, así que en modo Fechas trae de más.
// `indicadores` [{name,color,lineWidth,data:[{time,value}]}] y `zonasFiltro` [{from,to}] son OPCIONALES:
// sin ellas el componente hace exactamente lo de siempre, que es lo que sigue haciendo la parrilla.
// `intervalo` decide en qué marco temporal se piden las velas. 'diario' por defecto, que es lo que sigue
// pidiendo la parrilla: solo el gráfico del activo seleccionado pide el del backtest.
// `verEtiquetas` enciende las etiquetas fijas sobre las operaciones. Se lee por REF dentro del dibujo
// para que alternarlo no toque la descarga de velas: esa petición depende de symbol, years e intervalo, y
// de nada más.
// §294: la estrategia del gráfico del valor elegido del Backtesting ({ def, valores }), sin tocar la pieza de sus resultados: la pone
// pages/index.js alrededor de «La cartera por dentro» (solo con «Indicadores» encendido) y la lee el gráfico de ese valor ('__sel__').
export const EstrategiaGraficoCtx = createContext(null)
export function AssetSignalChart({symbol,stratSignals,years=5,height=400,syncRef,onReady,rangoVisible=null,
  indicadores=null,zonasFiltro=null,intervalo='diario',verEtiquetas=true,ruedaTrasClic=true,estrategia=null,hasta=null,colorZonas='rgba(255,80,80,0.13)'}) {
  // §345 (docs/builder.md): colorZonas = el color de las franjas de zonasFiltro (por defecto, el rojo de siempre); en stratSignals, una señal
  // con `texto` enseña ese texto en la cabecera en lugar de las cuentas de operaciones (las reglas de un plan no tienen operaciones).
  // §344 (docs/builder.md): hasta = 'aaaa-mm-dd' (opcional): sin velas después de ese día (el último del plan). Sin él, como siempre.
  // §294 (docs/builder.md): estrategia = { def, valores } (opcional; el que llama la memoriza). Con ella, los indicadores que usa su regla con la
  // pieza común (lib/indicadoresGrafico.js): sobre las velas (si no llegan ya en `indicadores`) y los osciladores en paneles debajo, alineados
  // vela a vela con el gráfico. Sin ella, como siempre.
  const ctxEst=useContext(EstrategiaGraficoCtx)
  const est=estrategia||(stratSignals?.length===1&&stratSignals[0]?.id==='__sel__'?ctxEst:null)
  const panelDivsRef=useRef({})
  const panelChartsRef=useRef([])
  // §167 (docs/builder.md): con ruedaTrasClic, la rueda del ratón NO mueve ni acerca el gráfico hasta hacer clic en él (así se puede bajar por
  // la página sin acercarlo sin querer); al salir del gráfico, se vuelve a apagar. Sin la prop, como siempre.
  const [ruedaActiva,setRuedaActiva]=useState(false)
  const ponRueda=(si)=>{ setRuedaActiva(si); try{chartRef.current?.applyOptions({handleScroll:{mouseWheel:si},handleScale:{mouseWheel:si}})}catch(_){} }
  const containerRef=useRef(null)
  const chartDivRef=useRef(null)
  const chartRef=useRef(null)
  const svgRef=useRef(null)
  const candlesRef=useRef(null)
  const tradeSeriesMapRef=useRef(new Map())
  const indSeriesRef=useRef([])          // series de indicadores, para soltarlas en la limpieza
  const tipRef=useRef(null)              // globo de la operación señalada
  const verEtiquetasRef=useRef(verEtiquetas)
  const redibujaEtiquetasRef=useRef(null)
  // Alternar las etiquetas NO reconstruye el chart —eso perdería el zoom— ni vuelve a pedir velas: se
  // actualiza el ref que lee el dibujo y se redibuja la capa SVG, que es lo único que cambia.
  useEffect(()=>{ verEtiquetasRef.current=verEtiquetas; redibujaEtiquetasRef.current?.() },[verEtiquetas])
  const roRef=useRef(null)
  const pedidoRef=useRef(null)     // clave `símbolo|años` de la última descarga pedida
  const [inView,setInView]=useState(false)
  const [ohlcv,setOhlcv]=useState(null)
  const [loading,setLoading]=useState(false)
  const [err,setErr]=useState(null)
  const grafEst=useMemo(()=>{ if(!est?.def||!ohlcv?.length) return null; try{ return graficoIndicadores(est.def,ohlcv,est.valores||{}) }catch(_){ return null } },[est,ohlcv])
  const panelesEst=useMemo(()=>{ const m=new Map(); for(const s of grafEst?.series||[]){ if((s.panel||'precio')==='precio') continue; if(!m.has(s.panel)) m.set(s.panel,{id:s.panel,nombre:s.nombre.split(' · ')[0],niveles:[],series:[]}); const p=m.get(s.panel); p.series.push(s); for(const n of s.niveles||[]) p.niveles.push(n) } return [...m.values()] },[grafEst])

  // Lazy: IntersectionObserver — trigger when container scrolls near viewport
  useEffect(()=>{
    if(!containerRef.current) return
    const obs=new IntersectionObserver(([e])=>{
      if(e.isIntersecting){setInView(true);obs.disconnect()}
    },{rootMargin:'200px'})
    obs.observe(containerRef.current)
    return()=>obs.disconnect()
  },[])

  // Descarga de OHLCV. La carga perezosa solo gobierna la PRIMERA: a partir de ahí, cambiar de símbolo o
  // de años vuelve a pedir datos. Antes la guarda era `ohlcv!==null`, así que el componente se quedaba con
  // las velas del primer símbolo que hubiera cargado aunque luego le pasaran otro —y el panel de activo
  // seleccionado, que reutiliza la misma instancia, enseñaba las velas del activo anterior—.
  // `pedidoRef` guarda la clave realmente pedida, en un ref y no en una variable de cierre: una respuesta
  // que llega tarde compara contra el valor VIGENTE y se descarta si ya manda otro símbolo.
  useEffect(()=>{
    if(!inView) return
    const clave=`${symbol}|${years}|${intervalo}|${hasta||""}`
    if(pedidoRef.current===clave) return        // ya pedida: en vuelo o ya servida
    pedidoRef.current=clave
    // Vaciar antes de pedir: el efecto del chart depende de `ohlcv`, así que su limpieza tira el gráfico
    // anterior y la vista pasa a "Cargando". Sin esto quedarían a la vista las velas del símbolo viejo.
    setOhlcv(null); setErr(null); setLoading(true)
    fetch(`/api/chartdata?symbol=${encodeURIComponent(symbol)}&years=${years}&intervalo=${encodeURIComponent(intervalo)}`)
      .then(r=>r.json())
      .then(d=>{
        if(pedidoRef.current!==clave) return     // llegó tarde: ya se pidió otro símbolo
        if(d.error) throw new Error(d.error)
        setOhlcv(Array.isArray(d)?(hasta?d.filter(v=>v.date<=hasta):d):[])
        setLoading(false)
      })
      .catch(e=>{ if(pedidoRef.current!==clave) return; setErr(e.message); setLoading(false) })
  },[inView,symbol,years,intervalo,hasta])

  // Build/rebuild chart when data or signals change
  useEffect(()=>{
    if(!ohlcv?.length||!chartDivRef.current||chartDivRef.current.clientWidth<=0) return
    let cancelled=false
    cargaGraficos().then(({createChart,CrosshairMode})=>{
      if(cancelled) return
      // Cleanup previous instance and remove from sync group
      if(chartRef.current){chartRef.current.__syncCleanup?.();chartRef.current.remove();chartRef.current=null}
      tradeSeriesMapRef.current=new Map()   // las series del símbolo anterior ya no existen
      if(!chartDivRef.current||chartDivRef.current.clientWidth<=0) return
      const chart=createChart(chartDivRef.current,{
        width:chartDivRef.current.clientWidth,height,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0'},
        grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45',scaleMargins:{top:0.15,bottom:0.05}},
        timeScale:{borderColor:'#1a2d45',timeVisible:false},
        handleScroll:{mouseWheel:!ruedaTrasClic,pressedMouseMove:true},
        handleScale:{mouseWheel:!ruedaTrasClic,pinch:true},
      })
      chartRef.current=chart
      const candles=chart.addCandlestickSeries({
        upColor:'#00e5a0',downColor:'#ff4d6d',
        borderUpColor:'#00e5a0',borderDownColor:'#ff4d6d',
        wickUpColor:'#3a7a6a',wickDownColor:'#7a3a4a',
      })
      candles.setData(ohlcv.map(d=>({time:d.date,open:d.open,high:d.high,low:d.low,close:d.close})))
      candlesRef.current=candles

      // ── Diagonal trade lines (MEJORA 1) ──
      tradeSeriesMapRef.current=new Map()
      stratSignals.forEach(s=>{
        ;(s.trades||[]).forEach(t=>{
          if(!t.entryDate||!t.exitDate||!t.entryPx||!t.exitPx) return
          const color=t.pnlPct>=0?'#00e5a0':'#ff4d6d'
          try{
            const ls=chart.addLineSeries({color,lineWidth:2,lastValueVisible:false,priceLineVisible:false})
            ls.setData([{time:t.entryDate,value:t.entryPx},{time:t.exitDate,value:t.exitPx}])
            tradeSeriesMapRef.current.set(t.n,{series:ls,color})
          }catch(_){}
        })
      })

      // ── Entry/exit arrows + midpoint labels (MEJORA 2) ──
      const markers=[]
      stratSignals.forEach(s=>{
        const ec=s.entryColor||s.color, xc=s.exitColor||s.color
        ;(s.entries||[]).forEach(e=>{
          markers.push({time:e.date,position:'belowBar',color:ec,shape:'arrowUp',text:'',size:1})
        })
        ;(s.exits||[]).forEach(e=>{
          markers.push({time:e.date,position:'aboveBar',color:xc,shape:'arrowDown',text:'',size:1})
        })
      })
      markers.sort((a,b)=>a.time.localeCompare(b.time))
      if(markers.length) candles.setMarkers(markers)

      // ── Highlight function (MEJORA 3) ──
      const highlightTrade=n=>{
        const entry=tradeSeriesMapRef.current.get(n)
        if(!entry) return
        try{
          entry.series.applyOptions({color:'#FFD700'})
          setTimeout(()=>{try{entry.series.applyOptions({color:entry.color})}catch(e){if(!e.message?.includes('disposed'))throw e}},2000)
        }catch(e){if(!e.message?.includes('disposed'))throw e}
      }
      onReady?.({chart,highlightTrade})

      // ── Etiquetas compactas de operación ─────────────────────────────────────────────────
      // Una línea con el porcentaje y nada más, centrada en horizontal sobre su operación —a media
      // distancia entre entrada y salida— y colocada en vertical en la BANDA DESPEJADA de arriba, no a la
      // altura del precio: ahí caía justo encima de las velas y no se distinguía ni la etiqueta ni la
      // vela. Lo demás —fechas, precios, euros, duración— vive en el globo del cursor.
      // Solapes: se comprueba la CAJA entera, en x y en y, contra las ya colocadas, y la etiqueta baja en
      // saltos desde la banda superior hasta encontrar hueco.
      const drawTradeLabels=()=>{
        const svg=svgRef.current
        if(!svg||!candlesRef.current||!chartRef.current) return
        svg.querySelectorAll('.trade-label').forEach(el=>el.remove())
        if(!verEtiquetasRef.current) return
        const NS='http://www.w3.org/2000/svg'
        const ts=chartRef.current.timeScale()
        const chartH=chartDivRef.current?.clientHeight||height
        // El eje de precios ocupa una franja a la derecha DENTRO del mismo div: sin descontarla, una
        // etiqueta del final del periodo queda partida por él.
        const anchoEje=(()=>{try{return chartRef.current.priceScale('right').width()||0}catch(_){return 0}})()
        const chartW=Math.max(60,(chartDivRef.current?.clientWidth||800)-anchoEje)
        // ALTO_EJE reserva la banda del eje de fechas: una etiqueta ahí abajo se lee encima de los meses.
        const BOX_H=14, PASO=BOX_H+3, MARGIN=6, ALTO_EJE=26, INTENTOS=4
        const yMin=MARGIN+BOX_H/2, yMax=chartH-ALTO_EJE-BOX_H/2
        const colocadas=[]
        const solapa=(a,b)=>a.x1<b.x2+3&&a.x2>b.x1-3&&a.y1<b.y2+2&&a.y2>b.y1-2
        stratSignals.forEach(s=>{
          ;(s.trades||[]).forEach(t=>{
            if(!t.entryDate||!t.exitDate) return
            try{
              const x1=ts.timeToCoordinate(t.entryDate), x2=ts.timeToCoordinate(t.exitDate)
              // Con el tramo medio fuera de pantalla sigue habiendo etiqueta: se centra en lo que se vea.
              if(x1==null&&x2==null) return
              const cxCrudo=(x1!=null&&x2!=null)?(x1+x2)/2:(x1??x2)
              const isWin=t.pnlPct>=0
              const bc=isWin?(s.color||'#00e5a0'):'#ff4d6d'
              const txt=`${t.pnlPct>=0?'+':''}${(t.pnlPct||0).toFixed(1)}%`
              const w=txt.length*6.2+10            // ancho ajustado al contenido real
              // Acotada a los lados: ni medio cortada por el borde ni pisando el eje de precios.
              const cx=Math.min(Math.max(cxCrudo,w/2+2),chartW-w/2-2)
              // Siempre desde la banda de arriba y bajando: es la zona despejada del gráfico, por encima
              // del recorrido del precio. Ganadoras y perdedoras comparten banda; las distingue el color.
              let caja=null
              for(let i=0;i<INTENTOS;i++){
                const y=Math.min(Math.max(yMin+i*PASO,yMin),yMax)
                const c={x1:cx-w/2,x2:cx+w/2,y1:y-BOX_H/2,y2:y+BOX_H/2,y}
                if(!colocadas.some(o=>solapa(c,o))){ caja=c; break }
              }
              // Sin hueco tras cuatro intentos se omite: apilar cajas ilegibles no informa, y el globo del
              // cursor sigue teniendo todos los datos de esa operación.
              if(!caja) return
              colocadas.push(caja)
              const g=document.createElementNS(NS,'g')
              g.setAttribute('class','trade-label'); g.setAttribute('pointer-events','none')
              const rect=document.createElementNS(NS,'rect')
              // Relleno al 40 % en vez del 13 %, y borde de 1,5: la caja se separa de las velas sin tapar
              // el gráfico. `cc` es el hex de 2 dígitos de la opacidad.
              const fill=(bc.length===7&&bc.startsWith('#'))?bc+'66':'rgba(0,229,160,0.40)'
              Object.entries({x:caja.x1,y:caja.y1,width:w,height:BOX_H,fill,
                rx:'3',stroke:bc,'stroke-width':'1.5'}).forEach(([k,v])=>rect.setAttribute(k,T(v)))
              g.appendChild(rect)
              const el=document.createElementNS(NS,'text')
              // Texto en casi blanco, como hace CandleChart en sus etiquetas. Iba del MISMO color que el
              // relleno y que el borde, así que el porcentaje se leía mal contra su propia caja. El color
              // del resultado sigue estando: lo llevan el borde y el fondo.
              Object.entries({x:cx,y:caja.y+3.5,'font-size':'9','font-family':_MONO,
                'text-anchor':'middle',fill:'#f2f7ff','font-weight':'700'}).forEach(([k,v])=>el.setAttribute(k,T(v)))
              el.textContent=txt
              g.appendChild(el)
              svg.appendChild(g)
            }catch(_){}
          })
        })
      }

      // ── Globo de la operación señalada ───────────────────────────────────────────────────
      // Mismo patrón y mismo estilo que el de CandleChart en la vista de activo: un div absoluto junto al
      // cursor, con el borde del color del resultado.
      // CRITERIO con operaciones solapadas: gana la que CONTIENE la fecha del cursor y, entre varias, la
      // de entrada MÁS RECIENTE, que es la que el usuario acaba de ver abrirse.
      chartDivRef.current.parentElement?.querySelectorAll('.lw-trade-tip').forEach(el=>el.remove())
      const _tip=document.createElement('div'); _tip.className='lw-trade-tip'
      Object.assign(_tip.style,{position:'absolute',display:'none',background:'rgba(8,12,20,0.96)',
        border:'1px solid #00e5a0',borderRadius:'6px',padding:'8px 12px',fontFamily:_MONO,fontSize:'11px',
        color:'#e2eaf5',pointerEvents:'none',zIndex:'15',minWidth:'210px',boxShadow:'0 4px 20px rgba(0,0,0,0.5)'})
      chartDivRef.current.parentElement?.appendChild(_tip)
      tipRef.current=_tip
      const _fecha=(d)=>{const p=String(d).split('-');return `${p[2]}/${p[1]}/${p[0]}`}
      const _dias=(a,b)=>Math.max(1,Math.round((new Date(b)-new Date(a))/86400000))
      const _num=(v)=>v==null?'—':Number(v).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})
      // Un guion antes que un número inventado: si falta el capital, se dice que falta.
      const _eur=(v)=>Number.isFinite(v)?'€'+Math.round(v).toLocaleString('es-ES'):'—'
      const _fila=(k,v,col)=>`<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">${k}</span><b style="color:${col||'#e2eaf5'}">${v}</b></div>`
      chart.subscribeCrosshairMove(param=>{
        if(!param.point||param.time==null){_tip.style.display='none';return}
        const hoy=normalizeTime(param.time)
        let mejor=null
        stratSignals.forEach(s=>{
          ;(s.trades||[]).forEach(t=>{
            if(!t.entryDate||!t.exitDate) return
            if(t.entryDate<=hoy&&hoy<=t.exitDate&&(!mejor||t.entryDate>mejor.entryDate)) mejor=t
          })
        })
        if(!mejor){_tip.style.display='none';return}
        const bc=mejor.pnlPct>=0?'#00e5a0':'#ff4d6d'
        // P&L en compuesto: capital final − capital inicial. Antes era pnlSimple, medido sobre la
        // asignación fija, mientras las dos filas de arriba ya venían en compuesto.
        const pnlComp=(Number.isFinite(mejor.inversion)&&Number.isFinite(mejor.resultado))
          ? mejor.resultado-mejor.inversion : null
        _tip.style.borderColor=T(bc)
        _tip.innerHTML=
          THtml(`<div style="font-size:10px;color:#7a9bc0;margin-bottom:5px">#${mejor.n} · ${_fecha(mejor.entryDate)} → ${_fecha(mejor.exitDate)}</div>`+
          _fila('Capital inicial',_eur(mejor.inversion))+
          _fila('Capital final',_eur(mejor.resultado))+
          _fila('Rendimiento',`${mejor.pnlPct>=0?'+':''}${(mejor.pnlPct||0).toFixed(2)}%`,bc)+
          _fila('P&L',pnlComp==null?'-':`${pnlComp>=0?'+':'-'}€${Math.round(Math.abs(pnlComp)).toLocaleString('es-ES')}`,bc)+
          _fila('Días',String(_dias(mejor.entryDate,mejor.exitDate)))+
          // DRAWDOWN DE LA OPERACIÓN: lo que llegó a sufrir mientras estaba abierta, del máximo al
          // mínimo POSTERIOR a ese máximo (lib/ddOperacion.js). Es otra cosa que la cesión de abajo,
          // y por eso van las dos: una dice cuánto se sufrió y la otra cuánto se dejó sin cobrar.
          (Number.isFinite(mejor.ddOperacion)
            ? _fila('DD operación',`${mejor.ddOperacion.toFixed(2)}%`,mejor.ddOperacion<-0.005?'#ff4d6d':'#7a9bc0')
            : '')+
          // "Desde máximo", no "Max DD": esto NO es el drawdown de la tabla. Mide lo que la operación
          // devolvió entre su pico y su salida, con el punto final fijado en la salida.
          (Number.isFinite(mejor.cesionPct)
            ? _fila('Desde máximo',`${mejor.cesionPct.toFixed(2)}%`,mejor.cesionPct<-0.005?'#ff9a3c':'#7a9bc0')
              +`<div style="font-size:9px;color:#4a6a88;text-align:right;margin-top:1px">máx ${_num(mejor.maxPx)}${mejor.maxFecha?' · '+_fecha(mejor.maxFecha):''}</div>`
            : ''))
        const w=chartDivRef.current?.clientWidth||600
        _tip.style.display='block'
        _tip.style.left=((param.point.x+230>w)?Math.max(4,param.point.x-236):param.point.x+16)+'px'
        _tip.style.top=Math.max(4,param.point.y-70)+'px'
      })

      // ── Indicadores de la estrategia ──────────────────────────────────────────────────────
      // Series normales de lightweight-charts, no SVG: son datos con su escala, no decoración. Quedan
      // registradas para soltarlas en la limpieza del efecto, igual que los tramos de operación.
      indSeriesRef.current=[]
      ;(indicadores||[]).forEach(ind=>{
        if(!ind?.data?.length) return
        try{
          // Sin `title`: lightweight-charts lo flota junto al último punto de la serie, en medio del
          // área y encima de las velas. El nombre se pinta en la fila de leyenda de la cabecera.
          const s=chart.addLineSeries({color:ind.color||'#ffd166',lineWidth:ind.lineWidth||1,
            lastValueVisible:false,priceLineVisible:false})
          s.setData(ind.data)
          indSeriesRef.current.push(s)
        }catch(_){}
      })

      // §294: lo de la estrategia sobre las velas (si no llegó ya en `indicadores`) y sus osciladores en paneles, con la misma vela en cada
      // posición: los paneles siguen el desplazamiento y el zoom del gráfico (rango lógico).
      const aDatos=(vs)=>ohlcv.map((d,i)=>vs[i]!=null&&Number.isFinite(vs[i])?{time:d.date,value:vs[i]}:{time:d.date})
      if(!indicadores?.length) for(const s of (grafEst?.series||[]).filter(x=>(x.panel||'precio')==='precio')){
        try{ const ls=chart.addLineSeries({color:s.color||'#ffd166',lineWidth:1,lineType:s.escalera?1:0,lineStyle:s.punteada?2:0,lastValueVisible:false,priceLineVisible:false}); ls.setData(aDatos(s.valores||[])); indSeriesRef.current.push(ls) }catch(_){}
      }
      panelChartsRef.current.forEach(c=>{try{c.remove()}catch(_){}}); panelChartsRef.current=[]
      for(const p of panelesEst){
        try{   // §294: un panel que falle no rompe el gráfico
        const div=panelDivsRef.current[p.id]; if(!div||div.clientWidth<=0) continue
        const pc=createChart(div,{width:div.clientWidth,height:div.clientHeight||90,layout:{background:{color:'#080c14'},textColor:'#7a9bc0'},
          grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},rightPriceScale:{borderColor:'#1a2d45',minimumWidth:chart.priceScale('right').width()||60},
          timeScale:{visible:false},handleScroll:false,handleScale:false,crosshair:{mode:CrosshairMode.Normal}})
        for(const s of p.series){ try{
          const se=s.tipo==='histograma'?pc.addHistogramSeries({color:s.color,priceLineVisible:false,lastValueVisible:false}):pc.addLineSeries({color:s.color,lineWidth:1,priceLineVisible:false,lastValueVisible:false})
          se.setData(s.tipo==='histograma'?ohlcv.map((d,i)=>{const v=(s.valores||[])[i];return v!=null&&Number.isFinite(v)?{time:d.date,value:v,color:v>=0?'rgba(0,229,160,0.55)':'rgba(255,77,109,0.55)'}:{time:d.date}}):aDatos(s.valores||[]))
          if(s===p.series[0]) for(const n of p.niveles) se.createPriceLine({price:n.valor,color:'#7a9bc0',lineWidth:1,lineStyle:2,axisLabelVisible:true,title:n.texto||''})
        }catch(_){} }
        panelChartsRef.current.push(pc)
        }catch(_){}
      }
      if(panelChartsRef.current.length){
        const sigue=(r)=>{ if(r) panelChartsRef.current.forEach(c=>{try{c.timeScale().setVisibleLogicalRange(r)}catch(_){}}) }
        chart.timeScale().subscribeVisibleLogicalRangeChange(sigue)
        setTimeout(()=>sigue(chart.timeScale().getVisibleLogicalRange()),0)
      }

      // ── Franjas donde el filtro impedía entrar ────────────────────────────────────────────
      // Rectángulos en la capa SVG, no series: ocupan todo el alto y no deben participar en la escala de
      // precios. Mismo patrón que drawFilterZones de CandleChart, incluido el insertBefore para que
      // queden DETRÁS de marcadores y etiquetas.
      const drawFilterZones=()=>{
        const svg=svgRef.current
        if(!svg||!chartRef.current) return
        svg.querySelectorAll('.filter-zone').forEach(el=>el.remove())
        if(!zonasFiltro?.length) return
        const ts=chartRef.current.timeScale()
        const w=chartDivRef.current?.clientWidth||800
        const h=chartDivRef.current?.clientHeight||height
        const NSZ='http://www.w3.org/2000/svg'
        zonasFiltro.forEach(z=>{
          try{
            const x1=ts.timeToCoordinate(z.from), x2=ts.timeToCoordinate(z.to)
            if(x1==null&&x2==null) return
            const left=x1!=null?Math.max(0,x1):0
            const right=x2!=null?Math.min(w,x2):w
            if(right<=left) return
            const rect=document.createElementNS(NSZ,'rect')
            Object.entries({x:String(left),y:'0',width:String(right-left),height:String(h),
              fill:colorZonas,class:'filter-zone','pointer-events':'none'})
              .forEach(([k,v])=>rect.setAttribute(k,T(v)))
            svg.insertBefore(rect,svg.firstChild)
          }catch(_){}
        })
      }
      redibujaEtiquetasRef.current=drawTradeLabels
      const unsubLabels=chart.timeScale().subscribeVisibleTimeRangeChange(()=>setTimeout(()=>{drawTradeLabels();drawFilterZones()},30))

      // ── fitContent first, then apply sync range ──
      chart.timeScale().fitContent()
      if(rangoVisible?.from&&rangoVisible?.to){
        try{chart.timeScale().setVisibleRange({from:rangoVisible.from,to:rangoVisible.to})}catch(_){}
      }
      // ── Logical-range sync — set up AFTER data is loaded ──
      // Uses direct chart instance array + isSyncing flag to avoid callback-chain loops
      if(syncRef?.current){
        // Register this chart in the shared pool
        syncRef.current.charts.push(chart)
        // Subscribe to range changes — propagate to all peer charts directly
        const unsub=chart.timeScale().subscribeVisibleLogicalRangeChange(range=>{
          if(!range||syncRef.current.isSyncing) return
          syncRef.current.isSyncing=true
          syncRef.current.lastRange=range
          syncRef.current.charts.forEach(c=>{
            if(c!==chart) try{c.timeScale().setVisibleLogicalRange(range)}catch(_){}
          })
          syncRef.current.isSyncing=false
        })
        // Late-join: snap immediately to the group's current zoom level
        if(syncRef.current.lastRange){
          try{chart.timeScale().setVisibleLogicalRange(syncRef.current.lastRange)}catch(_){}
        }
        // Cleanup: deregister from pool and unsubscribe
        chart.__syncCleanup=()=>{
          try{unsub()}catch(_){}
          if(syncRef.current) syncRef.current.charts=syncRef.current.charts.filter(c=>c!==chart)
        }
      }
      setTimeout(()=>{drawTradeLabels();drawFilterZones()},100)
      if(roRef.current){try{roRef.current.disconnect()}catch(_){}}
      const ro=new ResizeObserver(()=>{
        if(chartDivRef.current&&chartRef.current){
          try{chart.applyOptions({width:chartDivRef.current.clientWidth})}catch(_){}
          setTimeout(()=>{drawTradeLabels();drawFilterZones()},30)
        }
      })
      ro.observe(chartDivRef.current)
      roRef.current=ro
    })
    return()=>{
      cancelled=true
      if(roRef.current){try{roRef.current.disconnect()}catch(_){};roRef.current=null}
      svgRef.current?.querySelectorAll('.trade-label').forEach(el=>el.remove())
      svgRef.current?.querySelectorAll('.filter-zone').forEach(el=>el.remove())
      if(tipRef.current){try{tipRef.current.remove()}catch(_){};tipRef.current=null}
      redibujaEtiquetasRef.current=null
      candlesRef.current=null
      tradeSeriesMapRef.current=new Map()
      indSeriesRef.current=[]
      panelChartsRef.current.forEach(c=>{try{c.remove()}catch(_){}}); panelChartsRef.current=[]
      if(chartRef.current){chartRef.current.__syncCleanup?.();try{chartRef.current.remove()}catch(_){};chartRef.current=null}
    }
  },[ohlcv,stratSignals,height,rangoVisible,indicadores,zonasFiltro,grafEst,panelesEst])

  return(
    <div ref={containerRef} data-mcsym={symbol} style={{borderBottom:'1px solid var(--border)',position:ruedaTrasClic?'relative':undefined}}
      onClick={ruedaTrasClic?()=>{ if(!ruedaActiva) ponRueda(true) }:undefined} onMouseLeave={ruedaTrasClic?()=>{ if(ruedaActiva) ponRueda(false) }:undefined}>
      {ruedaTrasClic&&<span data-rueda={ruedaActiva?'activa':'apagada'} style={{position:'absolute',right:70,bottom:34,zIndex:3,pointerEvents:'none',fontSize:11,padding:'2px 7px',borderRadius:4,
        background:ruedaActiva?'rgba(0,229,160,0.15)':'rgba(8,12,20,0.85)',color:ruedaActiva?'#00e5a0':'#7a9bc0',border:'1px solid #1a2d45'}}>{ruedaActiva?'Rueda: acercar y alejar · sal del gráfico para seguir bajando':'Haz clic en el gráfico para acercar con la rueda'}</span>}
      {/* Header: symbol + strategy signals */}
      <div style={{padding:'5px 12px',display:'flex',alignItems:'flex-start',gap:10,background:'#050c18',
        borderBottom:'1px solid var(--border)',flexWrap:'wrap'}}>
        <span style={{fontFamily:_MONO,fontSize:12,color:'#a8d8f0',fontWeight:700,flexShrink:0}}>{symbol}</span>
        <div style={{display:'flex',flexWrap:'wrap',gap:8,flex:1}}>
          {stratSignals.map(s=>(
            <span key={s.id} style={{fontFamily:_MONO,fontSize:10,color:s.color,display:'flex',alignItems:'center',gap:4,flexShrink:0}}>
              <span style={{fontWeight:600}}>{s.name}</span>
              <span style={{opacity:0.5}}>·</span>
              {/* Operaciones POSITIVAS y NEGATIVAS, no marcadores de entrada y salida: dos contadores de
                  flechas que siempre dan lo mismo no informan de nada. El dato sale de las operaciones que
                  el componente ya recibe. Un resultado exactamente cero cuenta como positivo. */}
              {s.texto?<span data-texto-senal=''>{s.texto}</span>:(()=>{
                const ops=s.trades||[]
                const gana=ops.filter(t=>(t?.pnlPct??0)>=0).length
                return(<>
                  <span style={{color:'#00e5a0',fontWeight:600}} title={`${gana} operaciones en positivo`}>▲{gana}</span>
                  <span style={{opacity:0.4}}>·</span>
                  <span style={{color:'#ff4d6d',fontWeight:600}} title={`${ops.length-gana} operaciones en negativo`}>▼{ops.length-gana}</span>
                </>)
              })()}
            </span>
          ))}
        </div>
      </div>
      {/* §294: los indicadores de la estrategia que se dibujan (sobre las velas y en paneles) */}
      {grafEst&&grafEst.series.length>0&&<div data-indicadores-estrategia='' style={{padding:'2px 12px',fontFamily:_MONO,fontSize:10,color:'#7a9bc0',background:'#050c18',borderBottom:'1px solid var(--border)'}}>Indicadores: {[...new Set(grafEst.series.map(x=>x.nombre.split(' · ')[0]))].join(' · ')}</div>}
      {/* Chart area */}
      {!inView?(
        <div style={{height,display:'flex',alignItems:'center',justifyContent:'center',color:'#1a2d45',fontFamily:_MONO,fontSize:10}}>···</div>
      ):loading?(
        <div style={{height,display:'flex',alignItems:'center',justifyContent:'center',color:'#4a6a88',fontFamily:_MONO,fontSize:10}}>Cargando {symbol}...</div>
      ):err?(
        <div style={{height,display:'flex',alignItems:'center',justifyContent:'center',color:'#ff4d6d',fontFamily:_MONO,fontSize:10}}>⚠ {err}</div>
      ):(
        <div style={{position:'relative',height}}>
          <div ref={chartDivRef} style={{height:'100%'}}/>
          <svg ref={svgRef} style={{position:'absolute',top:0,left:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:5}}/>
        </div>
      )}
      {inView&&!loading&&!err&&panelesEst.map(p=><div key={p.id} data-panel-indicador={p.id} style={{position:'relative',height:90,borderTop:'1px solid #1a2d45'}}>
        <div ref={el=>{ if(el) panelDivsRef.current[p.id]=el; else delete panelDivsRef.current[p.id] }} style={{height:'100%'}}/>
        <span style={{position:'absolute',left:8,top:3,zIndex:3,pointerEvents:'none',fontFamily:_MONO,fontSize:10,color:'#7a9bc0'}}>{p.nombre}</span>
      </div>)}
    </div>
  )
}
