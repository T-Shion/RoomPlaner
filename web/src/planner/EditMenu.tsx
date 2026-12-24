import {useEffect,useRef,useState,type RefObject} from 'react'
import {Paint} from './Paint.tsx'
import type {Snapshot,Command} from './types.ts'
import type {Send} from './ui.tsx'

type Target={x:number,y:number,id:string}
export function EditMenu({canvas,state,send}:{canvas:RefObject<HTMLCanvasElement|null>,state:Snapshot,send:Send}){
  const [at,open]=useState<Target>()
  const menu=useRef<HTMLDivElement>(null)
  const item=state.design!.objects.find(o=>o.id===state.selected)
  const selected=state.design!.objects.filter(o=>state.selection.includes(o.id))
  const many=selected.length>1
  const group=many&&selected.every(o=>o.groupId&&o.groupId===selected[0].groupId)
  const locked=many?selected.some(o=>o.isLocked):item?.isLocked
  const obj=item??state.design!.fixtures.find(o=>o.id===state.selected)
  function act(cmd:Command){open(undefined);send(cmd)}
  useEffect(()=>{
    const events=new AbortController(),opts={signal:events.signal}
    canvas.current?.addEventListener('objectmenu',e=>open((e as CustomEvent<Target>).detail),opts)
    const close=()=>open(undefined)
    window.addEventListener('pointerdown',e=>{if(!menu.current?.contains(e.target as Node))close()},opts)
    window.addEventListener('resize',close,opts)
    window.addEventListener('scroll',close,opts)
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape')close()
      if(e.defaultPrevented || e.isComposing || e.altKey || document.querySelector('dialog[open],[aria-modal=true]') ||
        (e.target instanceof HTMLElement && (e.target.isContentEditable||e.target.closest('input,textarea,select'))))return
      const mod=e.ctrlKey||e.metaKey
      const key=e.key.toLowerCase()
      const type=key==='escape'&&!at&&!state.panning?'EscapeSelection':mod ? key==='a'?'SelectAll':
        key==='g'&&many?e.shiftKey?'Ungroup':'Group':key==='z'?e.shiftKey?'Redo':'Undo':key==='y'?'Redo':key==='v'?'Paste':
        obj?key==='c'?'Copy':key==='x'?'Cut':key==='d'?'Duplicate':null:null:
        obj && (key==='delete'||key==='backspace')?'Delete':null
      if(!type || (type==='Copy' && window.getSelection()?.toString()))return
      e.preventDefault()
      if(!e.repeat||type==='Undo'||type==='Redo')act({type})
    },opts)
    return ()=>events.abort()
  })
  if(!at || !obj || (obj.id!==at.id&&!state.selection.includes(at.id)))return null
  return <div ref={menu} role="group" aria-label="選択対象の操作" className="editMenu"
    style={{left:Math.max(6,Math.min(at.x,innerWidth-236)),top:Math.max(6,Math.min(at.y,innerHeight-400))}}
    onContextMenu={e=>e.preventDefault()}>
    <strong>{many?selected.length+'点を選択中':item?.name??('type' in obj && obj.type==='window'?'窓':'ドア')}</strong>
    {many&&<button onClick={()=>act({type:group?'Ungroup':'Group'})}>{group?'グループ解除':'グループ化'}</button>}
    {!locked && <Paint label="色を変更" color={obj.color} update={color=>act(item?
      {type:'UpdateObject',payload:{color}}:{type:'UpdateFixture',payload:{color}})}/>}
    {([['Copy','コピー','Ctrl+C'],['Cut','切り取り','Ctrl+X'],['Paste','貼り付け','Ctrl+V'],
      ['Duplicate','複製','Ctrl+D'],['Delete','削除','Del']] as const).map(([type,label,key])=>
      <button key={type} className={type==='Delete'?'delete':''} disabled={locked&&(type==='Cut'||type==='Delete')}
        onClick={()=>act({type})}>{label}<small>{key}</small></button>)}
    {item && <button onClick={()=>act({type:'LockObject',payload:!locked})}>{locked?'固定を解除':'固定する'}</button>}
  </div>
}
