import { REVISION } from 'three'
import { connect, type Bridge, type Scenario } from '../bridge.ts'
import { RoomModel } from './model.ts'
import { createStage } from './stage.ts'
import { exercise, FrameMeter } from './measure.ts'

export { REVISION }

export function mount(canvas: HTMLCanvasElement, bridge: Bridge) {
  const model = new RoomModel()
  const stage = createStage(canvas, model)
  const events = new AbortController()
  const options = { signal: events.signal }
  const keys = new Set<string>()
  let pointer: number | null = null
  let locked = false
  let animation = 0
  let last = 0
  let started = 0
  let meter: FrameMeter | undefined
  let simulate: ReturnType<typeof exercise> | undefined

  function schedule() {
    if (!animation) animation = requestAnimationFrame(render)
  }

  function render(now: number) {
    animation = 0
    const dt = last ? Math.min((now - last) / 1000, .1) : 0
    last = now
    if (simulate) {
      if (!started) started = now
      simulate((now - started) / 1000, dt)
    } else if (model.view === 'fps') {
      model.walk(+keys.has('KeyD') - +keys.has('KeyA'), +keys.has('KeyW') - +keys.has('KeyS'), dt)
    }
    stage.draw()
    const result = meter?.frame(now)
    if (result) {
      meter = undefined
      post('Measured', result)
      if (simulate) {
        simulate = undefined
        model.finish(false)
        model.selected = undefined
        model.setView('overview')
        post('ViewChanged')
        stage.draw()
      }
    }
    if (meter || keys.size) schedule()
    else last = 0
  }

  function stopInput() {
    keys.clear()
    model.finish(false)
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
    pointer = null
    canvas.style.cursor = ''
  }

  function overview() {
    stopInput()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    if (meter) {
      meter = undefined
      simulate = undefined
      post('Cancelled')
    }
    model.setView('overview')
    post('ViewChanged')
    schedule()
  }

  function startMeter(scenario?: Scenario) {
    if (scenario) simulate = exercise(model, scenario)
    started = last = 0
    meter = new FrameMeter()
    schedule()
  }

  const post = connect(bridge, model, command => {
    if (meter || model.drag) throw new Error('Busy')
    if (command.type === 'SetView') {
      const view = command.payload?.view
      if (view !== 'fps' && view !== 'overview') throw new Error('InvalidView')
      stopInput()
      if (document.pointerLockElement === canvas) document.exitPointerLock()
      model.setView(view)
      schedule()
    } else if (command.type === 'Measure') startMeter(command.payload?.scenario)
    else throw new Error('UnknownOperation')
  })

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || pointer !== null || simulate) return
    canvas.focus({ preventScroll: true })
    if (model.view === 'fps') {
      if (!locked) {
        // Keep drag-to-look usable when the browser declines pointer lock.
        pointer = event.pointerId
        canvas.setPointerCapture(pointer)
        try { canvas.requestPointerLock?.()?.catch(() => {}) } catch { /* drag fallback */ }
      }
      return
    }
    const floor = stage.project(event.clientX, event.clientY)
    if (!floor) return
    model.select(stage.pick(), floor)
    if (model.drag) {
      pointer = event.pointerId
      canvas.setPointerCapture(pointer)
      canvas.style.cursor = 'grabbing'
    }
    post('SelectionChanged')
    schedule()
  }, options)

  canvas.addEventListener('pointermove', event => {
    if (simulate) return
    if (model.view === 'fps') {
      if (!locked && pointer === event.pointerId) {
        model.look(event.movementX, event.movementY)
        schedule()
      }
      return
    }
    const floor = stage.project(event.clientX, event.clientY)
    if (!floor) return
    if (pointer === event.pointerId) {
      model.move(floor)
      schedule()
    } else if (!model.drag) canvas.style.cursor = stage.pick() ? 'grab' : 'default'
  }, options)

  function end(event: PointerEvent) {
    if (event.pointerId !== pointer) return
    pointer = null
    if (!model.drag) return
    const commit = event.type === 'pointerup'
    if (commit) {
      const point = stage.project(event.clientX, event.clientY)
      if (point) model.move(point)
    }
    if (model.finish(commit)) post('StateChanged')
    canvas.style.cursor = ''
    schedule()
  }
  canvas.addEventListener('pointerup', end, options)
  canvas.addEventListener('pointercancel', end, options)
  canvas.addEventListener('lostpointercapture', end, options)

  document.addEventListener('pointerlockchange', () => {
    const previous = locked
    locked = document.pointerLockElement === canvas
    if (locked && model.view !== 'fps') document.exitPointerLock()
    if (previous && !locked && model.view === 'fps') overview()
  }, options)
  document.addEventListener('mousemove', event => {
    if (locked && !simulate) {
      model.look(event.movementX, event.movementY)
      schedule()
    }
  }, options)
  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && (model.view === 'fps' || model.drag || meter)) {
      overview()
      return
    }
    if (document.activeElement !== canvas || model.view !== 'fps' || simulate ||
        event.altKey || event.metaKey || event.ctrlKey || !/^Key[WASD]$/.test(event.code)) return
    event.preventDefault()
    keys.add(event.code)
    schedule()
  }, options)
  window.addEventListener('keyup', event => keys.delete(event.code), options)
  canvas.addEventListener('blur', () => keys.clear(), options)
  window.addEventListener('blur', () => {
    if (!simulate) {
      stopInput()
      schedule()
    }
  }, options)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (meter || model.drag || model.view === 'fps')) overview()
  }, options)
  const observer = new ResizeObserver(() => {
    stage.resize()
    schedule()
  })
  observer.observe(canvas)
  return () => {
    events.abort()
    observer.disconnect()
    cancelAnimationFrame(animation)
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    bridge.dispatch = undefined
    stage.dispose()
  }
}
