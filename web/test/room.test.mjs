import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { createLayout, constrain, room } from '../src/room/layout.ts'
import { RoomModel } from '../src/room/model.ts'
import { furniture } from '../src/room/geometry.ts'
import { exercise, FrameMeter } from '../src/room/measure.ts'

test('30 unique pieces fit the room and their procedural meshes stay inside the collision bounds', () => {
  const pieces = createLayout()
  assert.equal(room.width * room.depth, 48)
  assert.equal(pieces.length, 30)
  assert.equal(new Set(pieces.map(p => p.id)).size, 30)
  const eps = 1e-5
  for (const p of pieces) {
    assert.deepEqual(constrain(p, p.width, p.depth), { x: p.x, z: p.z })
    assert.ok(p.height <= room.height)
    const { min, max } = new Box3().setFromObject(furniture(p), true)
    assert.ok(min.x >= -p.width / 2 - eps && max.x <= p.width / 2 + eps, p.kind)
    assert.ok(min.z >= -p.depth / 2 - eps && max.z <= p.depth / 2 + eps, p.kind)
    assert.ok(min.y >= -eps && max.y <= p.height + eps && max.y > 0, p.kind)
    for (const q of pieces.slice(p.id)) {
      assert.ok(Math.abs(p.x - q.x) >= (p.width + q.width) / 2 ||
        Math.abs(p.z - q.z) >= (p.depth + q.depth) / 2, p.id + ' and ' + q.id)
    }
  }
})

test('fast drag stops at each corner, preview is reversible and invalid moves leave it intact', () => {
  const model = new RoomModel()
  const sofa = model.pieces[0]
  model.select(sofa.id, { x: sofa.x + .25, z: sofa.z })
  model.move({ x: 0, z: 0 })
  assert.deepEqual(model.drag.preview, { x: -.25, z: 0 })
  for (const signX of [-1, 1]) for (const signZ of [-1, 1]) {
    model.move({ x: signX * 1000, z: signZ * 1000 })
    assert.deepEqual(model.drag.preview, { x: signX * 2.925, z: signZ * 2.575 })
  }
  assert.throws(() => model.move({ x: NaN, z: 0 }), RangeError)
  assert.throws(() => model.setView('fps'), /Busy/)
  assert.deepEqual(model.drag.preview, { x: 2.925, z: 2.575 })
  assert.equal(model.finish(false), false)
  assert.equal(sofa.x, -1.9)
  assert.equal(model.version, 0)
})

test('dropping on another piece is allowed and commits once', () => {
  const model = new RoomModel()
  const [sofa, table] = model.pieces
  model.select(sofa.id, sofa)
  model.move(table)
  assert.equal(model.finish(true), true)
  assert.equal(model.finish(true), false)
  assert.equal(sofa.x, table.x)
  assert.equal(sofa.z, table.z)
  assert.equal(model.version, 1)
})

test('walk mode is read only and stops at the walls, including the window, even at high speed', () => {
  const model = new RoomModel()
  model.setView('fps')
  model.select(1, model.pieces[0])
  assert.equal(model.drag, undefined)
  model.walk(0, 1, 100)
  assert.equal(model.pose.z, room.depth / 2 - room.radius)
  model.look(90 / .16, 10000)
  model.walk(0, 1, 100)
  assert.equal(model.pose.x, room.width / 2 - room.radius)
  assert.equal(model.pose.pitch, -80)
  model.setView('overview')
  assert.equal(model.version, 0)
})

test('benchmark moves the sofa and the camera without saving edits', () => {
  const model = new RoomModel()
  const drag = exercise(model, 'drag')
  drag(1.25, .02)
  assert.equal(model.drag.preview.x, 2.925)
  model.finish(false)
  const walk = exercise(model, 'walk')
  walk(1, .02)
  assert.notEqual(model.pose.z, -1.5)
  assert.notEqual(model.pose.yaw, 0)
  assert.deepEqual(model.pieces, createLayout())
  assert.equal(model.version, 0)
})

test('frame rate requires a full ten seconds and uses the 95th percentile interval', () => {
  const meter = new FrameMeter()
  for (let i = 0; i <= 900; i++) assert.equal(meter.frame(i * 10), null)
  for (let i = 1; i < 50; i++) assert.equal(meter.frame(9000 + i * 20), null)
  assert.deepEqual(meter.frame(10000), { fps: 95, p95Ms: 20, seconds: 10 })
})
