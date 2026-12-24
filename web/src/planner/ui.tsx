import {Paint} from './Paint.tsx'
import { FurnitureFinishes,RoomFinishes } from './Finishes.tsx'
import { useState } from 'react'
import { envelope } from './selection.ts'
import { coordinated, decorGroups, library as legacy, inventory as library, materials, profiles, styleIds, styles, tableTops, wallDecor } from './catalog.ts'
import { baseOf, bedWidths, codes, family, groups, model, tabletop, treatments } from './variants.ts'
import { daylightNames, type Lighting } from './viewSettings.ts'
import { tatamiSize } from './edgeEdit.ts'
import type { CameraAction, Command, Design, Fixture, Item, Shape, Snapshot, Style, View } from './types.ts'

const paths={
  expand:'M9 3H3V9M15 3H21V9M3 15V21H9M21 15V21H15',
  shrink:'M3 9H9V3M21 9H15V3M9 21V15H3M15 21V15H21',
  day:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2V4M12 20V22M2 12H4M20 12H22M5 5 6.5 6.5M17.5 17.5 19 19M19 5 17.5 6.5M6.5 17.5 5 19',
  dusk:'M2 16H22M5 20H19M6 16a6 6 0 0 1 12 0M12 3V6M3 7 5 9M21 7 19 9',
  night:'M20 15A9 9 0 0 1 9 3 9.1 9.1 0 1 0 20 15Z',
  lamp:'M9 17C9 14 5 14 5 9a7 7 0 0 1 14 0c0 5-4 5-4 8ZM10 21H14',
  home:'M3 10 12 3 21 10V21H3Z M9 21V14H15V21',
  cube:'M3 7 12 2 21 7V17L12 22 3 17Z M3 7 12 12 21 7M12 12V22',
  plan:'M3 3H21V21H3Z M3 12H12V3M12 21V16M17 12H21',
  walk:'M15 5a1.6 1.6 0 1 1 0-3 1.6 1.6 0 0 1 0 3ZM6 12 8 8 13 7 16 12 20 13M13 7 11 14 16 17 17 22M11 14 9 19 4 21',
  undo:'M9 4 3 10 9 16M3 10H14Q21 10 21 16V19',
  redo:'M15 4 21 10 15 16M21 10H10Q3 10 3 16V19',
  png:'M12 3V15M7 10 12 15 17 10M4 15V21H20V15',
  arrow:'M4 12H20M14 6 20 12 14 18', next:'M9 6 15 12 9 18',prev:'M15 6 9 12 15 18',
  plus:'M5 12H19M12 5V19', minus:'M5 12H19', up:'M6 15 12 9 18 15', down:'M6 9 12 15 18 9',
  pan:'M12 2V22M9 5 12 2 15 5M9 19 12 22 15 19M2 12H22M5 9 2 12 5 15M19 9 22 12 19 15',
  turnLeft:'M8 4 3 9 8 14M3 9H13C23 9 23 20 13 20H9',
  turnRight:'M16 4 21 9 16 14M21 9H11C1 9 1 20 11 20H15',
  hand:'M7 12V5a1.5 1.5 0 0 1 3 0V11M10 6V3a1.5 1.5 0 0 1 3 0V11M13 5a1.5 1.5 0 0 1 3 0V11M16 7a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7C8 22 7 20 4 15L2.8 13a1.7 1.7 0 0 1 2.6-2L7 13V11',
  reset:'M3 4V10H9M3 10A9 9 0 1 1 4 17',check:'M4 12 10 18 20 6',
  copy:'M9 9H21V21H9Z M5 15H3V3H15V5',
  trash:'M3 6H21M9 6V3H15V6M6 6 7 21H17L18 6M10 10V17M14 10V17',
  edit:'M3 21 4 15 16 3 21 8 9 20ZM13 6 18 11',
  chair:'M5 12V7Q5 4 8 4H16Q19 4 19 7V12M6 19V21M18 19V21M3 18V12Q3 9 6 11V14H18V11Q21 9 21 12V18Z',
  book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  help:'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M9 9A3 3 0 1 1 13 12L12 13V14M12 17h.01',
  door:'M3 21H21M6 21V3H18V21M14 12H15',
  info:'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M12 11V17M12 7h.01',
  mouse:'M5 10A7 7 0 0 1 19 10V14A7 7 0 0 1 5 14ZM12 6V10',
  close:'M6 6 18 18M6 18 18 6'
}
export type IconName=keyof typeof paths
export function Icon({name}:{name:IconName}) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export type Send=(cmd:Command)=>boolean
const shapes:Record<Shape,[string,string]>={
  rectangle:['長方形','M3 8H43V34H3Z'],square:['正方形','M7 5H39V37H7Z'],
  ell:['L字型','M5 5H41V22H25V37H5Z'],custom:['カスタム','M5 35V12L20 5H41V35Z']
}
export function Shapes({value,change}:{value:Shape,change:(s:Shape)=>void}) {
  return <div className="shapes">{(Object.keys(shapes) as Shape[]).map(key=>
    <button key={key} type="button" aria-pressed={value===key} onClick={()=>change(key)}>
      {value===key && <i><Icon name="check"/></i>}
      <svg viewBox="0 0 46 42" aria-hidden="true" width="48" height="43"><path d={shapes[key][1]}
        fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round"
        strokeDasharray={key==='custom'?'5 4':undefined}/>
        {key==='custom' && <path d={paths.edit} transform="translate(12 10) scale(.9)" fill="none" stroke="currentColor" strokeWidth="2"/>}
      </svg>{shapes[key][0]}
    </button>)}</div>
}

export function LightControls({lighting,send,open,toggle}:{lighting:Lighting,send:Send,open:boolean,toggle:()=>void}) {
  const set=(patch:Partial<Lighting>)=>send({type:'SetLighting',payload:{...lighting,...patch}})
  return <div className="lights" role="group" aria-label="照明">
    <div className="daylight" role="group" aria-label="外の明るさ">
      {(['day','dusk','night'] as const).map(time=>
        <button key={time} aria-pressed={time===lighting.daylight} onClick={()=>set({daylight:time})}>
          <Icon name={time}/>{daylightNames[time]}</button>)}
    </div>
    <button className="indoor" role="switch" aria-checked={lighting.indoor}
      title="室内灯の一括オン・オフ" onClick={()=>set({indoor:!lighting.indoor})}>
      <Icon name="lamp"/>室内灯<i/></button>
    <button className="individual" aria-expanded={open} onClick={toggle}>個別</button>
  </div>
}

export function Numeric({label,value,update,unit='cm',min,max}:{
  label:string,value:number,update:(n:number)=>void,unit?:string,min?:number,max?:number
}) {
  const current=String(Number(value.toFixed(3)))
  const step=unit==='畳'?.5:unit==='m²'?.1:1
  function change(sign:number) {
    update(Number((value+step*sign).toFixed(8)))
  }
  return <div className="field numeric"><div>{label}</div>
    <span>
      <button aria-label={label+'を減らす'} title={'−'+step+' '+unit} disabled={min!==undefined && value<=min} onClick={()=>change(-1)}><Icon name="minus"/></button>
      <input aria-label={label+' '+unit} type="number" step="any" min={min} max={max} required defaultValue={current} key={current}
      onKeyDown={e=>{
        if(e.key==='Enter') e.currentTarget.blur()
        if(e.key==='Escape') {e.currentTarget.value=current;e.currentTarget.blur()}
      }}
      onBlur={e=>{
        const n=e.currentTarget.valueAsNumber
        if(!Number.isFinite(n)) e.currentTarget.reportValidity()
        e.currentTarget.value=current
        if(Number.isFinite(n) && n!==Number(current)) update(n)
      }}/><small>{unit}</small>
      <button aria-label={label+'を増やす'} title={'＋'+step+' '+unit} disabled={max!==undefined && value>=max} onClick={()=>change(1)}><Icon name="plus"/></button>
    </span>
  </div>
}
function ItemProps({obj,send,design}:{obj:Item,send:Send,design:Design}) {
  const edit=(payload:Partial<Item>)=>send({type:'UpdateObject',payload})
  const lock=<button className="wide lockItem" aria-pressed={!!obj.isLocked}
    onClick={()=>send({type:'LockObject',payload:!obj.isLocked})}>{obj.isLocked?'固定を解除':'家具を固定'}</button>
  if(obj.isLocked)return <><h2>{obj.name}</h2>{lock}<p>固定中は移動・編集・削除と一括変更を防ぎます。</p>
    <button className="wide" onClick={()=>send({type:'Duplicate'})}><Icon name="copy"/>複製して編集</button></>
  return <><h2>{obj.name}</h2>{lock}
    {obj.surfaceId && <label className="field">家具に追従する<input type="checkbox" checked={obj.follow!==false}
      onChange={e=>edit({follow:e.target.checked})}/></label>}
    {family(obj.modelId) && <label className="field">種類<select value={obj.modelId}
      onChange={e=>send({type:'ChangeVariant',payload:e.target.value})}>
      {codes.filter(c=>c[0]===family(obj.modelId)).map(c=><option key={c} value={model(c)}>{library[model(c)][0]}</option>)}
    </select></label>}
    {['B04','D03'].includes(obj.modelId) && <button className="wide" onClick={()=>edit({mirrored:!obj.mirrored})}>左右反転</button>}
    {family(obj.modelId)==='E' && <label className="field">ベッド幅<select
      value={Object.values(bedWidths).includes(Math.round(obj.width*100))?Math.round(obj.width*100):''} onChange={e=>edit({width:Number(e.target.value)/100})}>
      <option value="" disabled>カスタム</option>
      {Object.entries(bedWidths).map(([k,w])=><option key={k} value={w}>{k} {w} cm</option>)}
    </select></label>}
    <Numeric label="幅" value={obj.width*100} update={n=>edit({width:n/100})}/>
    <Numeric label="奥行き" value={obj.depth*100} update={n=>edit({depth:n/100})}/>
    <Numeric label="高さ" value={obj.height*100} update={n=>edit({height:n/100})}/>
    <Numeric label="床からの高さ" value={obj.position.y*100} update={n=>edit({position:{...obj.position,y:n/100}})}/>
    {obj.mount?<><label className="field">取り付け先<select value={obj.mount.wallId} onChange={e=>edit({mount:{wallId:e.target.value,offset:0}})}>{design.walls.map((w,i)=><option key={w.id} value={w.id}>壁 {i+1}</option>)}</select></label>
      <Numeric label="壁始点から中心" value={obj.mount.offset*100} update={n=>edit({mount:{...obj.mount!,offset:n/100}})}/></>:<Numeric label="回転角度" unit="°" value={obj.rotation} update={n=>edit({rotation:n})}/>}
    {obj.category!=='custom' && <div className="designGroup">
      <div>デザイン <small>この{obj.category==='generic'?'家具':obj.category==='decor'?'小物':'設備'}のみ</small></div>
      <div className="designs" role="group" aria-label="デザイン">
        {styleIds.map(style=>{
          const palette=materials(obj.modelId,style)
          return <button key={style} aria-pressed={style===obj.style}
            onClick={()=>edit({style})} title={styles[style]+'のデザインと配色を適用'}>
            {coordinated(obj) ? <img alt="" src={thumbnail(obj.modelId,style)}/> :
              <span aria-hidden="true" style={{background:'linear-gradient(115deg,'+palette.main+' 48%,'+palette.wood+' 48% 73%,'+palette.metal+' 73%)'}}/>}
            {styles[style]}</button>
        })}
      </div>
    </div>}
    <Paint label="カラー" color={obj.color} update={color=>edit({color})}/>
    <FurnitureFinishes key={obj.modelId+obj.style} item={obj} edit={edit}/>
    {family(obj.modelId)==='I' && <p>3D・室内体験の「室内灯」で点灯・消灯します。</p>}
    {obj.mount?<p>絵をドラッグして壁沿いに移動。別の壁や床の縁に移すと向きが変わります。3Dでは上下にも動かせます。</p>:<p>四隅の白い四角で幅と奥行き、緑の丸で回転を調整できます。3Dでは「高さ」でサイズ、「上下移動」で床からの位置を変えられます。</p>}
    <div className="buttons"><button onClick={()=>send({type:'Duplicate'})}><Icon name="copy"/>複製</button>
      <button className="delete" onClick={()=>send({type:'Delete'})}><Icon name="trash"/>削除</button></div>
  </>
}

function FixtureProps({obj,send,design}:{obj:Fixture,send:Send,design:Design}) {
  const edit=(payload:Partial<Fixture>)=>send({type:'UpdateFixture',payload})
  return <><h2>{obj.type==='door'?'ドア':'窓'}</h2>
    {obj.type==='window' && <label className="field">窓まわり<select value={obj.treatment??''}
      onChange={e=>edit({treatment:e.target.value})}><option value="">なし</option>
      {Object.entries(treatments).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select></label>}
    <label className="field">取り付け先<select value={obj.wallId} onChange={e=>edit({wallId:e.target.value})}>
      {design.walls.map((w,i)=><option value={w.id} key={w.id}>壁 {i+1}</option>)}</select></label>
    <Numeric label="壁始点から中心" value={obj.offset*100} update={n=>edit({offset:n/100})}/>
    <Numeric label="幅" value={obj.width*100} update={n=>edit({width:n/100})}/>
    <Numeric label="高さ" value={obj.height*100} update={n=>edit({height:n/100})}/>
    <Numeric label="下端の高さ" value={obj.bottomHeight*100} update={n=>edit({bottomHeight:n/100})}/>
    <Paint label="カラー" color={obj.color} update={color=>edit({color})}/>
    <p>{obj.type==='window'
      ?'窓の内側をつかんで別の壁へ。手前の壁には床の縁の緑の線までドラッグします。3Dでは窓を上下に移動でき、上下の丸で高さも変えられます。'
      :'別の壁に移すときは、2Dで壁までドラッグします。'}</p>
    <button className="delete" onClick={()=>send({type:'Delete'})}><Icon name="trash"/>削除</button>
  </>
}
export function Properties({state,send,custom,adjust}:{state:Snapshot,send:Send,custom:()=>void,adjust:()=>void}) {
  const d=state.design!,r=d.room
  const obj=d.objects.find(o=>o.id===state.selected)
  const f=d.fixtures.find(o=>o.id===state.selected)
  const chosen=d.objects.filter(o=>state.selection.includes(o.id))
  if(chosen.length>1){
    const box=envelope(chosen),locked=chosen.some(o=>o.isLocked)
    const group=chosen.every(o=>o.groupId && o.groupId===chosen[0].groupId)
    return <><h2>{chosen.length}点を選択中</h2>
      <button className="wide primary" onClick={()=>send({type:group?'Ungroup':'Group'})}>{group?'グループ解除':'グループ化'}</button>
      <button className="wide" onClick={()=>send({type:'LockObject',payload:!locked})}>{locked?'固定を解除':'まとめて固定'}</button>
      <p>幅 × 奥行き × 高さ<br/>{[box.width,box.depth,box.height].map(n=>Math.round(n*100)).join(' × ')} cm</p>
      {!locked && <>
        <Numeric label="回転させる角度" value={0} unit="°" update={angle=>send({type:'Transform',payload:{angle}})}/>
        <div className="buttons">{[-90,90].map(angle=><button key={angle} onClick={()=>send({type:'Transform',payload:{angle}})}>{angle}°</button>)}</div>
        <Numeric label="床からの高さ" value={box.y*100} min={0} update={n=>send({type:'Transform',payload:{y:n/100-box.y}})}/>
        <Paint label="まとめて色を変更" color={chosen[0].color} update={color=>send({type:'UpdateObject',payload:{color}})}/>
      </>}
      <div className="buttons"><button onClick={()=>send({type:'Duplicate'})}>複製</button>
        <button disabled={locked} className="delete" onClick={()=>send({type:'Delete'})}>削除</button></div>
      <button className="wide" onClick={()=>send({type:'EscapeSelection'})}>選択解除</button>
      <h3>選択した家具</h3>{chosen.map(o=><button className="wide" key={o.id}
        onClick={()=>send({type:'Select',payload:o.id,individual:true})}>{o.name}を個別編集</button>)}</>
  }
  if(obj) return <>{state.individual&&obj.groupId&&<button className="wide" onClick={()=>send({type:'EscapeSelection'})}>グループに戻る</button>}{state.view==='orbit' && baseOf(obj.modelId)==='lamp' &&
    <button className="wide" onClick={adjust}><Icon name="lamp"/>光を調整</button>}<ItemProps obj={obj} send={send} design={d}/></>
  if(f) return <FixtureProps obj={f} send={send} design={d}/>
  if(state.selected==='room') return <><h2>部屋の設定</h2>
    <Numeric label="床面積" unit="m²" value={r.floorArea} update={floorArea=>send({type:'UpdateRoom',payload:{floorArea}})}/>
    <Numeric label="畳数" unit="畳" value={r.floorArea/tatamiSize} update={n=>send({type:'UpdateRoom',payload:{floorArea:n*tatamiSize}})}/>
    <div className="areaNote">1畳 ＝ {tatamiSize} m² で換算</div>
    <Numeric label="天井高" value={r.ceilingHeight*100} update={n=>send({type:'UpdateRoom',payload:{ceilingHeight:n/100}})}/>
    <RoomFinishes design={d} send={send}/>
    <button className="wide" onClick={custom}><Icon name="edit"/>間取りを編集</button>
    <p>辺の数値をクリックすると、長さと床面積が変わります。家具の大きさと位置は維持されます。</p>
  </>
  return <><h2>操作ガイド</h2>
    <p>左の一覧から家具や設備をクリックして追加しましょう。</p>
    <h3>移動と編集</h3><p>ドラッグで移動。選択すると、ここで寸法や色を変更できます。</p>
    <h3>視点の操作</h3><p>床や壁をドラッグして移動。3Dでは背景を左ドラッグするか、右ドラッグで回転。2Dでは背景も移動です。ホイールで拡大・縮小できます。「移動専用」を押すと家具の上でも画面を動かせます。</p>
    <h3>編集のショートカット</h3><p>Shift＋クリックで複数選択、Shift＋ドラッグで範囲選択。Ctrl＋G でグループ化、Ctrl＋Shift＋G で解除。右クリックで色や配置を編集。Ctrl＋C／X／V でコピー・切り取り・貼り付け、Ctrl＋D で複製、Backspace または Delete で削除。Ctrl＋Z で戻り、Ctrl＋Y で進みます。</p>
    <button className="wide" onClick={()=>send({type:'Select',payload:'room'})}><Icon name="home"/>部屋の設定</button>
  </>
}

const thumbs=import.meta.glob<string>('./thumbs/*.png',{eager:true,query:'?url&no-inline',import:'default'})
function thumbnail(id:string,style:Style) {
  return thumbs['./thumbs/'+(style==='standard'?'':style+'-')+id+'.png']
}
type CatalogStyle={catalogStyle:Style,setCatalogStyle:(style:Style)=>void}
function StylePicker({objects,send,catalogStyle:style,setCatalogStyle}:CatalogStyle & {objects:Item[],send:Send}) {
  const furniture=objects.filter(o=>!o.isLocked && coordinated(o))
  const target=furniture.some(o=>o.category==='decor') ?
    furniture.some(o=>o.category==='generic')?'家具・小物':'小物' : '家具'
  const dirty=furniture.some(o=>o.style!==style || o.color!==materials(o.modelId,style).main || Object.keys(o.partColors??{}).length || (o.fabric && o.fabric!=='auto'))
  const p=profiles[style]
  return <section className="stylePicker" aria-label="家具のスタイル">
    <label>スタイル
      <span className="styleSelect">
        <span className="samples" aria-hidden="true">{[p.fabric,p.body,p.accent].map((c,i)=><i key={i} style={{background:c}}/>)}</span>
        <select value={style} onChange={e=>setCatalogStyle(e.target.value as Style)}>
          {styleIds.map(s=><option value={s} key={s}>{styles[s]}</option>)}
        </select>
      </span>
    </label>
    <div className="styleSummary">{p.description}</div>
    {dirty && <button className="applyStyle" onClick={()=>send({type:'ApplyFurnitureStyle',payload:style})}
      title={'配置済みの'+target+'の形と色を「'+styles[style]+'」に揃えます。「戻る」で元に戻せます。'}>
      配置済みの{target}{furniture.length}点にも適用
    </button>}
  </section>
}
const categories = [['generic','家具'],['decor','小物'],['fixed','設備'],['custom','カスタム']] as const
export function Library({state,send,catalogStyle,setCatalogStyle}:{state:Snapshot,send:Send} & CatalogStyle) {
  const [category,choose]=useState<string>('generic')
  const [group,setGroup]=useState('')
  const [surface,setSurface]=useState('')
  const d=state.design!
  const tables=d.objects.filter(o=>tableTops.includes(o.modelId))
  const surfaceId=tables.find(o=>o.id===surface)?.id
  const styled=category==='generic'&&!['N','J'].includes(group)||category==='decor'
  const names={window:'窓',door:'ドア'}
  const sub=(key:string)=>key==='X'?Object.keys(legacy).filter(id=>legacy[id][1]==='generic'&&!family(id)):
    codes.filter(c=>c[0]===key).map(model)
  const ids=category==='generic'?sub(group):Object.keys(legacy).filter(id=>legacy[id][1]===category)
  const win=d.fixtures.find(f=>f.id===state.selected&&f.type==='window')
  function navigate(key:string,el:HTMLElement){
    setGroup(key)
    setSurface(tables.find(o=>o.id===state.selected)?.id??'')
    el.closest('aside')?.scrollTo(0,0)
  }
  if(category==='fixed') ids.unshift('door','window')
  function tile(id:string) {
    const fixture=id==='window'||id==='door'
    const spec=library[id]
    const title=fixture?names[id]:spec[0]+'　幅 '+Math.round(spec[2]*100)+' × 奥行 '+Math.round(spec[3]*100)+' × 高さ '+Number((spec[4]*100).toFixed(2))+' cm'
    const style=styled?catalogStyle:'standard'
    const top=(category==='decor'&&!wallDecor.includes(id)||tabletop(id))?surfaceId:undefined
    return <button key={id} title={styled?styles[style]+'の'+title:title}
      onClick={()=>send(fixture ? {type:'AddFixture',payload:id} : {type:'AddObject',payload:id,style,surfaceId:top})}>
      <img src={thumbnail(id,style)} alt=""/>{fixture?names[id]:library[id][0]}</button>
  }
  return <>
    <button className="roomLink" onClick={()=>send({type:'Select',payload:'room'})}>
      <Icon name="home"/>{shapes[d.room.shape][0]}・{Number(d.room.floorArea.toFixed(2))} m²<Icon name="next"/>
    </button>
    <div className="categories">{categories.map(([id,name])=>
      <button key={id} aria-pressed={category===id} onClick={e=>{
        if(id==='decor' && category!==id) setSurface(tables.find(o=>o.id===state.selected)?.id??'')
        choose(id)
        setGroup('')
        e.currentTarget.closest('aside')?.scrollTo(0,0)
      }}>{name}</button>)}</div>
    {styled && <StylePicker objects={d.objects} send={send}
      catalogStyle={catalogStyle} setCatalogStyle={setCatalogStyle}/>}
    {group && <button className="groupBack" onClick={e=>navigate('',e.currentTarget)}>‹ 家具一覧　/　{groups[group]}</button>}
    {(category==='decor'||ids.some(tabletop)) && <>
      <label className="decorSurface">置き場所
        <select value={surfaceId??''} onChange={e=>setSurface(e.target.value)}>
          <option value="">床</option>
          {tables.map(t=><option value={t.id} key={t.id}>{d.objects.indexOf(t)+1}. {t.name}の上</option>)}
        </select>
      </label>
      <p className="decorNote">{surfaceId?'家具の移動・回転・高さに追従します。小物の設定で解除できます。':tables.length?'家具を選ぶと天板に置けます。':'テーブルやチェストを置くと、天板も選べます。'}</p>
    </>}
    {category==='generic'&&!group ? <div className="library">
      {Object.entries(groups).map(([key,label])=>{
        const preview=key==='J'?'window':key==='B'?model('B03'):sub(key)[0]
        return <button key={key} onClick={e=>navigate(key,e.currentTarget)}>
          <img alt="" src={thumbnail(preview,['N','J'].includes(key)?'standard':catalogStyle)}/>
          <span>{label} ›</span></button>
      })}
    </div> : group==='J'? <>
      <button className="wide" onClick={()=>send({type:'AddFixture',payload:'window'})}>窓だけを追加</button>
      <h3>窓まわり</h3>
      <p className="decorNote">{win?'選択中の窓に適用します。':'窓と一緒に追加します。既存の窓に付ける場合は先に窓を選択してください。'}</p>
      <div className="library treatments">{Object.entries(treatments).map(([k,label])=><button key={k} aria-pressed={win?.treatment===k}
        onClick={()=>send(win?{type:'UpdateFixture',payload:{treatment:k}}:{type:'AddFixture',payload:'window',treatment:k})}><span aria-hidden="true" className={'curtain '+k}/>{label}</button>)}</div>
    </> : category==='decor' ? <>
      {Object.entries(decorGroups).map(([title,items])=><section key={title}>
        <h3 className="wallDecor">{title}</h3>
        <div className="library">{items.map(tile)}</div>
      </section>)}
    </> : <div className="library">{ids.map(tile)}</div>}
    {d.objects.length+d.fixtures.length>0 && <details className="placed">
      <summary>配置済み（{d.objects.length+d.fixtures.length}）</summary>
      {[...d.objects,...d.fixtures].map((o,i)=><button key={o.id} aria-pressed={state.selected===o.id||state.selection.includes(o.id)}
        onClick={e=>send(e.shiftKey||e.ctrlKey||state.multi?{type:'ToggleSelection',payload:[o.id]}:{type:'Select',payload:o.id})}>{i+1}. {'name' in o ? o.name+(o.isLocked?'（固定）':'') : names[o.type]}</button>)}
    </details>}
  </>
}

export function CameraButtons({state,send}:{state:Snapshot,send:Send}) {
  function control(key:CameraAction,icon:IconName,label:string,text?:string) {
    return <button title={label} aria-label={label} aria-pressed={key==='pan'?state.panning:undefined}
      onClick={()=>send({type:'CameraCommand',payload:key})}><Icon name={icon}/>{text}</button>
  }
  return <div className="controls" role="group" aria-label="視点の操作">
    {state.view==='orbit' && <>
      <div className="controlSet">{control('left','turnLeft','左に回転','左回転')}{control('right','turnRight','右に回転','右回転')}</div>
      <div className="controlSet">{control('down','down','横から見る')}<span>傾き</span>{control('up','up','上から見る')}</div>
    </>}
    <div className="controlSet">{control('out','minus','縮小')}<span>ズーム</span>{control('in','plus','拡大')}</div>
    <div className="controlSet">{control('pan','hand','移動専用（家具の上でも画面を移動）','移動専用')}
      {control('home','reset','視点をリセット','リセット')}</div>
  </div>
}

const views:[View,IconName,string][]=[['plan','plan','2D'],['orbit','cube','3D'],['walk','walk','室内体験']]
export function Views({state,send}:{state:Snapshot,send:Send}) {
  return <div className="tabs" role="group" aria-label="視点">{views.map(([v,icon,label])=>
    <button className={v==='walk'?'enterRoom':undefined} key={v} aria-pressed={v===state.view} onClick={()=>send({type:'SetView',payload:v})}>
      <Icon name={icon}/>{label}</button>)}</div>
}
