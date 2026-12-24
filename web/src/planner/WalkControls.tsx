import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlannerBridge } from './bridge.ts'
import { Icon, Numeric } from './ui.tsx'
import { eyeLimits, standingHeight } from './viewSettings.ts'
import type { Room } from './types.ts'

const directions = [
  ['KeyW','前','up'], ['KeyA','左','prev'], ['KeyS','後ろ','down'], ['KeyD','右','next']
] as const

function useWalkScreen() {
  const actions=useRef<HTMLDivElement>(null)
  const [mode,setMode]=useState<'normal'|'native'|'window'>('normal')
  useEffect(()=>{
    const viewer=actions.current!.closest<HTMLElement>('.viewer')!
    function sync() {
      if(document.fullscreenElement===viewer) setMode('native')
      else setMode(old=>old==='native'?'normal':old)
    }
    document.addEventListener('fullscreenchange',sync)
    return ()=>{
      document.removeEventListener('fullscreenchange',sync)
      if(document.fullscreenElement===viewer) void document.exitFullscreen().catch(()=>{})
    }
  },[])
  useEffect(()=>{
    if(mode!=='window') return
    function escape(e:KeyboardEvent) {
      if(e.key!=='Escape' || document.pointerLockElement || e.repeat) return
      e.stopPropagation()
      setMode('normal')
    }
    window.addEventListener('keydown',escape,true)
    return ()=>window.removeEventListener('keydown',escape,true)
  },[mode])
  async function toggle() {
    const viewer=actions.current?.closest<HTMLElement>('.viewer')
    if(!viewer) return
    if(mode==='window') return setMode('normal')
    if(document.fullscreenElement===viewer) {
      await document.exitFullscreen().catch(()=>{})
      return
    }
    if(document.fullscreenEnabled && viewer.requestFullscreen) {
      try {
        await viewer.requestFullscreen()
        if(!actions.current && document.fullscreenElement===viewer) await document.exitFullscreen()
        return
      } catch { /* Embedded browsers may only allow filling the page. */ }
    }
    setMode('window')
  }
  return {actions,mode,toggle}
}

export function WalkControls({bridge,room,eyeHeight}:{bridge:PlannerBridge,room:Room,eyeHeight:number}) {
  const {actions,mode,toggle}=useWalkScreen()
  const full=mode!=='normal'
  const {min,max}=eyeLimits(room)
  const setHeight=(cm:number)=>bridge.send({type:'SetEyeHeight',payload:cm/100})
  const [locked,setLocked]=useState(false)
  const [pressed,setPressed]=useState<string[]>([])
  // A physical key and a pointer can be held independently, even in the same direction.
  const inputs=useRef(new Map<string,string>())
  const change=useCallback((source:string,code?:string)=>{
    const keys=inputs.current
    if(!source) keys.clear()
    else if(code) keys.set(source,code)
    else if(!keys.delete(source)) return
    const active=[...new Set(keys.values())]
    setPressed(active)
    bridge.send({type:'WalkKeys',payload:active})
  },[bridge])

  useEffect(()=>{
    const events=new AbortController(), opts={signal:events.signal}
    window.addEventListener('keydown',e=>{
      if(e.altKey || e.metaKey || e.ctrlKey || e.isComposing || e.repeat || e.target instanceof HTMLInputElement) return
      if(!directions.some(([code])=>code===e.code)) return
      e.preventDefault()
      change(e.code,e.code)
    },opts)
    window.addEventListener('keyup',e=>change(e.code),opts)
    window.addEventListener('blur',()=>change(''),opts)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)change('')},opts)
    document.addEventListener('pointerlockchange',()=>{
      setLocked(!!document.pointerLockElement)
    },opts)
    return ()=>events.abort()
  },[change])

  return <>
    <div className="walkActions" ref={actions} data-screen={mode}>
    {locked
      ? <div role="status" className="leave"><kbd>Esc</kbd> または右クリックでマウス固定を解除</div>
      : <button className="leave" onClick={()=>bridge.send({type:'ExitWalk'})}>
          <Icon name="prev"/>編集に戻る {!full && <kbd>Esc</kbd>}</button>}
    {!locked && <>
      <button className="screenToggle" onClick={toggle} aria-pressed={full}
        title={full?'室内体験を続けたまま全画面を解除（Esc）':'室内体験を全画面で表示'}>
        <Icon name={full?'shrink':'expand'}/>{full?'全画面解除':'全画面'}</button>
      {full && <button className="walkExport" aria-label="画像出力" title="画像出力"
        onClick={()=>bridge.send({type:'ExportImage'})}><Icon name="png"/></button>}
    </>}
    </div>
    <div className="eyePanel" role="group" aria-label="目線の高さ">
      {locked ? <span>目線 {Math.round(eyeHeight*100)} cm <kbd>↑</kbd> <kbd>↓</kbd>　室内灯 <kbd>L</kbd></span>
        : <>
          <Numeric label="目線" value={eyeHeight*100} min={min*100} max={max*100} update={setHeight}/>
          <div className="postures">
            {([['座る',110],['立つ',standingHeight*100]] as const).map(([label,cm])=>
              <button key={label} disabled={cm>max*100} title={label+'（'+cm+' cm）'}
                aria-pressed={eyeHeight===cm/100} onClick={()=>setHeight(cm)}>{label}</button>)}
          </div>
        </>}
    </div>
    <div className="touchLook">矢印を長押しで移動<br/>スワイプで見回す</div>
    <div className="walkPanel" role="group" aria-label="室内体験の操作">
      <div className="walkPad">
        {directions.map(([code,label,arrow])=>
          <button key={code} aria-label={label+'に移動（'+code[3]+'）'} data-active={pressed.includes(code)}
            onPointerDown={e=>{
              if(e.button!==0 || (!e.isPrimary && e.pointerType!=='touch')) return
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              change('pointer'+e.pointerId,code)
            }}
            onPointerUp={e=>change('pointer'+e.pointerId)} onLostPointerCapture={e=>change('pointer'+e.pointerId)}
            onPointerCancel={e=>change('pointer'+e.pointerId)}
            onKeyDown={e=>{
              if(e.key===' ' || e.key==='Enter') {
                e.preventDefault()
                if(!e.repeat) change('button',code)
              }
            }}
            onKeyUp={e=>{if(e.key===' ' || e.key==='Enter') change('button')}}
            onBlur={()=>change('button')}>
            <Icon name={arrow}/>{code[3]}</button>)}
      </div>
      <div className="walkLabel"><strong>歩く</strong>
        <span>{locked?'キーを長押し':'キーかボタンを長押し'}</span></div>
      <div className="walkLook"><Icon name="mouse"/>
        <div className="walkLabel"><strong>見回す</strong>
          <span>{locked?'マウスを動かす':'景色をつかんで動かす'}</span></div>
      </div>
      {locked ? <span className="walkPhoto"><kbd>P</kbd> 画像出力</span>
        : <button className="lockPointer" title="マウスを動かして見回します。Esc または右クリックで固定を解除できます"
            onClick={()=>bridge.send({type:'LockPointer'})}>マウスを固定</button>}
    </div>
  </>
}
