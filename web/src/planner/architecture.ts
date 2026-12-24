import { DoubleSide, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Shape } from 'three'
import { bounds, cross, dot, frame } from './polygon.ts'
import { planarUV, projectUV, type Surfaces } from './surfaces.ts'
import { fixtureMesh } from './meshes.ts'
import { Model } from '../room/geometry.ts'
import { Parts } from './parts.ts'
import type { Design, Wall } from './types.ts'

export function footprint({vertices}:Design['room']) {
  const outline=new Shape()
  vertices.forEach((p,i)=> i ? outline.lineTo(p.x,p.z) : outline.moveTo(p.x,p.z))
  outline.closePath()
  return outline
}
export function makeFloor(design:Design,maps?:Surfaces) {
  const {vertices,floorColor,flooring='boards',floorTurn}=design.room
  const geometry=new ExtrudeGeometry(footprint(design.room),{depth:.12,bevelEnabled:false})
  geometry.translate(0,0,-.12)
  const {l,b,w,d}=bounds(vertices)
  planarUV(geometry,l,b,w,d)
  if(floorTurn) {
    const uv=geometry.attributes.uv
    for(let i=0;i<uv.count;i++) uv.setXY(i,-uv.getY(i),uv.getX(i))
  }
  const map=maps?.pattern(flooring)??null
  const relief=flooring==='boards'?maps?.satin??null:map
  const mesh=new Mesh(geometry,new MeshStandardMaterial({
    color:floorColor,map,roughness:flooring==='carpet'||flooring==='concrete'?.96:.55,
    roughnessMap:relief,bumpMap:relief,bumpScale:flooring==='boards'?-.0021:.0018
  }))
  mesh.rotation.x=-Math.PI/2
  mesh.receiveShadow=true
  mesh.userData.key='room'
  return mesh
}

// Partition the wall into vertical strips. This also supports openings that
// touch the floor, a wall end, or a second opening without degenerate holes.
export function makeWall(wall:Wall, design:Design,maps?:Surfaces) {
  const group=new Group(), parts=new Model()
  const {wallpaper,wallColor,trimColor,accents}=design.room
  const accent=accents?.[wall.id]
  const paper=accent?.paper??wallpaper??'plaster'
  const trimRanges:number[][]=[]
  const {length,dir,inward}=frame(wall)
  const h=design.room.ceilingHeight, thickness=wall.thickness
  const fixtures=design.fixtures.filter(f=>f.wallId===wall.id).sort((a,b)=>a.bottomHeight-b.bottomHeight)
  const cuts=[0,length]
  for(const f of fixtures) {
    cuts.push(f.offset-f.width/2,f.offset+f.width/2)
    const mesh=fixtureMesh(f)
    maps?.finish(mesh)
    mesh.position.set(f.offset,f.bottomHeight,thickness/2)
    group.add(mesh)
    if(f.type==='window') {
      if(f.treatment){
        const p=new Parts(),{width:w,height:h,treatment:t}=f
        const color=t==='J07'?'#9b7151':t==='J02'?'#f7f6f0':'#c3b6a1'
        p.use('metal')
        p.box('#938a80',0,h-.016,0,w,.032,.04)
        if(['J01','J02','J03'].includes(t)){
          p.use('linen')
          for(const side of [-1,1])for(let i=0;i<8;i++){
            const x=side*w*(.48-i*.028)
            p.box(color,x,h/2,-.025-(i%2)*.016,w*.04,h,.036,.009)
            if(t==='J03')p.box('#f3f1e9',x-side*w*.14,h/2,.02,w*.034,h,.026,.008)
          }
        }else if(t==='J04'){
          p.use('linen')
          p.box(color,0,h*.71,0,w,h*.56,.022)
        }else{
          p.use(t==='J07'?'wood':'paint')
          for(let i=0;i<18;i++){
            if(t==='J06')p.box(color,((i+.5)/18-.5)*w,h/2,0,w/24,h,.025)
            else p.box(color,0,h*(1-(i+.5)/22),0,w,h/33,.034)
          }
        }
        const trim=p.mesh()
        trim.userData.key=f.id
        trim.position.set(f.offset,f.bottomHeight,-.065)
        maps?.finish(trim)
        group.add(trim)
      }
      // The glass is also a hit target while editing, even when its material is hidden.
      const pane=new Mesh(new PlaneGeometry(f.width,f.height),new MeshStandardMaterial({
        side:DoubleSide,visible:false,color:0xc4ddec,transparent:true,opacity:.085,depthWrite:false,
        roughness:.16,metalness:.32
      }))
      pane.position.set(f.offset,f.bottomHeight+f.height/2,thickness/2)
      pane.userData.key=f.id
      pane.userData.glass=true
      group.add(pane)
    }
  }
  cuts.sort((a,b)=>a-b)
  let solid=false
  for(let i=1;i<cuts.length;i++) {
    const l=cuts[i-1],r=cuts[i],x=(l+r)/2
    if(r-l<1e-7) continue
    let bottom=0
    function fill(top:number) {
      if(top-bottom<1e-7) return
      parts.box(accent?.color??wallColor,x,(bottom+top)/2,thickness/2,r-l,top-bottom,thickness)
      if(bottom===0 && top>.08) {
        const first=parts.positions.length/3
        parts.box('#a49a8b',x,.003,-.005,r-l,.006,.01)
        parts.box(trimColor??'#ede8dc',x,.035,-.007,r-l,.064,.014)
        parts.box('#d2cabe',x,.063,-.0071,r-l,.002,.0142)
        parts.box(trimColor??'#faf8f3',x,.07,-.008,r-l,.006,.016)
        parts.box('#dfdbd0',x,.075,-.005,r-l,.004,.01)
        trimRanges.push([first,parts.positions.length/3])
      }
      if(top===h && top-bottom>.08) {
        const first=parts.positions.length/3
        parts.box('#d9d5cd',x,h-.013,-.003,r-l,.026,.006)
        parts.box('#f7f5ee',x,h-.009,-.005,r-l,.018,.01)
        trimRanges.push([first,parts.positions.length/3])
      }
      solid=true
    }
    for(const f of fixtures) if(Math.abs(f.offset-x)<f.width/2) {
      fill(f.bottomHeight)
      bottom=f.bottomHeight+f.height
    }
    fill(h)
  }
  if(solid) {
    const mesh:Mesh=parts.mesh()
    // Mitre the exterior corners. Interior vertices and opening extents stay
    // fixed, while the wall ends no longer meet along just a single edge.
    const index=design.walls.findIndex(w=>w.id===wall.id),count=design.walls.length
    const before=frame(design.walls[(index+count-1)%count]).dir
    const after=frame(design.walls[(index+1)%count]).dir
    const reach=(turn:number,cos:number)=>thickness*Math.min(2,Math.max(0,turn)/Math.max(.001,1+cos))
    const start=reach(cross(before,dir),dot(before,dir))
    const end=reach(cross(dir,after),dot(dir,after))
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      if(pos.getZ(i)<thickness-.00001)continue
      if(Math.abs(pos.getX(i))<.00001) pos.setX(i,-start)
      else if(Math.abs(pos.getX(i)-length)<.00001) pos.setX(i,length+end)
    }
    mesh.geometry.computeVertexNormals()
    projectUV(mesh.geometry)
    planarUV(mesh.geometry,0,0,length,h)
    const map=maps?.pattern(paper)??null
    if(paper!=='plaster')for(const [first,end] of trimRanges)
      for(let i=first;i<end;i++)mesh.geometry.attributes.uv.setXY(i,.09,.09)
    if(!Array.isArray(mesh.material)) mesh.material.dispose()
    mesh.material=new MeshStandardMaterial({
      vertexColors:true,map,bumpMap:map,bumpScale:paper==='grooves'?.006:.00145,
      aoMap:maps?.corners??null,roughness:.96,shadowSide:DoubleSide
    })
    mesh.castShadow=false
    mesh.userData.key='room'
    mesh.userData.wallId=wall.id
    group.add(mesh)
  }
  group.position.set(wall.startVertex.x,0,-wall.startVertex.z)
  group.rotation.y=Math.atan2(dir.z,dir.x)
  group.userData.inward=inward
  return group
}
