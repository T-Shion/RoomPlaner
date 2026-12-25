import { EditMenu } from './EditMenu.tsx'
import { BulbControls } from './BulbControls.tsx'
import { mainLight } from './viewSettings.ts'
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { PlannerBridge } from './bridge.ts'
import { PlanDraft } from './PlanDraft.tsx'
import { EdgeLengths } from './EdgeLengths.tsx'
import { tatamiSize } from './edgeEdit.ts'
import { WalkControls } from './WalkControls.tsx'
import { template } from './polygon.ts'
import { CameraButtons, Icon, Library, LightControls, Properties, Shapes, Views, type Send } from './ui.tsx'
import type { Shape, Snapshot, Style, Vertex } from './types.ts'
import './style.css'
import './mobile.css'
import { useRooms } from './RoomBook.tsx'
import './book.css'

import {brand,reading,description,links} from './site.ts'

function Guide() {
  return <div className="guide" id="guide">
    <section className="aboutSite"><h2>家具を置いて、歩いてみよう。</h2><p>{description}</p><a href="/tips/">4.5畳・6畳・10畳の家具配置の実例を見る →</a></section><h2>{brand}（{reading}）の使い方</h2>
    <div className="steps">
      <section><Icon name="plan"/><h3>01　部屋をつくる</h3>
        <p>部屋の形を選び、床面積か畳数を入力します。辺の長さはスマホでは「間取り」→「辺の長さを編集」、PCでは床の各辺の数値から調整できます。</p></section>
      <section><Icon name="chair"/><h3>02　家具を配置する</h3>
        <p>スマホでは家具を選び、画面上の「移動」「サイズ」「上下」「回転」を切り替えます。サイズは四隅で幅と奥行き、3Dの「高さ」で高さを変えます。上下は縦、回転は横に家具をドラッグします。PCでは家具をドラッグして移動し、四隅の白い四角で幅と奥行きを調整します。3Dで「高さ」を動かすと家具の大きさが、「上下移動」を動かすと床からの位置が変わります。</p></section>
      <section><Icon name="walk"/><h3>03　部屋を歩いてみる</h3>
        <p>左上の「全画面」で表示を広げ、「全画面解除」で元に戻せます。スマホは左下の矢印で歩きながら、右側をスワイプして見回せます。PCではW・A・S・D キーか方向ボタンを長押しして歩き、ドラッグで見回します。マウスを固定したら Esc か右クリックで解除できます。室内体験を終了するには「編集に戻る」を押します。</p></section>
    </div>
    <div className="faq" id="faq"><h2>よくある質問</h2>
      <details><summary>床面積にはどの広さを入れますか？</summary>
        <p>配置を試したい一部屋の内側の広さを入力します。畳数は1畳 ＝ {tatamiSize} m² として換算します。実際の寸法がわかる場合は、床の辺の長さを直接指定できます。</p></details>
      <details><summary>家具のデザインや部屋の明るさを変えるには？</summary>
        <p>「家具」「小物」でスタイルを選べます。スマホでは下の「家具・設備」から開きます。配置済みの家具と小物にもまとめて適用できます。1点だけ変えるには、選択して「デザイン」や「カラー」で調整します。3Dと室内体験では「昼・夕方・夜」と「室内灯」を自由に組み合わせられます。「個別」で天井灯や配置した照明を選ぶと、点灯・明るさ・光の色を調整できます。</p></details>
      <details><summary>テーブルの上や壁に小物を飾るには？</summary>
        <p>「小物」で「置き場所」を選んでから、花瓶や洋書などを追加します。家具の上に置いた小物は移動・回転・高さに追従します。小物の設定で追従を解除できます。絵やポスターは壁に沿って動きます。別の壁や床の縁へドラッグすると移し替えられます。高さは3Dで絵を上下にドラッグするか「床からの高さ」で調整します。</p></details>
      <details><summary>座ったときの見え方を確認するには？</summary>
        <p>室内体験の右上で「座る」を押すと、床から110 cmの目線になります。目線の高さは数値でも指定できます。マウス固定中は上下の矢印キーで目線を調整し、Lキーで室内灯を切り替えます。</p></details>
      <details><summary>引っ越し前に確認しておく寸法は？</summary>
        <p>家具本体に加え、椅子を引く場所や扉を開ける余白も現地で確認しておきましょう。家具同士は重ねられます。室内体験では家具を通過できるため、通路の確認には2Dも併用してください。</p></details>
      <details><summary>家具や壁との距離を測るには？</summary>
        <p>「計測」で始点と終点を順に選ぶか、始点から終点までドラッグします。床面は真上から見た水平距離で、家具越しでも床を指定できます。3Dの「表面」は見えている家具や壁を選びます。端点をドラッグして調整し、別の場所を押すと新しい計測が始まります。計測線は保存・画像出力されません。</p></details>
      <details><summary>作成したレイアウトは保存されますか？</summary>
        <p>同じブラウザの「マイルーム」に自動保存します。別の端末やURLでは引き継がれません。残したい視点は「画像出力」でPNGとしてダウンロードしてください。室内でマウスを固定しているときはPキーでも出力できます。</p></details>
    </div>
    <footer><span className="brand"><img src="/logo.svg" width="180" height="44" alt={brand}/></span>{links.map(([url,label])=><a key={url} href={url}>{label}</a>)}</footer>
  </div>
}

type Phase='loading'|'ready'|'unsupported'|'failed'
type AreaEntry={unit:'m²'|'畳',text:string}
function squareMeters({text,unit}:AreaEntry) {
  return Number(text)*(unit==='畳'?tatamiSize:1)
}
function SetupArea({entry,change}:{entry:AreaEntry,change:(entry:AreaEntry)=>void}) {
  function field(unit:AreaEntry['unit'],label:string,step:number) {
    const id=unit==='畳'?'tatami':'area'
    const value=squareMeters(entry)/(unit==='畳'?tatamiSize:1)
    const shown=unit===entry.unit?entry.text:entry.text===''?'':String(+value.toFixed(3))
    const adjust=(sign:number)=>change({unit,text:String(+(value+sign*step).toFixed(3))})
    return <div>
      <h3><label htmlFor={id}>{label}</label></h3>
      <div className="area">
        <button aria-label={label+'を減らす'} type="button" disabled={value<=step} onClick={()=>adjust(-1)}><Icon name="minus"/></button>
        <input id={id} type="number" step="any" min="0" value={shown} onChange={e=>change({unit,text:e.target.value})}/>
        <span>{unit}</span>
        <button aria-label={label+'を増やす'} type="button" onClick={()=>adjust(1)}><Icon name="plus"/></button>
      </div>
    </div>
  }
  return <>
    <div className="setupAreas">{field('m²','床面積',.1)}{field('畳','畳数',.5)}</div>
    <small className="conversion">1畳 ＝ {tatamiSize} m² で換算</small>
  </>
}

function App() {
  const canvas=useRef<HTMLCanvasElement>(null)
  const [phase,setPhase]=useState<Phase>('loading')
  const [state,setState]=useState<Snapshot>()
  const [shape,setShape]=useState<Shape>('rectangle')
  const [catalogStyle,setCatalogStyle]=useState<Style>('standard')
  const [entry,setEntry]=useState<AreaEntry>({unit:'m²',text:'24'})
  const area=squareMeters(entry)
  const [vertices,setVertices]=useState<Vertex[]>()
  const [draft,setDraft]=useState<Vertex[]>()
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [bridge]=useState(()=>new PlannerBridge(event=>{
    setState(event.payload)
    setError(event.error??'')
    if(event.type==='ExportCompleted') setNotice('PNG画像を出力しました。')
  }))
  const [chosen,setChosen]=useState('')
  const [panel,setPanel]=useState<''|'catalog'|'settings'>('')
  const live=phase==='ready'
  const design=state?.design
  const editing=!!design, walk=state?.view==='walk'
  const measuring=state?.measure
  const locked=design?.objects.some(o=>(o.id===state?.selected||state!.selection.includes(o.id))&&o.isLocked)
  const selectedItems=design?.objects.filter(o=>state!.selection.includes(o.id))??[]
  const many=selectedItems.length>1
  const grouped=many&&selectedItems.every(o=>o.groupId&&o.groupId===selectedItems[0].groupId)
  const showTools=!state?.multi&&!measuring && state?.mobileTool && !state.panning && !walk && design?.objects.some(o=>o.id===state.selected && !o.isLocked && !o.mount)
  const windowSelected=design?.fixtures.some(f=>f.id===state?.selected && f.type==='window')
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    const target=canvas.current!
    if(!window.WebGL2RenderingContext) {
      setPhase('unsupported')
      return
    }
    let dispose:(()=>void)|undefined,stopped=false
    const fail=()=>{ if(!stopped) setPhase('failed') }
    target.addEventListener('webglcontextlost',fail)
    import('./engine.ts').then(module=>{
      if(stopped) return
      dispose=module.mount(target,bridge)
      setPhase('ready')
    }).catch(fail)
    return ()=>{
      stopped=true
      target.removeEventListener('webglcontextlost',fail)
      dispose?.()
    }
  },[bridge,retry])
  useEffect(()=>{
    if(!notice) return
    const id=setTimeout(()=>setNotice(''),2800)
    return ()=>clearTimeout(id)
  },[notice])
  const send:Send=cmd=>{
    if(!live) return false
    setNotice('')
    const ok=bridge.send(cmd)
    if(ok){
      if(cmd.type==='Copy'||cmd.type==='Cut')setNotice(cmd.type==='Copy'?'コピーしました。Ctrl+V で貼り付け':'切り取りました。Ctrl+V で貼り付け')
      if(['SetView','OpenRoom','Delete','Select','Duplicate','AddObject','Measure'].includes(cmd.type)) setChosen('')
      if(cmd.type==='Select' && panel==='catalog') setPanel('settings')
      else if(['AddObject','AddFixture','SetView','Delete','Duplicate','OpenRoom','Measure'].includes(cmd.type)) setPanel('')
    }
    return ok
  }
  const rooms=useRooms(state,send)
  useEffect(()=>{
    if(live && rooms.example!==undefined)rooms.show('templates')
  },[live,rooms.example])
  function create() {
    if(!(area>0) || !Number.isFinite(area)) return setError('床面積または畳数には0より大きい数値を入力してください。')
    if(send({type:'CreateRoom',payload:{shape,vertices,floorArea:area}})) {
      window.scrollTo(0,0)
    }
  }
  function custom() {
    setError('')
    setDraft(design?.room.vertices??vertices??template(shape))
  }
  function choose(s:Shape) {
    if(s==='custom') return custom()
    setShape(s)
    setVertices(undefined)
    setError('')
  }
  const toast=(error||notice) && <div className={'toast'+(error?' alert':'')+(walk?' walkToast':'')} role={error?'alert':'status'}>
      <Icon name={error?'info':'check'}/>{error||notice}
      <button aria-label="通知を閉じる" onClick={()=>{setError('');setNotice('')}}><Icon name="close"/></button></div>
  return <>
    <div inert={!!draft} className={editing?'editing':''}>
      {editing && !walk && !measuring && !draft && <EditMenu canvas={canvas} state={state} send={send}/>}
      <header><div className="top">
        <div className="identity"><span className="brand"><img src="/logo.svg" width="180" height="44" alt={brand}/></span><span>3D家具配置シミュレーター</span></div>
        {editing && !walk && <div className="projectActions">
          <button aria-pressed={!!measuring} onClick={()=>send({type:'Measure',payload:measuring?'':'floor'})}>
            計測</button>
          <button title={rooms.active?.name} className={rooms.failed?'saveError':''} onClick={()=>rooms.show('saved')}>
            {rooms.failed?'未保存':'マイルーム'}</button>
        </div>}
        {editing ? <button className="primary export" onClick={()=>send({type:'ExportImage'})}><Icon name="png"/>画像出力</button>
        : <nav><a className="tipsLink" href="/tips/">部屋づくり<span>のコツ</span></a><a href="#guide"><Icon name="book"/>使い方</a><a href="#faq"><Icon name="help"/>よくある質問</a></nav>}
      </div></header>
      <main data-panel={panel} className={!editing?'intro':walk?'editor walking':'editor'}>
        {editing && !walk && <aside id="catalog" className="left"><Library key={rooms.active?.id} state={state} send={send}
          catalogStyle={catalogStyle} setCatalogStyle={setCatalogStyle}/></aside>}
        <section className="viewer">
          {editing && <div className="viewTools" role="group" aria-label="部屋の表示">
            <Views state={state} send={send}/>
            {state.view!=='plan' && <LightControls lighting={state.lighting} send={send} open={!!chosen}
              toggle={()=>{setPanel('');setChosen(chosen?'':state.selected||mainLight)}}/>}
          </div>}
          {editing && state.view!=='plan' && chosen &&
            <BulbControls state={state} send={send} chosen={chosen} choose={setChosen}/>}
          <div className="viewport">
          {!editing && <div className="caption"><Icon name="cube"/>レイアウト例</div>}
          <canvas key={retry} ref={canvas} tabIndex={editing?0:-1}
            aria-label={walk?'室内体験。Escでマウス固定や全画面を解除。通常表示では編集に戻る':editing?'部屋の編集画面':'家具を置いた部屋の例'}/>
          {phase==='loading' && <div className="loading">3Dを準備しています<progress aria-label="読み込み中"/></div>}
          {phase==='failed' && <div className="loading">3Dを読み込めませんでした。WebGL 2 を確認してください。
            <button onClick={()=>{setPhase('loading');setRetry(n=>n+1);setState(undefined)}}>再読み込み</button></div>}
          {phase==='unsupported' && <div className="loading"><Icon name="info"/>WebGL 2 が必要です。<br/>対応するブラウザで開いてください。</div>}
          {editing && !walk && <>
            {!measuring && !state.mobileTool && <EdgeLengths vertices={design.room.vertices} onChange={(i,length)=>
              send({type:'ResizeEdge',payload:{wallId:design.walls[i].id,length}})}/> }
            {measuring?<div className="measureTools">
              <div>
                <button aria-pressed={measuring==='floor'} onClick={()=>send({type:'Measure',payload:'floor'})}>床面</button>
                {state.view==='orbit' && <button aria-pressed={measuring==='surface'}
                  onClick={()=>send({type:'Measure',payload:'surface'})}>表面</button>}
                <button onClick={()=>send({type:'Measure',payload:'clear'})}>消去</button>
                <button className="primary" onClick={()=>send({type:'Measure',payload:''})}>計測終了</button>
              </div>
              <span>{state.panning?'手のボタンで画面移動を解除':measuring==='floor'?'床上の2点を選択 · ドラッグで調整':'家具や壁の2点を選択 · 高低差を含む直線距離'}</span>
            </div>:<div className="history" role="group" aria-label="編集履歴">
              <button title="元に戻す" disabled={!state.canUndo} onClick={()=>send({type:'Undo'})}><Icon name="undo"/>戻る</button>
              <button title="やり直す" disabled={!state.canRedo} onClick={()=>send({type:'Redo'})}><Icon name="redo"/>進む</button>
            </div>}
            <CameraButtons state={state} send={send}/>
          </>}
          {panel!=='settings' && locked && state?.mobileTool && !walk && !measuring && !state.panning &&
            <div className="mobileTools"><button onClick={()=>send({type:'LockObject',payload:false})}>固定を解除</button></div>}
          {editing && !walk && !measuring && state.mobileTool && !panel && <div className="multiBar">
            <button aria-pressed={state.multi} onClick={()=>send({type:'MultiMode'})}>{state.multi?'選択完了':'複数選択'}{many||state.multi?' · '+selectedItems.length:''}</button>
            {many && <><button onClick={()=>send({type:grouped?'Ungroup':'Group'})}>{grouped?'解除':'グループ化'}</button>
              <button onClick={()=>send({type:'Duplicate'})}>複製</button><button disabled={locked} onClick={()=>send({type:'Delete'})}>削除</button></>}
          </div>}
          {showTools && !locked && <div className="mobileTools" role="group" aria-label="家具の操作">
            {([['move','移動'],['size','サイズ'],['lift','上下'],['rotate','回転']] as const).map(([tool,label])=>
              (!many||tool!=='size') && (tool!=='lift'||state.view==='orbit') && <button key={tool} aria-pressed={state.mobileTool===tool}
                onClick={()=>send({type:'MobileTool',payload:tool})}>{label}</button>)}
            {state.mobileTool!=='move' && <span>{state.mobileTool==='size'?
              (state.view==='plan'?'四隅をドラッグ':'四隅か「高さ」をドラッグ'):
              state.mobileTool==='lift'?'家具を上下にドラッグ':'家具を左右にドラッグ'}</span>}
          </div>}
          {editing && !walk && !measuring && !showTools && !locked && <div className="touchHint">{state.multi?'家具をタップで追加・解除。選択完了で移動':state.panning?'移動専用・手のボタンで解除':state.view==='orbit'?'1本指で移動 · 2本指で拡大・回転':'1本指で移動 · 2本指で拡大'}</div>}
          {editing && !walk && !measuring && <div className="hint"><Icon name="mouse"/>{
            state.panning?'移動専用　・　どこでもドラッグで画面を移動　・　Esc で解除':
            windowSelected ? state.view==='plan'?'窓を別の壁へドラッグ　・　高さは3Dで調整':'窓を別の壁や床の縁へドラッグ　・　上下の丸で高さを調整':
            state.view==='plan'?'床や余白をドラッグして画面を移動　・　ホイールで拡縮':
            '床で移動・背景で回転・右クリックで操作'}</div>}
          {walk && toast}
          {walk && design && <WalkControls bridge={bridge} room={design.room} eyeHeight={state.eyeHeight}/>}
          </div>
        </section>
        {!editing && phase!=='unsupported' && <form className="setup" onSubmit={e=>{e.preventDefault();create()}} noValidate>
          <h1>お部屋をつくる</h1>
          <p>無料・登録不要。形と広さを選び、実寸で家具を配置できます。</p>
          <h3>部屋の形</h3>
          <Shapes value={shape} change={choose}/>
          {shape==='custom' && <button type="button" className="textButton" onClick={custom}><Icon name="edit"/>間取りを編集</button>}
          <SetupArea entry={entry} change={value=>{setError('');setEntry(value)}}/>
          <button className="primary start" disabled={!live}>部屋を作成する <Icon name="arrow"/></button>
          <div className="bookTabs">
            <button type="button" disabled={!live} onClick={()=>rooms.show('templates')}>テンプレート</button>
            <button type="button" disabled={!live} onClick={()=>rooms.show('saved')}>マイルーム</button>
          </div>
          {rooms.index.rooms[0] && <button type="button" className="resume" disabled={!live}
            onClick={()=>rooms.open(rooms.index.rooms[0])}>続きから開く · {rooms.index.rooms[0].name}</button>}
          <small>登録不要・無料でお使いいただけます</small>
        </form>}
        {editing && !walk && <aside id="settings" className="right">
          <Properties key={state.selected} state={state} send={send} custom={custom} adjust={()=>{setPanel('');setChosen(state.selected)}}/>
        </aside>}
        {editing && !walk && <div className="mobileDock" role="group" aria-label="編集メニュー">
          <button aria-controls="catalog" aria-expanded={panel==='catalog'}
            onClick={()=>setPanel(panel==='catalog'?'':'catalog')}>
            <Icon name={panel==='catalog'?'close':'plus'}/>{panel==='catalog'?'閉じる':'家具・設備'}</button>
          <button aria-controls="settings" aria-expanded={panel==='settings'}
            onClick={()=>{
              if(panel==='settings')return setPanel('')
              if(!state.selected)send({type:'Select',payload:'room'})
              setPanel('settings')
            }}>
            <Icon name={panel==='settings'?'close':'edit'}/>{panel==='settings'?'閉じる':!state.selected||state.selected==='room'?'部屋の設定':'選択を編集'}</button>
          <button onClick={custom}><Icon name="plan"/>間取り</button>
        </div>}
      </main>
      <Guide/>
    </div>
    {rooms.modal}
    {draft && <PlanDraft initial={draft} initialArea={design?.room.floorArea??(area>0 && Number.isFinite(area)?area:24)}
      close={()=>{setDraft(undefined);setError('')}} onApply={(v,floorArea)=>{
      if(editing) return send({type:'UpdateRoom',payload:{shape:'custom',vertices:v,floorArea}})
      setEntry({unit:'m²',text:String(Number(floorArea.toFixed(9)))})
      setShape('custom')
      setVertices(v)
      return true
    }}/>}
    {!walk && toast}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)

