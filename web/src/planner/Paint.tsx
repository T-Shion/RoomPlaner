import {useEffect,useRef} from 'react'
const palette=['#faf6eb','#e5c39d','#b88961','#8a5b43','#d2876e','#e7b34e','#759a83','#6b899b','#3a4543']
export function Paint({label,color,update,custom,automatic}:{label:string,color:string,update:(c:string)=>void,custom?:string[],automatic?:boolean}) {
  const picker=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    const el=picker.current!
    const commit=()=>update(el.value)
    el.addEventListener('change',commit)
    return ()=>el.removeEventListener('change',commit)
  },[update])
  return <div className="paint"><div>{label}</div>
    <div className="paints">{(custom??palette).map(c=><button key={c} style={{background:c}} title={c}
      aria-label={label+c} aria-pressed={!automatic && c===color} onClick={()=>update(c)}/>)}
      <input aria-label={label+'を選択'} title="その他の色" ref={picker} type="color" key={color}
        defaultValue={color}/></div>
  </div>
}

