import type { Sample, Scenario } from '../bridge.ts'
import type { RoomModel } from './model.ts'

// Count intervals between rendered frames. Never report a partial ten-second window.
export class FrameMeter {
  private start?: number
  private previous = 0
  private intervals: number[] = []

  frame(now: number): Sample | null {
    if (this.start === undefined) {
      this.start = this.previous = now
      return null
    }
    this.intervals.push(now - this.previous)
    this.previous = now
    const seconds = (now - this.start) / 1000
    if (seconds < 10) return null
    this.intervals.sort((a,b) => a - b)
    return { fps: this.intervals.length / seconds, p95Ms: this.intervals[Math.ceil(.95 * this.intervals.length) - 1], seconds }
  }
}

// Each automated run starts immediately after a fresh navigation.
// Simulate the same movement as manual input, without committing the preview.
export function exercise(model: RoomModel, scenario: Scenario) {
  if (scenario === 'drag') {
    const sofa = model.pieces[0]
    model.select(sofa.id, sofa)
    return (elapsed: number) => {
      const angle = elapsed * Math.PI / 2.5
      model.move({ x: 3.4 * Math.sin(angle), z: 2.9 * Math.cos(angle) })
    }
  }
  model.setView('fps')
  return (elapsed: number, dt: number) => {
    model.pose.yaw = 55 * Math.sin(elapsed * 1.1)
    model.pose.pitch = -12 + 8 * Math.sin(elapsed * 2)
    model.walk(0, elapsed < 5 ? 1 : -1, dt)
  }
}
