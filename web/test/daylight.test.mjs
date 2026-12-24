import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshStandardMaterial} from 'three'
import {makeRoom,wallsFor,frame} from '../src/planner/polygon.ts'
import {opening} from '../src/planner/catalog.ts'
import {bakeLighting,solarPath,skyThrough} from '../src/planner/bounce.ts'
import {makeFloor,makeWall} from '../src/planner/architecture.ts'
import {createSurfaces} from '../src/planner/surfaces.ts'
import {release} from '../src/planner/scene.ts'

function design(treatment){
  const room=makeRoom({shape:'rectangle'}),walls=wallsFor(room)
  const window={...opening('window'),wallId:walls[0].id,offset:3,treatment}
  return {room,walls,fixtures:[window],objects:[]}
}

test('reflected light reaches the window wall, follows the sun, and recovers after night',()=>{
  const d=design(),wall=d.walls[0],material=new MeshStandardMaterial()
  const bake=bakeLighting(d,[{wall,material}],{x:0,z:0})
  function sample(daylight){
    bake.update({daylight,indoor:false})
    const {width,data}=material.lightMap.image
    const row=Array.from({length:width},(_,i)=>data[(width*4+i)*4])
    const total=row.reduce((a,b)=>a+b)
    return {row,total,center:row.reduce((sum,v,i)=>sum+i*v,0)/total}
  }
  const day=sample('day'),dusk=sample('dusk'),night=sample('night')
  assert.ok(day.total>night.total && dusk.total>night.total)
  assert.ok(dusk.center<day.center)
  assert.ok(solarPath.day.rise>solarPath.dusk.rise)
  assert.deepEqual(sample('day'),day)
  bake.dispose()
  material.dispose()
})

test('window dressings attenuate skylight without changing the opening',()=>{
  const light=t=>{
    const d=design(t),material=new MeshStandardMaterial()
    const bake=bakeLighting(d,[{material}],{x:0,z:0})
    bake.update({daylight:'day',indoor:false})
    const energy=material.lightMap.image.data.reduce((sum,b,i)=>i%4===3?sum:sum+b,0)
    bake.dispose()
    material.dispose()
    return energy
  }
  assert.ok(light()>light('J02') && light('J02')>light('J07'))
  assert.equal(skyThrough(),1)
})

test('board joints use separate depth and finish channels and exterior mitres leave inner corners in place',()=>{
  const maps=createSurfaces(),d=design(),floor=makeFloor(d,maps)
  assert.equal(floor.material.bumpMap,maps.satin)
  assert.equal(floor.material.roughnessMap,maps.satin)
  assert.ok(floor.material.bumpScale<0)
  const {data,width,height}=maps.satin.image
  for(let y=0;y<height;y+=64){
    const seam=(y*width+30)*4,board=seam+4*width*8
    assert.ok(data[seam]>data[board])
    assert.notEqual(data[board],data[board+1])
  }
  for(const wall of d.walls){
    const group=makeWall(wall,d,maps)
    const p=group.children.find(n=>n.userData.wallId===wall.id).geometry.attributes.position
    const {length}=frame(wall)
    let outside=false
    for(let i=0;i<p.count;i++){
      if(p.getZ(i)>.09 && p.getX(i)<-.09)outside=true
      if(Math.abs(p.getZ(i))<.00001)assert.ok(p.getX(i)>=-.00001&&p.getX(i)<=length+.00001)
    }
    assert.ok(outside)
    release(group)
  }
  release(floor)
  maps.dispose()
})
