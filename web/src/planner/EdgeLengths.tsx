import { useLayoutEffect, useRef } from 'react'
import { distance, next } from './polygon.ts'
import { labelPositions, type ScreenPoint } from './edgeEdit.ts'
import type { Vertex } from './types.ts'

type Props={
  vertices:Vertex[], ratio?:number, coords?:ScreenPoint[],
  onChange:(index:number, meters:number)=>void
}

export function EdgeLengths({vertices,ratio=1,coords,onChange}:Props) {
  const positions=coords && labelPositions(coords,true)
  return <div className="edgeLengths" role="group" aria-label="辺の長さ">
    {vertices.map((p,i)=>{
      const point=positions?.[i]
      const cm=Number((distance(p,next(vertices,i))*ratio*100).toFixed(2))
      return <div key={p.id} className="edgeLength" style={{
        ['--label-x' as string]:point?point.x/520*100+'%':'var(--edge-x-'+i+')',
        top:point?point.y/330*100+'%':'var(--edge-y-'+i+')'
      }} title={'辺 '+(i+1)+' の長さを変更'}>
        <LengthInput index={i} cm={cm} onChange={onChange}/>
      </div>
    })}
  </div>
}

function LengthInput({index,cm,onChange}:{index:number,cm:number,onChange:Props['onChange']}) {
  const input=useRef<HTMLInputElement>(null)
  const name='辺'+(index+1)+'の長さ'
  useLayoutEffect(()=>{input.current!.value=String(cm)},[cm])
  function apply(delta:number) {
    const field=input.current!
    const n=field.valueAsNumber+delta
    field.value=String(cm)
    if(n!==cm) onChange(index,n/100)
  }
  function step(sign:number) {
    return <button type="button" tabIndex={-1} aria-label={name+(sign>0?'を増やす':'を減らす')}
      onMouseDown={e=>e.preventDefault()} onClick={()=>apply(sign)}>{sign>0?'＋':'−'}</button>
  }
  return <>{step(-1)}<label><input ref={input} type="number" min="0" step="any" aria-label={name+' cm'}
    style={{width:Math.max(3.2,String(cm).length+.8)+'ch'}} defaultValue={cm}
    onFocus={e=>e.currentTarget.select()}
    onKeyDown={e=>{
      if(e.key==='Escape') e.currentTarget.value=String(cm)
      if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
    }}
    onBlur={()=>apply(0)} /><small>cm</small></label>{step(1)}</>
}
