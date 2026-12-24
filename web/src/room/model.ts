import { createLayout, constrain, initialPose, names, step, type Piece, type Point } from './layout.ts'
import type { View } from '../bridge.ts'

export class RoomModel {
  readonly pieces = createLayout()
  version = 0
  selected?: Piece
  view: View = 'overview'
  pose = initialPose()
  drag?: { item: Piece, offset: Point, preview: Point }

  setView(view: View) {
    if (view !== 'overview' && view !== 'fps') throw new Error('InvalidView')
    if (this.drag) throw new Error('Busy')
    if (view !== this.view) this.pose = initialPose()
    this.view = view
  }

  select(id: number, floor: Point) {
    if (this.view !== 'overview' || this.drag) return
    const item = this.pieces.find(piece => piece.id === id)
    this.selected = item
    if (item) this.drag = {
      item, preview: { x: item.x, z: item.z },
      offset: { x: item.x - floor.x, z: item.z - floor.z }
    }
  }

  move(floor: Point) {
    if (!this.drag) return
    const { item, offset } = this.drag
    this.drag.preview = constrain({ x: floor.x + offset.x, z: floor.z + offset.z }, item.width, item.depth)
  }

  finish(commit: boolean) {
    if (!this.drag) return false
    const { item, preview } = this.drag
    this.drag = undefined
    if (!commit || Math.hypot(preview.x - item.x, preview.z - item.z) < 1e-6) return false
    Object.assign(item, preview)
    this.version++
    return true
  }

  walk(right: number, forward: number, seconds: number) {
    if (this.view === 'fps') this.pose = step(this.pose, right, forward, seconds)
  }

  look(dx: number, dy: number) {
    if (this.view !== 'fps') return
    this.pose.yaw = (this.pose.yaw + dx * .16) % 360
    this.pose.pitch = Math.max(-80, Math.min(80, this.pose.pitch - dy * .16))
  }

  snapshot() {
    const p = this.view === 'overview' ? this.selected : undefined
    return {
      view: this.view, count: this.pieces.length, id: p?.id ?? 0,
      name: p ? names[p.kind] : '', x: p?.x ?? 0, z: p?.z ?? 0
    }
  }
}
