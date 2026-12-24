import test from 'node:test'
import assert from 'node:assert/strict'
import { Tape,lengthCm } from '../src/planner/measure.ts'

const a={x:0,y:0,z:0},b={x:.3,y:0,z:.4}
const screen=p=>({x:p.x*100,y:p.z*100})
test('floor and 3D distances in cm',()=>{
  assert.equal(lengthCm(a,b),50)
  assert.equal(lengthCm(a,{...b,y:1.2}),130)
  assert.equal(lengthCm(a,{...a,x:.23456}),23.5)
})
test('tap, adjust, cancel, restart and clear',()=>{
  const t=new Tape()
  const tap=p=>{t.begin(p,screen,screen(p),13);t.finish(true)}
  tap(a)
  tap(b)
  assert.deepEqual(t.points,[a,b])
  const near={...a,x:.06}
  tap(near)
  assert.deepEqual(t.points,[near,b])
  t.begin(a,screen,{x:90,y:90},13)
  assert.equal(t.points.length,1)
  t.finish(false)
  assert.deepEqual(t.points,[near,b])
  t.clear()
  assert.deepEqual(t.points,[])
})
test('one continuous drag measures, tap jitter does not start a second point',()=>{
  const t=new Tape()
  t.begin(a,screen,screen(a),10)
  t.move(b,{x:2,y:3})
  assert.deepEqual(t.points,[a])
  t.move(b,screen(b))
  t.finish(true)
  assert.deepEqual(t.points,[a,b])
})
