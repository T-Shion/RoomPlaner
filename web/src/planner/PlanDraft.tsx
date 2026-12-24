import { useEffect, useReducer, useRef, useState, type PointerEvent } from 'react'
import { area, bounds, next, normalize, uid } from './polygon.ts'
import { resizeEdge } from './edgeEdit.ts'
import { EdgeLengths } from './EdgeLengths.tsx'
import { message, type Vertex } from './types.ts'
import { beginDraft, editDraft, type DraftAction } from './draftHistory.ts'
import { Icon } from './ui.tsx'

export function PlanDraft({ initial, initialArea, onApply, close }: {
  initial:Vertex[], initialArea:number, onApply:(v:Vertex[],floorArea:number)=>boolean, close:()=>void
}) {
  const [draft, dispatch] = useReducer(editDraft, initial, beginDraft)
  const { vertices, selected } = draft.current
  const [dimensions,setDimensions]=useState(false)
  const [preview, setPreview] = useState<Vertex>()
  const [error,setError] = useState('')
  const svg = useRef<SVGSVGElement>(null)
  const dragging = useRef<{ pointer:number, x:number, y:number, vertex:Vertex } | null>(null)
  const floorArea=draft.current.floorArea??initialArea
  const {center,w,d}=bounds([...initial,...vertices])
  const scale = Math.min(360/w,215/d)
  const shown=vertices.map(v=>preview?.id===v.id?preview:v)
  const rawArea=Math.abs(area(shown))
  const ratio=rawArea>1e-8?Math.sqrt(floorArea/rawArea):1
  const coords = shown.map(v => {
    return { x:260+(v.x-center.x)*scale, y:165-(v.z-center.z)*scale }
  })
  function edit(action:DraftAction) {
    if (dragging.current) return
    dispatch(action)
    setError('')
  }
  function cancelDrag() {
    dragging.current = null
    setPreview(undefined)
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent) {
      if (e.isComposing || e.altKey || e.target instanceof HTMLInputElement) return
      const key = e.key.toLowerCase()
      if (key === 'escape') {
        if (dragging.current) cancelDrag()
        else close()
      } else if (key === 'delete' || key === 'backspace') edit({type:'remove'})
      else if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
        edit({type:key === 'y' || e.shiftKey ? 'redo' : 'undo'})
      } else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown',shortcut,true)
    window.addEventListener('blur',cancelDrag)
    return ()=>{
      window.removeEventListener('keydown',shortcut,true)
      window.removeEventListener('blur',cancelDrag)
    }
  },[close])

  function pointer(e:PointerEvent) {
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
  }
  function drag(e:PointerEvent<SVGSVGElement>, finish:boolean) {
    const start=dragging.current
    if (!start || start.pointer!==e.pointerId) return
    const point=pointer(e), dx=point.x-start.x, dy=point.y-start.y
    const vertex = Math.hypot(dx,dy)<2 ? start.vertex : {
      id:start.vertex.id,
      x:center.x+Math.min(248,Math.max(-248,(start.vertex.x-center.x)*scale+dx))/scale,
      z:center.z+Math.min(153,Math.max(-153,(start.vertex.z-center.z)*scale-dy))/scale
    }
    if (finish) {
      cancelDrag()
      edit({type:'move',vertex})
    } else setPreview(vertex)
  }
  function apply() {
    try { if (onApply(normalize(vertices),floorArea)) close() }
    catch (err) { setError(message(err)) }
  }
  const minimum=vertices.length===3
  return <div className="veil">
    <section className="draft" role="dialog" aria-modal="true" aria-label="間取りを編集">
      <div className="row"><h2>間取りを編集</h2><button autoFocus onClick={close} aria-label="閉じる"><Icon name="close"/></button></div>
      <p>＋で角を追加、丸をドラッグして移動。辺の数値を選ぶと長さを変更できます。</p>
      <div className="draftTools">
        <button disabled={!draft.past.length} title="戻る (Ctrl+Z)" onClick={()=>edit({type:'undo'})}><Icon name="undo"/>戻る</button>
        <button disabled={!draft.future.length} title="進む (Ctrl+Y)" onClick={()=>edit({type:'redo'})}><Icon name="redo"/>進む</button>
        <span aria-live="polite">角 {vertices.length} 個</span>
        <button className="delete" disabled={minimum} title={minimum?'角は3つ以上必要です':'選択した角を削除 (Delete)'}
          onClick={()=>edit({type:'remove'})}><Icon name="trash"/>選択した角を削除</button>
      </div>
      <button className="dimensionToggle" aria-pressed={dimensions} onClick={()=>setDimensions(!dimensions)}>
        {dimensions?'角の編集に戻る':'辺の長さを編集'}
      </button>
      <div className="draftDrawing" data-dimensions={dimensions}>
      <svg ref={svg} viewBox="0 0 520 330" onPointerMove={e=>drag(e,false)} onPointerUp={e=>drag(e,true)}
        onLostPointerCapture={cancelDrag} onPointerCancel={cancelDrag}>
        <polygon points={coords.map(p=>p.x+','+p.y).join(' ')} fill="#d8e5d9" stroke="#527961" strokeWidth={2.5}/>
        {coords.map((p,i)=>{
          const q=next(coords,i)
          const insert=()=>edit({type:'insert',index:i,id:uid()})
          return <g key={vertices[i].id} transform={'translate('+(p.x+q.x)/2+','+(p.y+q.y)/2+')'}
            role="button" tabIndex={0} aria-label={'辺'+(i+1)+'に角を追加'} onClick={insert}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();insert()}}} style={{cursor:'pointer'}}>
            <circle r="10" fill="white" stroke="#65856b"/><path d="M-5 0H5M0-5V5" stroke="#527961" strokeWidth="1.5"/>
          </g>
        })}
        {coords.map((p,i)=>{
          const v=vertices[i], active=v.id===selected
          return <circle key={v.id} cx={p.x} cy={p.y} r={active?10:8} tabIndex={0} role="button"
            aria-label={'角'+(i+1)} aria-pressed={active}
            stroke={active?'white':'#376148'} strokeWidth={active?3:2} fill={active?'#246243':'white'}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edit({type:'select',id:v.id})}}}
            onPointerDown={e=>{
              if(!e.isPrimary || e.button!==0) return
              const {x,y}=pointer(e)
              edit({type:'select',id:v.id})
              dragging.current={pointer:e.pointerId,x,y,vertex:v}
              svg.current!.setPointerCapture(e.pointerId)
            }}/>
        })}
      </svg>
      <EdgeLengths coords={coords} vertices={shown} ratio={ratio} onChange={(index,length)=>{
        try {
          const updated=resizeEdge(vertices,index,length/ratio)
          edit({type:'resize',vertices:updated,floorArea:area(updated)*ratio**2})
        } catch(err){ setError(message(err)) }
      }}/>
      </div>
      <p>床面積 {Number(floorArea.toFixed(3))} m²　辺の長さを入力すると面積も変わります。{minimum?'角は3つ以上必要です。':'濃い緑の角を削除できます。'}</p>
      {error && <p role="alert">{error}</p>}
      <div className="buttons"><button onClick={close}>キャンセル</button>
        <button className="primary" onClick={apply}>この形を使う</button></div>
    </section>
  </div>
}
