import { useEffect, useRef } from 'react'
import type { Snapshot } from './types.ts'
import type { Send } from './ui.tsx'
import { baseOf } from './variants.ts'
import { bulb, daylight, mainLight, type Bulb } from './viewSettings.ts'

const colors=[['電球色','#ffc077'],['温白色','#ffdeb2'],['白色','#fffaf2'],['昼光色','#c3deff']]

export function BulbControls({state,send,chosen,choose}:{
  state:Snapshot,send:Send,chosen:string,choose:(id:string)=>void
}) {
  const {lighting}=state
  const lamps=state.design!.objects.filter(o=>baseOf(o.modelId)==='lamp')
  const id=lamps.some(o=>o.id===chosen)?chosen:mainLight
  const value=bulb(lighting,id)
  const save=(patch:Partial<Bulb>)=>send({type:'SetBulb',payload:{id,value:{...value,...patch}}})
  const slider=useRef<HTMLInputElement>(null),picker=useRef<HTMLInputElement>(null)
  const percent=useRef<HTMLOutputElement>(null)
  // Native change commits once on release. Input events only update the readout.
  useEffect(()=>{
    const range=slider.current!,color=picker.current!
    range.value=String(value.brightness)
    percent.current!.value=range.value+'%'
    color.value=value.color
    const dim=()=>save({brightness:range.valueAsNumber})
    const tint=()=>save({color:color.value})
    range.addEventListener('change',dim)
    color.addEventListener('change',tint)
    return ()=>{
      range.removeEventListener('change',dim)
      color.removeEventListener('change',tint)
    }
  },[id,value.on,value.color,value.brightness])
  useEffect(()=>{
    function close(e:KeyboardEvent) {
      if(e.key==='Escape' && !document.pointerLockElement) {
        e.stopPropagation()
        choose('')
      }
    }
    window.addEventListener('keydown',close,true)
    return ()=>window.removeEventListener('keydown',close,true)
  },[choose])
  return <section className="bulbPanel" aria-label="照明の個別設定">
    <div><strong>照明の個別設定</strong>
      <button onClick={()=>save(bulb(daylight,id))}>初期値に戻す</button>
      <button aria-label="個別設定を閉じる" onClick={()=>choose('')}>閉じる</button></div>
    {!lighting.indoor && <div className="masterOff">一括消灯中
      <button onClick={()=>send({type:'SetLighting',payload:{...lighting,indoor:true}})}>室内灯をオン</button></div>}
    <div>
      <select aria-label="調整する照明" value={id} onChange={e=>choose(e.target.value)}>
        <option value={mainLight}>天井灯（備え付け）</option>
        {lamps.map((o,i)=><option key={o.id} value={o.id}>{i+1} · {o.name}</option>)}
      </select>
      <button role="switch" aria-label="この照明の点灯" aria-checked={value.on}
        onClick={()=>save({on:!value.on})}>{value.on?'オン':'オフ'}</button>
    </div>
    <label>明るさ<input ref={slider} type="range" min="0" max="100" aria-label="明るさ"
      onInput={e=>percent.current!.value=e.currentTarget.value+'%'}/><output ref={percent}/></label>
    <div>光の色<input ref={picker} type="color" aria-label="光の色を選択"/>
      {colors.map(([name,color])=><button key={name} aria-pressed={value.color===color}
        onClick={()=>save({color})}><i style={{background:color}}/>{name}</button>)}
    </div>
  </section>
}
