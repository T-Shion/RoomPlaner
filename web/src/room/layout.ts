export const room = { width: 8, depth: 6, height: 2.4, eye: 1.6, radius: .18, speed: 1.4 }
export const names = {
  sofa: 'ソファ', table: 'テーブル', chair: '椅子', cabinet: '収納', shelf: '本棚',
  bed: 'ベッド', plant: '観葉植物'
}
export interface Point { x: number, z: number }
export interface Piece extends Point {
  id: number
  kind: keyof typeof names
  width: number
  depth: number
  height: number
}

// Keep the original test fixture in metres. Positive z means towards the window.
export function createLayout() {
  const pieces: Piece[] = []
  function put(kind: Piece['kind'], x: number, z: number, width: number, depth: number, height: number) {
    pieces.push({ id: pieces.length + 1, kind, x, z, width, depth, height })
  }
  put('sofa', -1.9, 1.87, 2.15, .85, .85)
  put('table', -1.9, .63, 1.2, .58, .39)
  put('sofa', -3.33, .68, .82, .80, .84)
  put('shelf', -3.42, 2.56, .92, .44, 1.82)
  put('plant', -.37, 2.51, .54, .54, 1.29)
  put('table', -.37, 1.74, .45, .45, .5)
  put('cabinet', -3.64, -.43, .55, .84, .78)
  put('table', 1.84, 1.57, 1.75, .86, .75)
  for (const x of [1.36, 2.32]) {
    put('chair', x, 2.4, .48, .48, .85)
    put('chair', x, .74, .48, .48, .85)
  }
  put('shelf', 3.56, 2.46, .7, .52, 1.95)
  put('cabinet', 3.59, 1.23, .55, 1.32, .98)
  put('plant', 3.56, .16, .5, .5, .9)
  put('table', -2.43, -2.39, 1.68, .75, .73)
  put('chair', -2.43, -1.57, .54, .53, .92)
  put('plant', -3.63, -2.59, .51, .51, 1.48)
  put('cabinet', -3.65, -1.45, .51, .65, .63)
  put('shelf', -1.08, -2.61, .76, .53, 1.46)
  put('cabinet', -.29, -2.62, .66, .5, .73)
  put('bed', 2.52, -1.76, 1.57, 2.1, .66)
  put('cabinet', 1.32, -2.48, .55, .55, .53)
  put('cabinet', 3.66, -2.48, .52, .55, .53)
  put('plant', 3.63, -1.07, .5, .5, 1.19)
  put('table', -.59, -.98, .44, .44, .44)
  put('table', -1.25, -.98, .44, .44, .44)
  put('cabinet', .65, -1.45, .55, .56, .75)
  put('cabinet', .65, -.82, .55, .56, .75)
  put('table', 2.53, -.32, 1.35, .43, .42)
  return pieces
}

function limit(position: number, extent: number, size: number) {
  if (!Number.isFinite(position) || !(size > 0 && size <= extent)) throw new RangeError('Invalid position or size')
  const half = (extent - size) / 2
  return Math.min(half, Math.max(-half, position))
}

// Exact for this axis-aligned rectangular room, even with a very large input delta.
export function constrain(point: Point, width: number, depth: number): Point {
  return { x: limit(point.x, room.width, width), z: limit(point.z, room.depth, depth) }
}

export function initialPose() { return { x: 0, z: -1.5, yaw: 0, pitch: -8 } }
export type Pose = ReturnType<typeof initialPose>

export function step(pose: Pose, right: number, forward: number, seconds: number): Pose {
  const angle = pose.yaw * Math.PI / 180
  const factor = seconds * room.speed / Math.max(1, Math.hypot(right, forward))
  const next = {
    x: pose.x + factor * (Math.cos(angle) * right + Math.sin(angle) * forward),
    z: pose.z + factor * (Math.cos(angle) * forward - Math.sin(angle) * right)
  }
  return { ...pose, ...constrain(next, room.radius * 2, room.radius * 2) }
}
