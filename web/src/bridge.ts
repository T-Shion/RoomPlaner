import type { RoomModel } from './room/model.ts'

export type View = 'overview' | 'fps'
export type Scenario = 'drag' | 'walk'
export type Sample = { fps: number, p95Ms: number, seconds: number }
export type Snapshot = ReturnType<RoomModel['snapshot']>
export interface Message {
  requestId: string
  type: string
  stateVersion: number
  ok: boolean
  error: string
  payload: Snapshot & { sample?: Sample }
}
export interface Command {
  requestId: string
  type: 'GetState' | 'SetView' | 'Measure'
  payload: { view?: View, scenario?: Scenario }
}

export class Bridge {
  private sequence = 0
  private version = -1
  private pending?: {
    id: string
    start: number
    timeout: ReturnType<typeof setTimeout>
    resolve: (ms: number) => void
    reject: (e: Error) => void
  }
  dispatch?: (json: string) => void
  update: (message: Message) => void

  constructor(update: (message: Message) => void) {
    this.update = update
  }

  send(type: Command['type'], payload: Command['payload'] = {}): Promise<number> {
    const dispatch = this.dispatch
    if (!dispatch || this.version < 0 || this.pending) return Promise.reject(new Error('Busy'))
    const id = String(++this.sequence)
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending = undefined
        reject(new Error('Timeout'))
      }, 5000)
      this.pending = { id, timeout, resolve, reject, start: performance.now() }
      try {
        dispatch(JSON.stringify({ requestId: id, type, payload }))
      } catch (e) {
        clearTimeout(timeout)
        this.pending = undefined
        reject(e)
      }
    })
  }

  receive(json: string) {
    let msg: Message
    try { msg = JSON.parse(json) } catch { return }
    if (!msg?.payload || !Number.isInteger(msg.stateVersion)) return
    if (msg.requestId) {
      const call = this.pending
      if (!call || msg.requestId !== call.id) return
      clearTimeout(call.timeout)
      this.pending = undefined
      if (!msg.ok || msg.stateVersion < this.version) {
        call.reject(new Error(msg.error || 'StaleState'))
        return
      }
      call.resolve(performance.now() - call.start)
    } else if (msg.stateVersion < this.version || !msg.ok) return
    this.version = msg.stateVersion
    this.update(msg)
  }
}

// Both ends run in the same tab. Only operation results cross the JSON boundary.
export function connect(bridge: Bridge, room: RoomModel, apply: (cmd: Command) => void) {
  function post(type: string, requestId = '', error = '', sample?: Sample) {
    const message: Message = {
      requestId, type, error, ok: !error, stateVersion: room.version,
      payload: { ...room.snapshot(), sample }
    }
    bridge.receive(JSON.stringify(message))
  }

  bridge.dispatch = json => {
    const command: Command = JSON.parse(json)
    try {
      if (command.type !== 'GetState') apply(command)
    } catch (error) {
      post('OperationRejected', command.requestId, error instanceof Error ? error.message : 'Unknown')
      return
    }
    post('Response', command.requestId)
  }
  post('Ready')
  return (type: string, sample?: Sample) => post(type, '', '', sample)
}
