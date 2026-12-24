import { useEffect, useRef, useState } from 'react'
import { listRooms, saveRoom, removeRoom, newRoom, type SavedRoom } from './rooms.ts'
import { furnish, layouts } from './templates.ts'
import { styles } from './catalog.ts'
import { daylightNames } from './viewSettings.ts'
import { bounds } from './polygon.ts'
import type { Design, Snapshot } from './types.ts'
import type { Send } from './ui.tsx'

const requested=new URLSearchParams(location.search).get('example')
const example=layouts.findIndex((_,i)=>String(i)===requested)

function read(){
  try{return listRooms(localStorage)}
  catch{return {rooms:[],skipped:-1}}
}
export function useRooms(state:Snapshot|undefined,send:Send){
  const [index,refresh]=useState(read)
  const [active,setActive]=useState<SavedRoom>()
  const [failed,setFailed]=useState(false)
  const [page,setPage]=useState<'saved'|'templates'>()
  const [problem,setProblem]=useState('')
  const last=useRef('')
  function persist(room:SavedRoom){
    try{
      const written=saveRoom(localStorage,room)
      setActive(written)
      setFailed(false)
      return true
    }catch{
      setActive(room)
      setFailed(true)
      return false
    }
  }
  const stamp=state?.design?[state.version,state.eyeHeight,JSON.stringify(state.lighting)].join('/'):''
  useEffect(()=>{
    if(!state?.design || !stamp || last.current===stamp)return
    last.current=stamp
    const data={design:state.design,lighting:state.lighting,eyeHeight:state.eyeHeight}
    persist(active?{...active,...data}:newRoom(data,'部屋 '+new Date().toLocaleString('ja-JP')))
  },[stamp,state,active])
  useEffect(()=>{
    if(!failed)return
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[failed])
  function show(p:'saved'|'templates'){
    refresh(read())
    setProblem('')
    setPage(p)
  }
  function open(room?:SavedRoom){
    if(failed && !confirm('今の部屋が保存できていません。未保存の変更を破棄して切り替えますか？'))return
    if(!send({type:'OpenRoom',payload:room??null})){
      setProblem('部屋を開けませんでした。今の部屋は変更されていません。')
      return
    }
    last.current=''
    if(!room)refresh(read())
    setActive(room)
    setFailed(false)
    setPage(undefined)
    window.scrollTo(0,0)
  }
  function change(room:SavedRoom,name?:string){
    try{
      if(name===undefined)removeRoom(localStorage,room)
      else {
        const written=saveRoom(localStorage,{...room,name})
        if(active?.id===room.id)setActive(written)
      }
      show('saved')
    }catch{setProblem('保存状態が変わったか、空き容量が不足しています。開き直してください。')}
  }
  return {example:example<0?undefined:example,active,index,show,open,failed,modal:page && <Book page={page} index={index} active={active}
    failed={failed} retry={()=>{if(active && persist(active))show('saved')}} change={change}
    error={problem} show={show} open={open} close={()=>setPage(undefined)}/>}
}

function MapPreview({design}:{design:Design}){
  const {w,d,center}=bounds(design.room.vertices)
  return <svg viewBox={[-w*.56,-d*.56,w*1.12,d*1.12].join(' ')} aria-hidden="true">
    <g transform={'translate('+-center.x+' '+center.z+')'} stroke="#564634" strokeWidth=".018">
      <polygon points={design.room.vertices.map(p=>p.x+','+-p.z).join(' ')} fill={design.room.floorColor}/>
      {[...design.objects].sort((a,b)=>a.position.y-b.position.y||a.height-b.height).map(o=>
        <rect key={o.id} x={-o.width/2} y={-o.depth/2} width={o.width} height={o.depth} rx=".055"
          transform={'translate('+o.position.x+' '+-o.position.z+') rotate('+-o.rotation+')'} fill={o.color}/>)}
    </g>
  </svg>
}
const previews=import.meta.glob<string>('./rooms/*.png',{eager:true,query:'?url&no-inline',import:'default'})
type Page='saved'|'templates'
function Book({page,index,active,failed,retry,change,error,show,open,close}:{
  page:Page,index:ReturnType<typeof read>,active?:SavedRoom,failed:boolean,retry:()=>void,
  change:(room:SavedRoom,name?:string)=>void,error:string,show:(p:Page)=>void,open:(r?:SavedRoom)=>void,close:()=>void
}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{dialog.current?.showModal()},[])
  const samples=layouts.map((t,preview)=>({id:'sample'+preview,name:t.mats+'畳 '+t.name,preview}))
    .sort((a,b)=>layouts[a.preview].mats-layouts[b.preview].mats)
  if(example>=0)samples.unshift(...samples.splice(samples.findIndex(s=>s.preview===example),1))
  const saved=page==='saved'
  return <dialog ref={dialog} className="roomBook" data-gallery={!saved} onCancel={close} aria-label="部屋の管理">
    <div className="row"><h2>部屋を選ぶ</h2><button onClick={close}>閉じる</button></div>
    <div className="bookTabs">
      <button aria-pressed={saved} onClick={()=>show('saved')}>マイルーム</button>
      <button aria-pressed={!saved} onClick={()=>show('templates')}>テンプレート</button>
    </div>
    <p>{saved?'このブラウザに自動保存します。サイトデータを消すと部屋も消えます。':'家具付きの部屋を新しい案として開きます。家具も間取りも変更できます。'}</p>
    {error && <p role="alert">{error}</p>}
    {failed && <button onClick={retry}>保存できませんでした。保存を再試行</button>}
    {saved && index.skipped!==0 && <p role="alert">{index.skipped<0?'このブラウザでは保存領域が使えません。':'一部の保存データを読み込めません。'}</p>}
    {saved && active && <button className="wide" onClick={()=>open()}>＋ 空の部屋を新規作成</button>}
    {saved && !index.rooms.length && <p>まだ保存した部屋はありません。</p>}
    <div className="roomCards">{(saved?index.rooms:samples).map(r=>{
      const current=r.id===active?.id
      const i='preview' in r?r.preview:-1
      const layout=layouts[i]
      return <article key={r.id}>
        <button className="roomOpen" onClick={()=>current?close():open('design' in r?r:newRoom(furnish(layout),r.name))}>
          {'preview' in r?<img loading="lazy" className="roomPhoto" alt="" src={previews['./rooms/'+i+'.png']}/>:<MapPreview design={r.design}/>}
          <strong>{current?'編集中 · ':i>=0&&i===example?'記事の作例 · ':''}{r.name}</strong>
          {'preview' in r?<span className="roomStyle">{styles[layout.style]}<em>{daylightNames[layout.time]}</em></span>
            :<span>{Number(r.design.room.floorArea.toFixed(2))} m²　家具 {r.design.objects.length}点</span>}
          {'time' in r && <time>{new Date(r.time).toLocaleString('ja-JP')}</time>}
        </button>
        {'design' in r && <div>
          <button disabled={current && failed} onClick={()=>{
            const name=prompt('部屋の名前（48文字まで）',r.name)?.trim()
            if(name && name!==r.name)change(r,name.slice(0,48))
          }}>名前変更</button>
          <button disabled={current && failed} onClick={()=>open(newRoom(r,'複製 '+r.name))}>複製</button>
          {!current && <button onClick={()=>{if(confirm('「'+r.name+'」を削除しますか？元に戻せません。'))change(r)}}>削除</button>}
        </div>}
      </article>
    })}</div>
  </dialog>
}
