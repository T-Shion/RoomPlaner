import { baseOf, emitter } from './variants.ts'
import { Color, DataTexture, LinearFilter, MeshStandardMaterial } from 'three'
import { add, bounds, clamp, frame, inside, times } from './polygon.ts'
import type { Design, Point, Wall } from './types.ts'
import { bulb, mainLight, power, type Lighting } from './viewSettings.ts'

type Receiver={material:MeshStandardMaterial,wall?:Wall,ceiling?:boolean}
const range=3
// Incoming direction in the local frame of the main window. Use the same
// angles for the shadow camera and the diffuse reflection off the floor.
export const solarPath={
  day:{slant:.34,rise:1.06},dusk:{slant:.73,rise:.54},night:{slant:.31,rise:.83}
}
// Approximate the open area plus transmitted skylight of each fixed treatment.
// The actual folds and slats still cast the direct sun shadow.
const transmission:Record<string,number>={J01:.57,J02:.81,J03:.39,J04:.46,J05:.53,J06:.36,J07:.31}
export const skyThrough=(id?:string)=>id?transmission[id]??1:1
const sun={
  day:  {sky:new Color(0xd9edff),floor:new Color(0xffeedb),energy:1},
  dusk: {sky:new Color(0xffc197),floor:new Color(0xffab60),energy:.72},
  night:{sky:new Color(0x8eafff),floor:new Color(0x849aff),energy:.065}
}

// Ignore windows around a corner in a concave room. The two ends can lie on
// the perimeter themselves, so test only crossings inside the open segment.
function visible(x:number,z:number,to:Point,walls:Wall[]) {
  const dx=to.x-x,dz=to.z-z
  for(const {startVertex:a,endVertex:b} of walls) {
    const u=b.x-a.x,v=b.z-a.z,den=dx*v-dz*u
    if(Math.abs(den)<1e-9) continue
    const t=((a.x-x)*v-(a.z-z)*u)/den
    if(t<=.00001 || t>=.99999) continue
    const s=((a.x-x)*dz-(a.z-z)*dx)/den
    if(s>=0 && s<=1) return false
  }
  return true
}

// Integrate diffuse sky over each opening and approximate the first bounce
// from sunlit flooring. Only room surfaces need a low-resolution light map.
// All coordinates here are in the planner's (x,z) plane, including the UVs.
export function bakeLighting(d:Design,receivers:Receiver[],center:Point) {
  const {room,walls}=d,box=bounds(room.vertices),h=room.ceilingHeight
  const floorTint=new Color(room.floorColor)
  const lamps=d.objects.filter(o=>baseOf(o.modelId)==='lamp').map(o=>{
    const source=emitter(o.modelId),a=o.rotation*Math.PI/180,dx=source.x*o.width*(o.mirrored?-1:1)
    return {id:o.id,x:o.position.x+dx*Math.cos(a),z:o.position.z+dx*Math.sin(a),y:o.position.y+o.height*source.y}
  })
  const openings=d.fixtures.filter(f=>f.type==='window')
    .sort((a,b)=>b.width*b.height-a.width*a.height).slice(0,8).map(f=>{
      const wall=walls.find(w=>w.id===f.wallId)!
      const {inward,point,dir}=frame(wall),p=point(f.offset)
      const area=f.width*f.height*skyThrough(f.treatment)
      function reflectedPatch(mode:'day'|'dusk'){
        const {rise,slant}=solarPath[mode]
        const depth=(f.bottomHeight+.5*f.height)/rise
        const patch=add(p,times(add(inward,times(dir,-slant)),depth))
        return inside(patch,room.vertices)&&visible(p.x,p.z,patch,walls)?patch:null
      }
      const samples=[]
      for(const u of [-1,0,1]) for(const v of [.25,.75]) {
        samples.push({...point(f.offset+f.width*u/3),y:f.bottomHeight+f.height*v})
      }
      return {p,inward,samples,area,f,day:reflectedPatch('day'),dusk:reflectedPatch('dusk')}
    })
  const fields=receivers.map(({material,wall,ceiling})=>{
    const face=wall && frame(wall)
    const width=clamp(Math.ceil((face?.length??box.w)*10),4,96)
    const height=clamp(Math.ceil((face?h:box.d)*10),4,96)
    const xyz=new Float32Array(width*height*3)
    const factors=new Float32Array(width*height*4)
    const data=new Uint8Array(width*height*4)
    const texture=new DataTexture(data,width,height)
    texture.channel=1
    texture.minFilter=texture.magFilter=LinearFilter
    const nx=face?.inward.x??0,nz=face?.inward.z??0,ny=face?0:ceiling?-1:1
    for(let i=0;i<width*height;i++) {
      const u=(i%width+.5)/width,v=(Math.floor(i/width)+.5)/height
      const {x,z}=face ? face.point(face.length*u) : {x:box.l+box.w*u,z:box.b+box.d*v}
      const y=face ? h*v : ceiling ? h : 0
      let sky=0,dayBounce=0,duskBounce=0
      for(const {p,inward:n,area,samples,f,day,dusk} of openings) {
        if(face && wall?.id===f.wallId){
          // Scattered light along the jambs and sill on the window wall.
          const dx=Math.max(0,Math.abs(face.length*u-f.offset)-f.width*.5)
          const dy=Math.max(0,f.bottomHeight-y,y-f.bottomHeight-f.height)
          sky+=.235*Math.min(1,area/1.6)*Math.exp(-Math.hypot(dx,dy)*2.95)
          // The wall can see the sunlit floor even though it faces away from the sky.
        }
        const depth=(x-p.x)*n.x+(z-p.z)*n.z
        if(depth<-.001 || !visible(x,z,p,walls)) continue
        if(depth>.001) for(const sample of samples) {
          const dx=sample.x-x,dy=sample.y-y,dz=sample.z-z
          const facing=Math.max(0,nx*dx+ny*dy+nz*dz)
          const r2=dx*dx+dy*dy+dz*dz+.14+area/30
          sky+=area/samples.length*depth*facing/(r2*r2)
        }
        if(y>0) {
          const reflected=(patch:Point|null)=>{
            if(!patch || !visible(x,z,patch,walls))return 0
            const dx=patch.x-x,dz=patch.z-z
            const facing=Math.max(0,nx*dx-ny*y+nz*dz)
            return Math.min(area,6)*facing*(y+.35)/(.8+dx*dx+dz*dz+y*y)**2
          }
          dayBounce+=reflected(day)
          duskBounce+=reflected(dusk)
        }
      }
      const r2=(center.x-x)**2+(center.z-z)**2
      const warm=ceiling ? 1.25/(1+3*r2) : .31/(1+.35*r2)
      xyz.set([x,y,z],3*i)
      factors[4*i]=Math.min(2,sky*2.12)
      factors[4*i+1]=Math.min(1.65,dayBounce*2.3)
      factors[4*i+2]=warm
      factors[4*i+3]=Math.min(1.65,duskBounce*2.65)
    }
    return {texture,material,factors,data,xyz}
  })
  let mode='',lastBulbs:Lighting['bulbs']
  function update(settings?:Lighting) {
    const next=settings ? settings.daylight+settings.indoor : ''
    const bulbs=settings?.indoor ? settings.bulbs : undefined
    if(next===mode && bulbs===lastBulbs) return
    lastBulbs=bulbs
    mode=next
    // All lamps contribute diffuse light without adding GPU lights per frame.
    const emission=(id:string)=>settings ? new Color(bulb(settings,id).color).multiplyScalar(power(settings,id)) : new Color(0)
    const main=emission(mainLight)
    const lit=settings?.indoor ? lamps.filter(l=>power(settings,l.id)).map(l=>({...l,rgb:emission(l.id)})) : []
    for(const {texture,material,factors,data,xyz} of fields) {
      const active=settings ? texture : null
      if(material.lightMap!==active) {
        material.lightMap=active
        material.lightMapIntensity=range
        material.needsUpdate=true
      }
      if(!settings) continue
      const {sky,energy,floor}=sun[settings.daylight]
      const tint=floor.clone().multiply(floorTint)
      for(let i=0;i<factors.length;i+=4) {
        const s=factors[i]*energy,w=factors[i+2],j=i/4*3
        let red=w*main.r,green=w*main.g,blue=w*main.b
        for(const lamp of lit) {
          const dist=(lamp.x-xyz[j])**2+(lamp.y-xyz[j+1])**2+(lamp.z-xyz[j+2])**2
          const k=.52/(.46+dist)
          red+=k*lamp.rgb.r
          green+=k*lamp.rgb.g
          blue+=k*lamp.rgb.b
        }
        const b=settings.daylight==='night'?0:factors[i+(settings.daylight==='day'?1:3)]*energy
        data[i]=Math.min(255,255/range*(sky.r*s+tint.r*b+red))
        data[i+1]=Math.min(255,255/range*(sky.g*s+tint.g*b+green))
        data[i+2]=Math.min(255,255/range*(sky.b*s+tint.b*b+blue))
        data[i+3]=255
      }
      texture.needsUpdate=true
    }
  }
  return {update,dispose(){
    update()
    for(const {texture} of fields) texture.dispose()
  }}
}
