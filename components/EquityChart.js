import { THtml } from '../lib/tono'   // §435: el tono claro
import { cargaGraficos } from '../lib/tono/graficos'   // §435
import { useRef, useEffect } from 'react'
import { movidoPorTi } from '../lib/movidoPorTi'
import { ruedaTrasClic } from '../lib/ruedaTrasClic'

// ── EquityChart — con curva compuesta ────────────────────────
export default function EquityChart({
  strategyCurve,bhCurve,sp500BHCurve,compoundCurve,
  maxDDStrategy,maxDDBH,maxDDSP500,maxDDCompound,
  maxDDStrategyDate,maxDDBHDate,maxDDSP500Date,maxDDCompoundDate,
  capitalIni,showStrategy,showBH,showSP500,showCompound,
  floatCurve,floatCompoundCurve,showFloat,maxDDFloat,maxDDFloatDate,maxDDFloatCompound,maxDDFloatCompoundDate,
  syncRef,chartHeight=260,onAxisWidth,
  nombres=null,conFecha=false   // §479 (Replay): { st, bh, sp } = cómo se llaman en el recuadro del ratón; conFecha = la fecha arriba
}) {
  const ref=useRef(null),chartRef=useRef(null),equityTooltipRef=useRef(null),roRef=useRef(null)
  useEffect(()=>{
    if(!ref.current||ref.current.clientWidth<=0) return
    let cancelled=false
    cargaGraficos().then(({createChart,CrosshairMode,LineStyle})=>{
      if(cancelled) return
      if(chartRef.current){chartRef.current.remove();chartRef.current=null}
      const chart=createChart(ref.current,{
        width:ref.current.clientWidth,height:chartHeight,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0',fontFamily:'-apple-system, BlinkMacSystemFont, Trebuchet MS, Roboto, Ubuntu, sans-serif'},
        grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45'},
        timeScale:{borderColor:'#1a2d45',timeVisible:typeof strategyCurve?.[0]?.date==='number'},   // con velas de horas (Replay), también la hora
      })
      ruedaTrasClic(chart)   // §362: la rueda, solo tras un clic en el gráfico
      chartRef.current=chart
      // Track series data by date for crosshair tooltip
      const equityDataByDate={}
      const trackSeries=(curve,key)=>{ curve?.forEach(p=>{ if(!equityDataByDate[p.date]) equityDataByDate[p.date]={}; equityDataByDate[p.date][key]=p.value }) }

      // When showFloat, swap Simple and Compound data with float versions
      const stCurve=(showFloat&&floatCurve?.length)?floatCurve:strategyCurve
      const coCurve=(showFloat&&floatCompoundCurve?.length)?floatCompoundCurve:compoundCurve
      const stDD=(showFloat&&floatCurve?.length)?maxDDFloat:maxDDStrategy
      const stDDDate=(showFloat&&floatCurve?.length)?maxDDFloatDate:maxDDStrategyDate
      const cDD=(showFloat&&floatCompoundCurve?.length)?maxDDFloatCompound:maxDDCompound
      const cDDDate=(showFloat&&floatCompoundCurve?.length)?maxDDFloatCompoundDate:maxDDCompoundDate
      if(showStrategy&&stCurve?.length){
        chart.addLineSeries({color:'#00d4ff',lineWidth:2,lastValueVisible:true,priceLineVisible:false})
          .setData(stCurve.map(p=>({time:p.date,value:p.value})))
        trackSeries(stCurve,'st')
      }
      if(showCompound&&coCurve?.length){
        chart.addLineSeries({color:'#00e5a0',lineWidth:2,lastValueVisible:true,priceLineVisible:false})
          .setData(coCurve.map(p=>({time:p.date,value:p.value})))
        trackSeries(coCurve,'co')
      }
      if(showBH&&bhCurve?.length){
        chart.addLineSeries({color:'#ffd166',lineWidth:2,lineStyle:LineStyle.Dashed,lastValueVisible:true,priceLineVisible:false})
          .setData(bhCurve.map(p=>({time:p.date,value:p.value})))
        trackSeries(bhCurve,'bh')
      }
      if(showSP500&&sp500BHCurve?.length){
        chart.addLineSeries({color:'#9b72ff',lineWidth:2,lineStyle:LineStyle.Dotted,lastValueVisible:true,priceLineVisible:false})
          .setData(sp500BHCurve.map(p=>({time:p.date,value:p.value})))
        trackSeries(sp500BHCurve,'sp')
      }
      const base=stCurve||coCurve||bhCurve||sp500BHCurve
      // V9.1052: color en hexadecimal (el valor de --text3). lightweight-charts no entiende 'var(--…)': al pintar lanza
      // «Cannot parse color» y el gráfico se queda sin ninguna línea (pasaba desde V9.992).
      if(base?.length)
        chart.addLineSeries({color:'#6a8aa8',lineWidth:1,lineStyle:LineStyle.Dotted,lastValueVisible:false,priceLineVisible:false})
          .setData([{time:base[0].date,value:capitalIni},{time:base[base.length-1].date,value:capitalIni}])
      const addDD=(curve,date,dd,color)=>{
        if(!date||!dd||!curve?.length||!curve[0]) return
        let peak={date:curve[0].date,value:curve[0].value}
        for(const p of curve){if(!p)continue;if(p.date>date)break;if(p.value>peak.value)peak=p}
        const trough=curve.find(p=>p.date===date)
        if(!trough||peak.date===trough.date) return
        const peakIdx=curve.findIndex(p=>p.date===peak.date)
        const troughIdx=curve.findIndex(p=>p.date===trough.date)
        const s=chart.addLineSeries({color,lineWidth:2,lastValueVisible:false,priceLineVisible:false})
        if(peakIdx>=0&&troughIdx>peakIdx){
          const midIdx=Math.round((peakIdx+troughIdx)/2)
          const midDate=curve[midIdx].date
          const midVal=(peak.value+trough.value)/2
          const eurAmt=Math.round(peak.value-trough.value)
          const label=`-${dd.toFixed(1)}% · -€${eurAmt.toLocaleString('es-ES')}`
          // Añadir midDate a los datos de la serie para anclar el marker en la línea
          s.setData([{time:peak.date,value:peak.value},{time:midDate,value:midVal},{time:trough.date,value:trough.value}])
          s.setMarkers([{time:midDate,position:'aboveBar',color,shape:'circle',size:0,text:label}])
        } else {
          s.setData([{time:peak.date,value:peak.value},{time:trough.date,value:trough.value}])
        }
      }
      if(showStrategy) addDD(stCurve,stDDDate,stDD,'#ff4d6d')
      if(showCompound) addDD(coCurve,cDDDate,cDD,'#00a870')
      if(showBH)       addDD(bhCurve,maxDDBHDate,maxDDBH,'#cc7a1a')
      if(showSP500)    addDD(sp500BHCurve,maxDDSP500Date,maxDDSP500,'#7b5fe0')
      // ── Cross-chart time sync ──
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
        chart.__syncCleanup=()=>{try{unsub()}catch(_){};if(syncRef.current) syncRef.current.listeners=syncRef.current.listeners.filter(e=>e.id!==syncId)}
      }
      // Crosshair tooltip — valores de cada curva al pasar el cursor
      chart.subscribeCrosshairMove(param=>{
        const tt=equityTooltipRef.current; if(!tt) return
        if(!param.time||!param.point){tt.style.display='none';return}
        const d=equityDataByDate[param.time]
        if(!d){tt.style.display='none';return}
        const rows=[]
        const MONO2='"JetBrains Mono",monospace'
        if(conFecha){ const t=param.time, f=typeof t==='number'?new Date(t*1000).toISOString().slice(0,16):String(t); rows.push(`<div style="color:#7a9bc0;margin-bottom:3px">${f.slice(8,10)}/${f.slice(5,7)}/${f.slice(0,4)}${f.length>10?' '+f.slice(11):''}</div>`) }
        const nRows=rows.length
        if(d.st!=null) rows.push(`<div style="display:flex;justify-content:space-between;gap:20px"><span style="color:#00d4ff">${nombres?.st||'Simple'}</span><b style="color:#00d4ff">€${d.st.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>`)
        if(d.co!=null) rows.push(`<div style="display:flex;justify-content:space-between;gap:20px"><span style="color:#00e5a0">Compuesta</span><b style="color:#00e5a0">€${d.co.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>`)
        if(d.bh!=null) rows.push(`<div style="display:flex;justify-content:space-between;gap:20px"><span style="color:#ffd166">${nombres?.bh||'B&H Activo'}</span><b style="color:#ffd166">€${d.bh.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>`)
        if(d.sp!=null) rows.push(`<div style="display:flex;justify-content:space-between;gap:20px"><span style="color:#9b72ff">${nombres?.sp||'B&H SP500'}</span><b style="color:#9b72ff">€${d.sp.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>`)
        if(rows.length<=nRows){tt.style.display='none';return}
        const cw=ref.current?.clientWidth||600
        tt.style.display='block'
        tt.style.left=((param.point.x+200>cw)?param.point.x-210:param.point.x+14)+'px'
        tt.style.top=Math.max(4,param.point.y-40)+'px'
        tt.innerHTML=THtml(rows.join(''))
      })

      chart.timeScale().fitContent()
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
  },[strategyCurve,bhCurve,sp500BHCurve,compoundCurve,maxDDStrategy,maxDDBH,maxDDSP500,maxDDCompound,maxDDStrategyDate,maxDDBHDate,maxDDSP500Date,maxDDCompoundDate,capitalIni,showStrategy,showBH,showSP500,showCompound,floatCurve,floatCompoundCurve,showFloat,maxDDFloat,maxDDFloatDate,maxDDFloatCompound,maxDDFloatCompoundDate,nombres,conFecha])

  useEffect(()=>{
    if(chartRef.current) try{chartRef.current.applyOptions({height:chartHeight})}catch(_){}
  },[chartHeight])
  return (
    <div style={{position:'relative'}}>
      <div ref={ref} style={{minHeight:260}}/>
      <div ref={equityTooltipRef} style={{position:'absolute',display:'none',pointerEvents:'none',background:'rgba(8,12,20,0.96)',border:'1px solid #1a2d45',borderRadius:6,padding:'8px 12px',fontFamily:'"JetBrains Mono",monospace',fontSize:12,color:'#e2eaf5',zIndex:15,minWidth:180,boxShadow:'0 4px 20px rgba(0,0,0,0.5)'}}/>
    </div>
  )
}
