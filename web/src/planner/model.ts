import {copies,followers,grouped,linked,selectable,transformSet} from './selection.ts'
import { zones, floors, papers, fabrics, check, type Command, type Design, type Fixture, type Item, type Snapshot, type View } from './types.ts'
import { area, normalize, epsilon, hex, makeRoom, positive, uid, wallsFor } from './polygon.ts'
import { resizeEdge } from './edgeEdit.ts'
import { attach, fits, fixtureFits, initialWallPosition, onTabletop, placement } from './collision.ts'
import { coordinated, inventory, itemFor, opening, styledItem, styles, tableTops, wallDecor } from './catalog.ts'
import { artwork, fitArt, occupied, remount } from './art.ts'
import { transferWindow } from './windowEdit.ts'
import { baseOf, ceiling, family, hanging, tabletop, treatments } from './variants.ts'
import { type Bulb, mainLight, standingHeight, daylight, daylightNames, eyeLevel } from './viewSettings.ts'

function isLamp(d:Design,id:string) {
  return id===mainLight || d.objects.some(o=>o.id===id && baseOf(o.modelId)==='lamp')
}
function validBulb(value:Bulb) {
  return value && typeof value.on==='boolean' && typeof value.color==='string' && hex(value.color)
    && Number.isInteger(value.brightness) && value.brightness>=0 && value.brightness<=100
}

export function validate(d:Design) {
  const r=d.room
  const color=(v:unknown)=>typeof v==='string' && hex(v)
  check((r.flooring===undefined || Object.hasOwn(floors,r.flooring)) &&
    (r.floorTurn===undefined || typeof r.floorTurn==='boolean') &&
    (r.wallpaper===undefined || Object.hasOwn(papers,r.wallpaper)) &&
    [r.ceilingColor,r.trimColor].every(c=>c===undefined || color(c)),'内装の設定を確認してください。')
  if(r.accents!==undefined)check(r.accents && typeof r.accents==='object' && !Array.isArray(r.accents) &&
    Object.entries(r.accents).every(([id,a])=>d.walls.some(w=>w.id===id) &&
      a && typeof a==='object' && !Array.isArray(a) && (a.color===undefined || color(a.color)) &&
      (a.paper===undefined || Object.hasOwn(papers,a.paper))),'アクセント壁の設定を確認してください。')
  const byId=new Map(d.objects.map(o=>[o.id,o]))
  for(const item of d.objects) {
    if(item.groupId!==undefined)check(typeof item.groupId==='string'&&item.groupId&&selectable(item),'グループを確認してください。')
    if(item.surfaceId!==undefined){
      const host=byId.get(item.surfaceId)
      check(host&&host!==item&&!host.surfaceId&&!item.mount,'小物の置き場所を確認してください。')
    }
    check(item.follow===undefined||typeof item.follow==='boolean','小物の追従設定を確認してください。')
    check(item.raisedTap===undefined || (item.modelId==='kitchen' && typeof item.raisedTap==='boolean'),'水栓の設定を確認してください。')
    if(item.partColors!==undefined)check(item.partColors && typeof item.partColors==='object' &&
      !Array.isArray(item.partColors) && Object.entries(item.partColors).every(([part,c])=>Object.hasOwn(zones,part) && color(c)),
      'パーツの色を確認してください。')
    check(item.fabric===undefined || Object.hasOwn(fabrics,item.fabric),'張り地の種類を確認してください。')
    check(Object.hasOwn(styles,item.style),'デザインを選んでください。')
    const { width,depth,height,rotation,position:p }=item
    check([width,depth,height].every(positive) && [p.x,p.z,p.y,rotation].every(Number.isFinite) && hex(item.color),
      '寸法には正の値、角度と位置には数値を指定してください。')
    check(p.y>=0 && p.y+height<=d.room.ceilingHeight+epsilon,item.name+'が床または天井を越えています。')
    check(fits(item,p,d.room.vertices),item.name+'が壁に重なるか、部屋の外にはみ出します。')
  }
  for(const f of d.fixtures) {
    check(!f.treatment || f.type==='window' && Object.hasOwn(treatments,f.treatment),'窓まわりを選び直してください。')
    const wall=d.walls.find(w=>w.id===f.wallId)
    check(wall,'設備が付いている壁は分割・削除できません。先に設備を移動してください。')
    check([f.width,f.height].every(positive) && Number.isFinite(f.bottomHeight) && f.bottomHeight>=0 &&
      f.bottomHeight+f.height<=d.room.ceilingHeight+epsilon && hex(f.color),'開口部の寸法または高さを確認してください。')
    check(fixtureFits(f,wall,d.fixtures),'開口部が壁の端を越えるか、他の開口部と重なります。')
  }
}

export function restoreDesign(d:Design) {
  const room=d.room
  normalize(room.vertices)
  check(room.id==='room' && positive(room.floorArea) && positive(room.ceilingHeight) &&
    ['rectangle','square','ell','custom'].includes(room.shape) && hex(room.floorColor) && hex(room.wallColor) &&
    Math.abs(area(room.vertices)-room.floorArea)<epsilon,'保存された間取りが不正です。')
  const ids=new Set(['room',mainLight])
  for(const o of [...d.objects,...d.fixtures]){
    check(typeof o.id==='string' && !!o.id && !ids.has(o.id),'保存されたIDが不正です。')
    ids.add(o.id)
  }
  for(const o of d.objects)check(Object.hasOwn(inventory,o.modelId) && typeof o.name==='string' &&
    (o.isLocked===undefined || typeof o.isLocked==='boolean'),'保存された家具が不正です。')
  for(const f of d.fixtures)check(['door','window'].includes(f.type) && Number.isFinite(f.offset),'保存された設備が不正です。')
  const restored=remount({...d,walls:wallsFor(room)},true)
  validate(restored)
  return restored
}

export class Planner {
  design:Design|null=null
  selected=''
  version=0
  view:View='orbit'
  lighting={...daylight}
  private preferredHeight=standingHeight
  get eyeHeight() {
    return this.design?eyeLevel(this.design.room,this.preferredHeight):this.preferredHeight
  }
  measure:Snapshot['measure']=''
  panning=false
  mobileTool:Snapshot['mobileTool']=null
  resetTool() {
    if(this.mobileTool)this.mobileTool='move'
  }
  selection:string[]=[]
  individual=false
  multi=false
  get members(){
    const ids=new Set(this.selection)
    return this.design?.objects.filter(o=>ids.has(o.id))??[]
  }
  choose(ids:string[],individual=false){
    this.selection=ids
    this.selected=ids.at(-1)??''
    this.individual=individual
    this.resetTool()
  }
  private bundle?:{items:Item[],bulbs:(Bulb|undefined)[]}
  private clip?:{object:Item|Fixture,bulb?:Bulb}
  private past:Design[]=[]
  private future:Design[]=[]

  snapshot():Snapshot {
    // Retain deleted lights for undo, but omit them from saved rooms.
    const bulbs=this.lighting.bulbs
    const lighting=bulbs && this.design ? {...this.lighting,bulbs:Object.fromEntries(
      Object.entries(bulbs).filter(([id])=>isLamp(this.design!,id)))} : this.lighting
    return {selection:this.selection,multi:this.multi,individual:this.individual, measure:this.measure,design:this.design, selected:this.selected, version:this.version,
      eyeHeight:this.eyeHeight,lighting,
      mobileTool:this.mobileTool, view:this.view, panning:this.panning, canUndo:this.past.length>0, canRedo:this.future.length>0 }
  }
  get item() { return this.design?.objects.find(f=>f.id===this.selected) }
  get fixture() { return this.design?.fixtures.find(f=>f.id===this.selected) }

  commit(next:Design,selected=this.selected) {
    check(this.view!=='walk','室内体験を終了してから編集してください。')
    if(next.objects.some(o=>o.groupId)){
      const count=new Map<string,number>()
      for(const o of next.objects)if(o.groupId)count.set(o.groupId,(count.get(o.groupId)??0)+1)
      next={...next,objects:next.objects.map(o=>{
        if(!o.groupId||count.get(o.groupId)!>1)return o
        const copy={...o};delete copy.groupId;return copy
      })}
    }
    if(next.objects.some(o=>o.mount))next=remount(next)
    validate(next)
    if(JSON.stringify(next)===JSON.stringify(this.design)) return
    if(this.design) this.past.push(structuredClone(this.design))
    if(this.past.length>30) this.past.shift()
    this.future=[]
    this.design=next
    if(selected!==this.selected)this.resetTool()
    if(selected!==this.selected){this.selection=[];this.individual=false;this.multi=false}
    this.selected=selected
    this.version++
  }

  edit(cmd:Command) {
    const d=this.design
    if(cmd.type==='OpenRoom'){
      const data=cmd.payload
      check(!data || (positive(data.eyeHeight) && Object.hasOwn(daylightNames,data.lighting.daylight) &&
        typeof data.lighting.indoor==='boolean'),'保存データを読み込めません。')
      const design=data?restoreDesign(data.design):null
      const bulbs=data?.lighting.bulbs
      check(bulbs===undefined || (design && bulbs && typeof bulbs==='object' && !Array.isArray(bulbs) &&
        Object.entries(bulbs).every(([id,v])=>isLamp(design,id) && validBulb(v))),'保存された照明設定が不正です。')
      this.choose([]);this.multi=false
      this.design=design
      this.selected=''
      this.lighting={...(data?.lighting??daylight)}
      this.preferredHeight=data?.eyeHeight??standingHeight
      this.panning=false
      this.view='orbit'
      this.resetTool()
      this.past=[]
      this.future=[]
      this.version++
      return
    }
    if (cmd.type==='CreateRoom') {
      check(!d,'部屋はすでに作成されています。')
      const room=makeRoom(cmd.payload)
      return this.commit({room,walls:wallsFor(room),objects:[],fixtures:[]})
    }
    check(d,'部屋を作成してください。')
    // Viewing preferences survive view switches and do not enter the design history.
    if(cmd.type==='SetEyeHeight') {
      check(this.view==='walk','目線は室内体験で調整できます。')
      check(positive(cmd.payload),'目線の高さを確認してください。')
      this.preferredHeight=eyeLevel(d.room,cmd.payload)
      return
    }
    if(cmd.type==='SetBulb') {
      const {id,value}=cmd.payload
      check(this.view!=='plan' && isLamp(d,id) && validBulb(value),'照明の設定を確認してください。')
      this.lighting={...this.lighting,bulbs:{...this.lighting.bulbs,[id]:{...value}}}
      return
    }
    if(cmd.type==='SetLighting') {
      const settings=cmd.payload
      check(this.view!=='plan' && settings && typeof settings.daylight==='string' &&
        Object.hasOwn(daylightNames,settings.daylight) && typeof settings.indoor==='boolean','照明の設定を確認してください。')
      this.lighting={...this.lighting,daylight:settings.daylight,indoor:settings.indoor}
      return
    }
    check(this.view!=='walk','室内体験を終了してから編集してください。')
    const item=this.item, fixture=this.fixture
    if(item?.isLocked && ['Delete','Cut','UpdateObject','ChangeVariant','MobileTool'].includes(cmd.type))
      throw new Error('固定を解除してから編集してください。')
    const members=this.members, many=members.length>1
    const ids=new Set(this.selection)
    const chosen=many?members:item?[item]:[]
    const withTops=linked(d.objects,chosen)
    const locked=chosen.some(o=>o.isLocked)
    const replace=(changes:Item[])=>{
      const map=new Map(changes.map(o=>[o.id,o]))
      this.commit({...d,objects:d.objects.map(o=>map.get(o.id)??o)})
    }
    if((cmd.type==='Copy'||cmd.type==='Cut'||cmd.type==='Duplicate') && withTops.length>1 || cmd.type==='Paste' && this.bundle){
      const source=cmd.type==='Paste'?this.bundle!:{items:withTops,bulbs:withTops.map(o=>this.lighting.bulbs?.[o.id])}
      if(cmd.type==='Copy'||cmd.type==='Cut'){
        if(cmd.type==='Cut'){
          check(!withTops.some(o=>o.isLocked),'固定を解除してください。')
          this.commit({...d,objects:d.objects.filter(o=>!withTops.includes(o))},'')
        }
        this.bundle=structuredClone(source)
        this.clip=undefined
        return
      }
      const next=copies(d,source.items)
      this.commit({...d,objects:[...d.objects,...next]},next[0].id)
      next.forEach((o,i)=>{
        const bulb=source.bulbs[i]
        if(bulb)this.lighting={...this.lighting,bulbs:{...this.lighting.bulbs,[o.id]:bulb}}
      })
      this.choose(next.map(o=>o.id))
      return
    }
    switch (cmd.type) {
      case 'MultiMode':
        this.multi=!this.multi
        if(this.multi&&!many)this.choose(item&&selectable(item)?grouped(d.objects,[item.id]).map(o=>o.id):[])
        return
      case 'EscapeSelection':
        this.multi=false
        this.choose(this.individual&&item?grouped(d.objects,[item.id]).map(o=>o.id):[])
        return
      case 'SelectAll':
        this.choose(d.objects.filter(selectable).map(o=>o.id))
        return
      case 'ToggleSelection':
      case 'SelectRange':{
        const current=new Set(grouped(d.objects,chosen.map(o=>o.id)).map(o=>o.id))
        const add=grouped(d.objects,cmd.payload)
        const remove=cmd.type==='ToggleSelection'&&add.every(o=>current.has(o.id))
        for(const o of add)if(remove)current.delete(o.id);else current.add(o.id)
        this.choose([...current])
        return
      }
      case 'Group':
      case 'Ungroup':{
        check(many && members.every(selectable),'家具を2点以上選択してください。')
        const group=cmd.type==='Group'?uid():undefined
        replace(members.map(o=>{
          const next={...o}
          if(group)next.groupId=group
          else delete next.groupId
          return next
        }))
        this.multi=false
        return
      }
      case 'Transform':
        return replace(transformSet(d,chosen,cmd.payload))
      case 'Copy':
      case 'Cut': {
        const object=item??fixture
        check(object,'コピーする対象を選択してください。')
        const clip=structuredClone({object,bulb:this.lighting.bulbs?.[object.id]})
        if(cmd.type==='Cut')this.edit({type:'Delete'})
        this.bundle=undefined
        this.clip=clip
        return
      }
      case 'LockObject':
        check(item && typeof cmd.payload==='boolean','家具を選んでください。')
        this.resetTool()
        return this.commit({...d,objects:d.objects.map(o=>o===item||ids.has(o.id)?{...o,isLocked:cmd.payload}:o)})
      case 'Undo':
      case 'Redo': {
        const undo=cmd.type==='Undo'
        const target=(undo?this.past:this.future).pop()
        check(target,'履歴がありません。')
        const opposite=undo?this.future:this.past
        opposite.push(structuredClone(d))
        this.resetTool()
        this.design=target
        this.multi=false
        this.individual=false
        this.selection=grouped(target.objects,[...this.selection,this.selected]).map(o=>o.id)
        if(this.selection.length)this.selected=this.selection.at(-1)!
        if(!this.item && !this.fixture && this.selected!=='room') this.selected=''
        this.version++
        return
      }
      case 'MobileTool':
        check(item && this.mobileTool && ['move','size','lift','rotate'].includes(cmd.payload),'家具を選んでください。')
        check(cmd.payload!=='lift'||this.view==='orbit','上下移動は3Dで操作してください。')
        this.mobileTool=cmd.payload
        return
      case 'Select':
        check(!cmd.payload || cmd.payload==='room' || [...d.objects,...d.fixtures].some(o=>o.id===cmd.payload),'対象が見つかりません。')
        if(cmd.payload!==this.selected)this.resetTool()
        this.multi=false
        this.individual=!!cmd.individual
        this.selection=cmd.individual?[]:grouped(d.objects,[cmd.payload]).map(o=>o.id)
        this.selected=cmd.payload
        return
      case 'ResizeEdge': {
        const index=d.walls.findIndex(w=>w.id===cmd.payload.wallId)
        const vertices=resizeEdge(d.room.vertices,index,cmd.payload.length)
        const room={...d.room,shape:'custom' as const,vertices,floorArea:area(vertices)}
        return this.commit({...d,room,walls:wallsFor(room)},'room')
      }
      case 'UpdateRoom': {
        if(cmd.payload.floorArea===null || cmd.payload.ceilingHeight===null) throw new Error('数値を入力してください。')
        const room=makeRoom(cmd.payload,d.room)
        return this.commit({...d,room,walls:wallsFor(room)},'room')
      }
      case 'ApplyFurnitureStyle': {
        check(Object.hasOwn(styles,cmd.payload),'デザインを選んでください。')
        const objects=d.objects.map(o=>!o.isLocked && coordinated(o) ? styledItem(o,cmd.payload) : o)
        return this.commit({...d,objects})
      }
      case 'ChangeVariant': {
        check(item && family(item.modelId) && family(item.modelId)===family(cmd.payload),'同じ種類から選んでください。')
        if(item.modelId===cmd.payload) return
        const next=itemFor(cmd.payload,item.style)
        next.id=item.id
        if(item.groupId && selectable(next))next.groupId=item.groupId
        if(item.surfaceId && (tabletop(next.modelId)||next.category==='decor') && selectable(next)){
          next.surfaceId=item.surfaceId
          next.follow=item.follow
        }
        next.rotation=item.rotation
        next.position={...item.position}
        if(ceiling.includes(next.modelId)) next.position.y=d.room.ceilingHeight-next.height
        else if(ceiling.includes(item.modelId)) next.position.y=0
        if(artwork(next.modelId)){
          const art=fitArt(next,d)
          check(art,'絵を取り付けられる壁がありません。')
          Object.assign(next,art)
        }
        return replace(followers(d.objects,[next]))
      }
      case 'AddObject':
      case 'Paste':
      case 'Duplicate': {
        let obj:Item
        if(cmd.type!=='AddObject') {
          const source=cmd.type==='Paste'?this.clip?.object:item??fixture
          check(source,'コピーした対象がありません。')
          if('wallId' in source){
            const f=attach({...source,id:uid()},d.walls,occupied(d))
            check(f,'取り付けられる壁がありません。')
            return this.commit({...d,fixtures:[...d.fixtures,f]},f.id)
          }
          obj={...source,...(source.isLocked?{isLocked:false}:{}),id:uid(),position:{...source.position}}
          delete obj.groupId
          delete obj.surfaceId
          delete obj.follow
        } else {
          obj=itemFor(cmd.payload,cmd.style)
          if(obj.modelId==='box')obj.color=d.room.wallColor
          if(obj.modelId==='column') obj.height=d.room.ceilingHeight
          if(cmd.surfaceId!==undefined) {
            const base=d.objects.find(o=>o.id===cmd.surfaceId)
            check((obj.category==='decor' && !wallDecor.includes(obj.modelId) && !hanging.includes(obj.modelId) || tabletop(obj.modelId)) && base && tableTops.includes(base.modelId),
              '小物を置く家具を選び直してください。')
            const position=onTabletop(obj,base,d)
            check(position,'天板に収まりません。大きい家具か床を選んでください。')
            obj.surfaceId=base.id
            obj.position=position
            obj.rotation=base.rotation
            return this.commit({...d,objects:[...d.objects,obj]},obj.id)
          }
        }
        const mount=cmd.type==='AddObject' && obj.modelId==='aircon'
        if(mount) obj.position.y=Math.max(0,d.room.ceilingHeight-obj.height-.1)
        if(cmd.type==='AddObject' && ceiling.includes(obj.modelId)) obj.position.y=d.room.ceilingHeight-obj.height
        const wallItem=cmd.type==='AddObject' && (wallDecor.includes(obj.modelId)||hanging.includes(obj.modelId))
        if(wallItem) obj.position.y=obj.modelId==='H06'?.26:Math.max(0,Math.min(d.room.ceilingHeight-obj.height,
          (obj.modelId==='clock'?1.75:1.47)-obj.height/2))
        if(artwork(obj.modelId)){
          const preferred=wallItem?initialWallPosition(obj,d):undefined
          const art=fitArt(preferred?{...obj,...preferred}:obj,d)
          check(art,'絵を取り付けられる壁がありません。')
          return this.commit({...d,objects:[...d.objects,art]},art.id)
        }
        const mounted=mount||wallItem ? initialWallPosition(obj,d) : undefined
        if(wallItem && !mounted) obj.position.y=0
        if(mounted) obj.rotation=mounted.rotation
        const pos=mounted?.position??placement(obj,d.room.vertices,cmd.type!=='AddObject'?obj.position:undefined,d.objects)
        check(pos,'この部屋に家具を置ける場所が見つかりません。')
        obj.position={...pos,y:obj.position.y}
        this.commit({...d,objects:[...d.objects,obj]},obj.id)
        const value=cmd.type==='Paste'?this.clip?.bulb:cmd.type==='Duplicate' && item && this.lighting.bulbs?.[item.id]
        if(value && baseOf(obj.modelId)==='lamp')
          this.lighting={...this.lighting,bulbs:{...this.lighting.bulbs,[obj.id]:{...value}}}
        return
      }
      case 'AddFixture': {
        check(cmd.payload==='door' || cmd.payload==='window','設備を選択してください。')
        // On equally suitable walls, prefer the far side of the initial view for windows.
        const walls=cmd.payload==='window' ? [...d.walls].sort((a,b)=>
          (b.startVertex.z+b.endVertex.z)-(a.startVertex.z+a.endVertex.z)) : d.walls
        const f=attach(opening(cmd.payload),walls,occupied(d))
        check(f,'取り付けられる壁がありません。')
        if(cmd.treatment) f.treatment=cmd.treatment
        return this.commit({...d,fixtures:[...d.fixtures,f]},f.id)
      }
      case 'UpdateObject': {
        check(item,'家具を選択してください。')
        if(many){
          const color=cmd.payload.color
          check(!locked && color && hex(color),'複数選択中は一括操作を使ってください。')
          return replace(members.map(o=>({...o,color})))
        }
        const input={...item,...cmd.payload}
        if(item.surfaceId && cmd.payload.follow===true){
          const base=d.objects.find(o=>o.id===item.surfaceId)
          check(base,'置き場所が見つかりません。')
          const position=onTabletop(item,base,{...d,objects:d.objects.filter(o=>o!==item)})
          check(position,'天板に収まりません。')
          input.position=position
          input.rotation=base.rotation
        }
        if(cmd.payload.width!==undefined && ['E01','E02','bed','E04'].includes(item.modelId)){
          const base=['E01','E02','bed','E04'].find(id=>inventory[id][2]===input.width)
          input.modelId=base??'bed'
          input.name=base?inventory[base][0]:'ベッド'
        }
        const updated=cmd.payload.style===undefined ? input : styledItem(input,cmd.payload.style)
        if(artwork(item.modelId) && (!updated.mount || updated.mount.wallId!==item.mount?.wallId)){
          const art=fitArt(updated,d,updated.mount?.wallId)
          check(art,'この壁に絵を取り付けられません。')
          Object.assign(updated,art)
        }
        check(Number.isFinite(updated.rotation),'角度には数値を指定してください。')
        updated.rotation=((updated.rotation%360)+360)%360
        return replace(followers(d.objects,[updated]))
      }
      case 'UpdateFixture': {
        check(fixture,'ドアか窓を選択してください。')
        let updated:Fixture={...fixture,...cmd.payload}
        if(fixture.type==='window' && updated.wallId!==fixture.wallId && cmd.payload.offset===undefined) {
          const wall=d.walls.find(w=>w.id===updated.wallId)
          check(wall,'取り付け先の壁が見つかりません。')
          const target=transferWindow(updated,wall,occupied(d),fixture.offset)
          check(target,'この壁には窓が収まる空きがありません。')
          updated=target
        }
        return this.commit({...d,fixtures:d.fixtures.map(f=>f===fixture?updated:f)})
      }
      case 'Delete':
        check(item || fixture,'削除するものを選択してください。')
        check(!locked,'固定を解除してください。')
        const removed=new Set(chosen.map(o=>o.id))
        const objects=d.objects.filter(o=>!removed.has(o.id)).map(o=>{
          if(!o.surfaceId||!removed.has(o.surfaceId))return o
          const next={...o};delete next.surfaceId;delete next.follow
          return next
        })
        return this.commit({...d,objects,fixtures:d.fixtures.filter(o=>o!==fixture)},'')
      default: throw new Error('この操作は利用できません。')
    }
  }
}
