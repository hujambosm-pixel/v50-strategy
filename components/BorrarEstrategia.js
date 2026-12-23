// components/BorrarEstrategia.js — la ventana de borrar una estrategia (docs/builder.md, §60 y §430).
import { B, S } from '../lib/builder/estilo'
import { Pregunta, ROJO_PAPELERA } from './VentanaPregunta'

export const botonRojo = { ...S.botonVerde, background: ROJO_PAPELERA, borderColor: ROJO_PAPELERA, color: '#fff' }
const filaLista = { display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, padding: '5px 0', borderBottom: `1px solid ${B.borde}` }

// planes: [{ id, nombre }]: se quedan, con su copia guardada. resultados: cuántos tiene en «Mejores combinaciones» (se borran con ella).
export function VentanaBorrarEstrategia({ nombre, planes = [], resultados = 0, ocupado = false, fallo = null, onCancelar, onBorrar, onAbrirPlan }) {
  return (
    <Pregunta id="borrar-estrategia" texto={`¿Borrar la estrategia «${nombre}»?`} aviso={fallo} extra={<>
      {resultados > 0 && <div data-se-borran={resultados} style={{ fontSize: 13, color: B.secundario, margin: '8px 0 2px' }}>{resultados === 1 ? 'Se borra también su resultado en «Mejores combinaciones».' : `Se borran también sus ${resultados} resultados en «Mejores combinaciones».`}</div>}
      {!!planes.length && <div data-lista-planes style={{ maxHeight: 150, overflowY: 'auto' }}>
        <div style={{ fontSize: 12, color: B.secundario, margin: '8px 0 2px' }}>{planes.length === 1 ? '1 plan: se queda, con su copia guardada de la estrategia' : `${planes.length} planes: se quedan, con su copia guardada de la estrategia`}</div>
        {planes.map(p => <div key={p.id} data-se-queda={p.id} style={filaLista}><span>{p.nombre}</span><button data-abrir-plan-borrar={p.id} disabled={ocupado} onClick={() => onAbrirPlan(p.id)} style={{ ...S.enlace, fontSize: 13 }}>Abrir el plan</button></div>)}
      </div>}
      {(resultados > 0 || !!planes.length) && <div style={{ height: 12 }}/>}
    </>}>
      <button data-boton="cancelar-borrar-estrategia" disabled={ocupado} onClick={onCancelar} style={S.boton}>Cancelar</button>
      <button data-boton="si-borrar-estrategia" disabled={ocupado} onClick={onBorrar} style={botonRojo}>{ocupado ? 'Borrando…' : 'Borrar la estrategia'}</button>
    </Pregunta>)
}
