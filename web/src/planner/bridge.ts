import { check, message, type Command, type Snapshot } from './types.ts'

type Reply = { requestId?: number, type: string, stateVersion: number,
  ok: boolean, error?: string, payload: Snapshot }

// The transport is synchronous and confined to this tab. JSON isolates UI copies
// from committed model objects. Pointer previews never enter the bridge.
export class PlannerBridge {
  private sequence = 0
  private version = -1
  private pending = false
  private dispatch?: (json: string) => string
  private display: (event: Reply) => void

  constructor(display: (event: Reply) => void) { this.display = display }

  connect(read: () => Snapshot, execute: (cmd: Command) => void) {
    this.version = -1
    const reply = (type: string, requestId?: number, error?: string) => {
      const payload = read()
      return JSON.stringify({ type, requestId, stateVersion: payload.version, ok: !error, error, payload })
    }
    this.dispatch = json => {
      const { requestId, ...cmd } = JSON.parse(json)
      try {
        if (cmd.type !== 'GetState') execute(cmd)
        return reply('Response', requestId)
      } catch (e) { return reply('OperationRejected', requestId, message(e)) }
    }
    this.accept(reply('Ready'))
    return (type: 'SelectionChanged' | 'StateChanged' | 'ViewChanged' | 'OperationRejected' | 'ExportCompleted', error?: string) =>
      this.accept(reply(type, undefined, error))
  }

  private accept(json: string, id?: number) {
    const event: Reply = JSON.parse(json)
    check(event.requestId === id && event.stateVersion >= this.version, '古い応答を受信しました。')
    this.version = event.stateVersion
    this.display(event)
    return event.ok
  }

  send(command: Command) {
    check(this.dispatch && !this.pending, '準備が終わるまでお待ちください。')
    const requestId = ++this.sequence
    this.pending = true
    try { return this.accept(this.dispatch(JSON.stringify({ requestId, ...command })), requestId) }
    finally { this.pending = false }
  }

  disconnect() { this.dispatch = undefined }
}
