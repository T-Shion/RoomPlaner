// Only referenced by the local verification build. No test actions in the public app.
import { createLayout } from '../room/layout.ts'
import { FrameMeter } from '../room/measure.ts'
import { Planner } from './model.ts'
import { itemFor, library, opening, styleIds, styles } from './catalog.ts'
import { makeRoom, wallsFor } from './polygon.ts'
import { moveItem } from './collision.ts'
import { createStage } from './stage.ts'
import { check } from './types.ts'

const output=document.querySelector('pre')!
const canvas=document.querySelector('canvas')!
const log=(s:string)=>{ output.textContent+='\n'+s }
let hidden=document.hidden
document.addEventListener('visibilitychange',()=>{hidden ||= document.hidden})

async function verify() {
  const room=makeRoom({shape:'custom',floorArea:48,vertices:[[-4,-3],[4,-3],[4,3],[-4,3]].map(([x,z],i)=>({x,z,id:'v'+i}))})
  const walls=wallsFor(room)
  const model=new Planner()
  const objects=createLayout().map(p=>({
    ...itemFor(p.kind),width:p.width,depth:p.depth,height:p.height,position:{x:p.x,y:0,z:p.z}
  }))
  model.commit({room,walls,objects,fixtures:[{...opening('window'),wallId:walls[2].id,offset:4,width:3.6}]})
  const stage=createStage(canvas,model)
  output.textContent=navigator.userAgent+' / '+canvas.width+' × '+canvas.height+' px'
  stage.cameras.enter(room)
  for(const view of ['plan','orbit','walk'] as const) {
    model.view=view
    model.selected=''
    stage.draw(true)
    const reference=canvas.toDataURL()
    for(const id of [model.design!.fixtures[0].id,objects[0].id]) {
      model.selected=id
      const snapshot=JSON.stringify(model.snapshot())
      stage.draw()
      const selected=canvas.toDataURL()
      check(view==='walk' || reference!==selected,'選択枠を描画できません。')
      stage.draw(true)
      const clean=canvas.toDataURL()
      check(clean.startsWith('data:image/png;') && clean.length>2000 && clean===reference,'出力に選択状態が混入しました。')
      check(snapshot===JSON.stringify(model.snapshot()),'出力で状態が変わりました。')
    }
    log(view+' 窓・家具のPNG一致・状態維持')
  }
  function capture() {
    stage.draw(true)
    return canvas.toDataURL()
  }
  const originalHeight=model.eyeHeight
  const day=capture()
  model.edit({type:'SetEyeHeight',payload:1.1})
  check(day!==capture(),'目線の変更が反映されません。')
  model.edit({type:'SetEyeHeight',payload:originalHeight})
  model.edit({type:'SetLighting',payload:{daylight:'night',indoor:false}})
  const night=capture()
  check(day!==night,'外光の変更が反映されません。')
  model.edit({type:'SetLighting',payload:{daylight:'night',indoor:true}})
  check(night!==capture(),'室内灯の変更が反映されません。')
  model.edit({type:'SetLighting',payload:{daylight:'day',indoor:false}})
  check(day===capture(),'照明と目線を戻したときのPNGが一致しません。')
  log('目線・外光・室内灯の変更と復元を確認')
  model.view='orbit'
  model.selected=''
  const original=capture()
  const originalState=JSON.stringify(model.design)
  let mismatches=0
  async function pixels(url:string){
    const image=new Image()
    image.src=url
    await image.decode()
    const copy=document.createElement('canvas')
    copy.width=canvas.width
    copy.height=canvas.height
    const ctx=copy.getContext('2d')!
    ctx.drawImage(image,0,0)
    return ctx.getImageData(0,0,copy.width,copy.height).data
  }
  for(const style of styleIds) {
    if(style==='standard') continue
    model.edit({type:'ApplyFurnitureStyle',payload:style})
    check(capture()!==original && model.design!.objects.every(o=>o.style===style),styles[style]+'に揃えられません。')
    model.edit({type:'Undo'})
    check(JSON.stringify(model.design)===originalState,'取り消し後の設計データが一致しません。')
    const restored=capture()
    if(restored!==original){
      mismatches++
      const [a,b]=await Promise.all([pixels(original),pixels(restored)])
      let changed=0,peak=0,point=''
      for(let i=0;i<a.length;i+=4){
        const diff=Math.max(...[0,1,2,3].map(k=>Math.abs(a[i+k]-b[i+k])))
        if(diff) changed++
        if(diff>peak)point=' ('+(i/4%canvas.width)+', '+Math.floor(i/4/canvas.width)+')'
        peak=Math.max(peak,diff)
      }
      log(styles[style]+' 復元PNG差分 '+changed+'画素 / 最大階調差 '+peak+point)
    }
    // Keep the verification page responsive during the PNG comparisons.
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
  }
  log('家具30点の一括変更とUndoのPNG一致 '+(styleIds.length-1-mismatches)+' / '+(styleIds.length-1))
  // Compare the same layout and camera path. Sample the browser's own cadence
  // separately, so a throttled display is visible in the report.
  const frame=()=>new Promise<number>(resolve=>requestAnimationFrame(resolve))
  log('描画なしでブラウザの更新頻度を測定中')
  // Flush the animation timestamp of the long synchronous PNG checks.
  await frame()
  await frame()
  const startIdle=await frame()
  let endIdle=startIdle, ticks=0
  do {
    endIdle=await frame()
    ticks++
  } while(endIdle-startIdle<2000)
  log('描画なし '+(1000*ticks/(endIdle-startIdle)).toFixed(1)+' FPS')
  const extras:Record<string,number|undefined>={breakfast:15,fruit:13,carafe:5,magazine:25,pens:26,headset:18,
    throw:20,slippers:undefined,tissue:22,diffuser:23,vanityTray:27,remote:28}
  for(const batch of ['standard','japandi','extended'] as const) {
    const style=batch==='extended'?'japandi':batch
    if(batch==='extended'){
      for(const [id,base] of Object.entries(extras))
        model.edit({type:'AddObject',payload:id,style,surfaceId:base===undefined?undefined:objects[base].id})
    }
    if(batch==='japandi') {
      const tops:Record<string,number>={branches:1,pampas:7,knot:6,arch:13,books:7,candle:1,coffee:7}
      for(const [id,[,category]] of Object.entries(library)) {
        if(category==='decor' && !Object.hasOwn(extras,id)) model.edit({type:'AddObject',payload:id,surfaceId:objects[tops[id]]?.id})
      }
    }
    model.edit({type:'ApplyFurnitureStyle',payload:style})
    model.selected=objects[0].id
    stage.draw()
    log(styles[style]+' 計'+model.design!.objects.length+'点で測定')
    for(const mode of ['orbit','walk','walk-night'] as const) {
      model.view=mode==='orbit' ? 'orbit' : 'walk'
      if(model.view==='walk') stage.cameras.enter(room)
      if(mode==='walk-night') model.edit({type:'SetLighting',payload:{daylight:'night',indoor:true}})
      const meter=new FrameMeter()
      const start=await frame()
      let last=start, current=model.design!.objects[0]
      log(mode+' 測定中')
      while(true) {
        const now=await frame()
        check(!hidden,'非表示になりました。再読み込みしてください。')
        const t=(now-start)/1000
        if(mode==='orbit') {
          current=moveItem(current,{x:3.4*Math.sin(t*Math.PI/2.5),z:2.9*Math.cos(t*Math.PI/2.5)},room.vertices)
          stage.previewItem(current)
        } else {
          stage.cameras.yaw=55*Math.sin(t*1.1)
          stage.cameras.pitch=-12+8*Math.sin(t*2)
          stage.cameras.walk(new Set([t<5?'KeyW':'KeyS']),Math.min(.1,(now-last)/1000),room)
        }
        stage.sampleFrame(now)
        stage.draw()
        const result=meter.frame(now)
        if(result) {
          log(mode+' '+result.fps.toFixed(1)+' FPS / p95 '+result.p95Ms.toFixed(1)+' ms / '+result.seconds.toFixed(3)+' 秒')
          break
        }
        last=now
      }
      stage.previewItem()
    }
    model.view='orbit'
    model.edit({type:'SetLighting',payload:{daylight:'day',indoor:false}})
  }
  model.selected=''
  stage.draw()
  check(!mismatches,'復元PNGの不一致 '+mismatches+'件（FPSは測定済み）')
  log('測定完了')
}

verify().catch(err=>log('エラー '+String(err)))
