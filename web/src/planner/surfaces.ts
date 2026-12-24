import {
  DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, type BufferGeometry
} from 'three'
import { groupFinishes, type Finish } from './parts.ts'
import type { Item } from './types.ts'
import { family } from './variants.ts'

// Linear neutral tints keep the editable palette and lighting independent.
function texture(w:number,h:number,pixel:(x:number,y:number)=>number,repeat=true) {
  const data=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const i=(y*w+x)*4
    data[i]=data[i+1]=data[i+2]=Math.max(0,Math.min(255,Math.round(pixel(x,y))))
    data[i+3]=255
  }
  const map=new DataTexture(data,w,h)
  if(repeat) map.wrapS=map.wrapT=RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function createSurfaces() {
  let seed=7919
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  // Twelve courses of oak. Use uneven plank lengths and closed grain contours
  // around knots, with matching bevels in the albedo and surface roughness.
  const finishData=new Uint8Array(1024*768*4)
  const offsets=[0,267,83,455,216,554,340,91,324,580,197,461]
  const cuts=[613,446,550,392,584,483,646,515,575,407,527,461]
  const boards=texture(1024,768,(x,y)=>{
    const row=y>>6,v=y%64,offset=(x+offsets[row])%1024,left=offset<cuts[row]
    const u=left ? offset : offset-cuts[row],id=row*2+(left?0:1)
    const dx=(u-196-120*Math.sin(id*4.3))*.33,dy=v-32-14*Math.cos(id*1.7)
    const r=dx*dx+dy*dy
    const knot=id===3||id===14||id===18 ? 1/(1+r*(.018+.008*Math.sin(id))) : 0
    const arch=(u-237)*.063
    const grain=v+2.2*Math.sin(u*.016+id*47+v*.04)+.84*Math.sin(u*.053+v*.16)+knot*dy*1.83
    const band=id%3===1 ? Math.sqrt((grain-28)**2+.8*arch*arch+8) : grain
    const rings=Math.sin(band*1.57)+.92*Math.sin(band*.47+id)+.67*Math.sin(band*2.87+u*.06)
    const latewood=Math.max(0,Math.sin(.84*band+.48*Math.sin(band*.21)+id))**6
    const ray=Math.sin(grain*2.2+u*.025)*Math.sin(u*.093+id)
    const pore=noise(),tint=Math.sin(id*17.11)
    const seam=u===0||v===0
    const edge=u===1||v===1||v===63||offset===1023||offset===cuts[row]-1
    const i=(y*1024+x)*4
    // Red stores recess depth, green roughness. A dark knot need not be a hole.
    finishData[i]=seam?248:edge?151:108+12*latewood+7*ray+13*pore
    finishData[i+1]=seam?248:179+11*rings+22*latewood+16*knot+18*pore+10*tint
    finishData[i+2]=128
    finishData[i+3]=255
    const heart=11*Math.cos(band*.22+id)+5*Math.sin(.007*u+id*31)
    const shade=216+17*tint+heart+9*rings-23*latewood+6*ray-27*knot-49*knot**4+18*pore
    return shade*(seam ? .38 : edge ? 1.055 : 1)
  })
  boards.repeat.set(1/3.05,1/1.8)
  const satin=boards.clone()
  satin.source=new DataTexture(finishData,1024,768).source
  satin.needsUpdate=true
  const speckle=Float32Array.from({length:256*256},noise)
  // Periodic, smoothly interpolated plaster at three scales. The fine
  // aggregate stays visible up close without block boundaries at a distance.
  function plasterNoise(x:number,y:number,size:number){
    const n=256/size,i=Math.floor(x/size),j=Math.floor(y/size)
    const u=x/size-i,v=y/size-j,a=u*u*(3-2*u),b=v*v*(3-2*v)
    const l=(i+1)%n,k=(j+1)%n
    return (1-b)*((1-a)*speckle[j*n+i]+a*speckle[j*n+l])
      +b*((1-a)*speckle[k*n+i]+a*speckle[k*n+l])
  }
  const plaster=texture(256,256,(x,y)=>{
    const wash=plasterNoise(x,y,32),sand=plasterNoise(x,y,2)
    const stroke=plasterNoise(x,(y*2+256+8*Math.sin(x*Math.PI/64))%256,8)
    return 238+wash*11+stroke*9+sand*15+speckle[y*256+x]*18-24*Math.max(0,-sand-.28)
  })
  plaster.repeat.set(1.12,1.12)
  // Yarn thickness, crossing threads and dye variations at three scales.
  const yarn=Array.from({length:256},()=>noise()*27)
  const weave=texture(512,512,(x,y)=>{
    const a=x*Math.PI/2+.28*Math.sin(y*Math.PI/16)
    const b=y*Math.PI/2+.28*Math.sin(x*Math.PI/32)
    const thread=((x>>2)^(y>>2))&1 ? Math.cos(a) : Math.cos(b)
    const slub=yarn[x>>2]+yarn[128+(y>>2)]
    return 218+slub+thread*23+noise()*38+24*plasterNoise(x/2,y/2,16)
  })
  weave.repeat.set(2.4,2.4)
  const carpet=texture(512,512,(x,y)=>{
    const nap=Math.sin(y*Math.PI/4+Math.cos(x*Math.PI/8))
    return 209+20*nap+noise()*84+8*Math.cos(x*Math.PI/16)
  })
  carpet.repeat.set(1.3,1.3)
  // Keep oak colour separate from pore depth (R) and finish roughness (G).
  const relief=new Uint8Array(1024*512*4)
  const wood=texture(1024,512,(x,y)=>{
    const a=x*Math.PI/512,b=y*Math.PI/256
    const fleck=plasterNoise(x/4,y/2,4),cloud=plasterNoise(x/4,y/2,32)
    const bend=4*Math.sin(a+3*b)+2*Math.sin(2*a+4*b)+.72*Math.sin(6*a+14*b)
    const band=b+(bend+cloud*12)*Math.PI/256
    const ring=Math.sin(21*band+2*Math.sin(2*a+3*b))
    const pore=Math.max(0,Math.cos(106*band+fleck*2))**6*(.6+fleck)
    const ray=Math.sin(47*band)+.45*Math.sin(124*band+cloud*5)
    const i=4*(1024*y+x)
    relief[i]=181+ray*14-114*pore
    relief[i+1]=189+29*ring+24*pore+15*cloud
    relief[i+3]=255
    return 222+ray*9+ring*13+cloud*36-pore*46+noise()*14
  })
  wood.repeat.set(.71,1.62)
  const varnish=wood.clone()
  varnish.source=new DataTexture(relief,1024,512).source
  varnish.needsUpdate=true
  // Soft falloff along wall junctions uses a separate set of room-space UVs.
  const corners=texture(256,256,(x,y)=>{
    const a=Math.min(x,255-x), b=Math.min(y,255-y)
    return 255*(1-.16*Math.exp(-a/17)-.18*Math.exp(-a/2))*
      (1-.22*Math.exp(-b/22)-.16*Math.exp(-b/4))
  },false)
  corners.channel=1
  // Small shared maps use the existing colour and bump samplers. No extra passes.
  const hide=texture(256,256,(x,y)=>{
    // Distance to the nearest two jittered cells gives a fine, irregular hide.
    const u=x/8,v=y/8
    let first=4,second=4
    for(let j=(y>>3)-1;j<=(y>>3)+1;j++)for(let i=(x>>3)-1;i<=(x>>3)+1;i++){
      const k=(j&31)*32+(i&31)
      const d=(u-i-.5-.86*speckle[k])**2+(v-j-.5-.86*speckle[k+1024])**2
      if(d<first){second=first;first=d}
      else if(d<second)second=d
    }
    return 242-43*Math.max(0,1-(second-first)*5)**2+noise()*18+12*plasterNoise(x,y,16)
  })
  hide.repeat.set(3.6,3.6)
  const cotton=texture(256,256,(x,y)=>238+((x+y)%2?6:-6)+noise()*19+4*Math.cos(x*Math.PI/16))
  cotton.repeat.set(4,4)
  const velvetNap=texture(256,256,(x,y)=>222+50*plasterNoise(x,y,32)+27*plasterNoise(x,y,8)+speckle[y*256+x]*36)
  velvetNap.repeat.set(2,2.6)
  const brush=texture(128,128,(x,y)=>190+speckle[y]*66+plasterNoise(x*2,y*2,8)*29+speckle[y*128+x]*19)
  brush.repeat.set(2,10)
  // Generate optional patterns only on first use. Each finish shares a single
  // repeating tile across all walls, edits and undo operations.
  const patterns=new Map<string,DataTexture>()
  function pattern(id:string) {
    if(id==='boards')return boards
    if(id==='cloth')return weave
    if(id==='carpet')return carpet
    if(id==='plaster')return plaster
    const cached=patterns.get(id)
    if(cached)return cached
    const map=texture(512,512,(x,y)=>{
      const cloud=plasterNoise(x/2,y/2,32)*27+plasterNoise(x/2,y/2,8)*16+noise()*17
      if(id==='concrete')return 206+cloud+plasterNoise(x/2,y/2,64)*30-(noise()>.49?40:0)
      if(id==='tile') {
        if(x%256<2 || y%256<2)return 124
        const vein=Math.sin((x+2*y)*Math.PI/128+plasterNoise(x/2,y/2,32)*3)
        return 223+cloud*.56-18*vein**12+6*((x>>8)-(y>>8))
      }
      if(id==='stripe')return 241-(x%64<23?52:0)-(x%64===27?69:0)+noise()*17
      if(id==='grooves'){
        const edge=x%32
        const grain=wood.image.data![4*(x*1024+y)]
        return grain*(edge<4?.27:edge<6?.69:edge>29?1.12:1)
      }
      // Two perpendicular sets of four-to-one boards with staggered end joints.
      const a=x+y,b=y-x+512,i=a>>6,j=b>>6
      const step=(i-j+16)%8,horizontal=step<4
      const along=horizontal?64*step+a%64:64*(7-step)+b%64
      const across=(horizontal?b:a)%64
      const row=((horizontal?j:i)%8)+(horizontal?0:4)
      const sample=boards.image.data![4*((row*64+2+Math.floor(across*.93))*1024+along*3)]
      const tone=sample<120?208:sample
      return tone*(across<1 || along<1?.51:horizontal?1:.92)
    })
    const period=id==='tile'?1.2:id==='stripe'?.96:id==='grooves'?.8:id==='herringbone'?1.36:1.8
    map.repeat.set(1/period,1/period)
    patterns.set(id,map)
    return map
  }
  function surface(kind:Finish,item?:Item) {
    const base={vertexColors:true,name:kind}
    switch(kind) {
      case 'linen':
      case 'carpet': {
        const group=item&&kind==='linen'?family(item.modelId):undefined
        if(kind==='linen' && item?.fabric && item.fabric!=='auto') {
          const fabric=item.fabric
          if(fabric==='leather')return new MeshStandardMaterial({...base,map:hide,bumpMap:hide,bumpScale:.002,roughness:.44})
          const velvet=fabric==='velvet',map=velvet?velvetNap:fabric==='cotton'?cotton:weave
          return new MeshPhysicalMaterial({...base,map,bumpMap:map,bumpScale:fabric==='linen'?.002:.0007,
            roughness:velvet?.73:.91,sheen:velvet?.53:.16,sheenColor:0xfff3e6,sheenRoughness:velvet?.46:.81})
        }
        if(group==='E') return new MeshPhysicalMaterial({...base,map:cotton,bumpMap:cotton,bumpScale:.0006,
          roughness:.87,sheen:.14,sheenColor:0xfff8ef,sheenRoughness:.77})
        if(group==='A'||group==='B'){
          if(item?.modelId==='A03'||item?.style==='industrial')
            return new MeshStandardMaterial({...base,map:hide,bumpMap:hide,bumpScale:.002,roughness:.47})
          const plush=item?.style==='hotel'||item?.style==='korean'
          const map=plush?velvetNap:weave
          return new MeshPhysicalMaterial({...base,map,bumpMap:map,bumpScale:plush?.001:.0019,
            roughness:plush?.8:.93,sheen:plush?.39:.2,sheenColor:0xefe2d3,sheenRoughness:plush?.61:.83})
        }
        const map=kind==='carpet' ? carpet : weave
        return new MeshPhysicalMaterial({...base,map,bumpMap:map,bumpScale:.0018,
          roughness:.96,sheen:.18,sheenColor:0xddd4be,sheenRoughness:.86})
      }
      case 'wood': return new MeshStandardMaterial({...base,map:wood,bumpMap:varnish,bumpScale:.00085,roughness:.57,roughnessMap:varnish})
      case 'metal': return new MeshStandardMaterial({...base,metalness:.71,roughness:.43,roughnessMap:brush})
      case 'glass': return new MeshStandardMaterial({...base,roughness:.12,metalness:.31})
      case 'ceramic': return new MeshStandardMaterial({...base,roughness:.24})
      case 'leaf': return new MeshStandardMaterial({...base,roughness:.54})
      case 'shade': return new MeshStandardMaterial({...base,map:weave,roughness:.94})
      case 'paint': return new MeshStandardMaterial({...base,roughness:.58})
    }
  }
  function finish(mesh:Mesh,item?:Item) {
    const fallback=item?.modelId==='shelf' ? 'wood' : 'paint'
    const materials=groupFinishes(mesh.geometry,fallback).map(kind=>{
      const material=surface(kind,item)
      if(kind==='glass' && item?.modelId==='C07'){
        material.transparent=true
        material.opacity=.48
        material.depthWrite=false
      }
      return material
    })
    if(materials.some(mat=>mat.map || mat.roughnessMap)) projectUV(mesh.geometry,item?.width,item?.height,item?.depth)
    if(!Array.isArray(mesh.material)) mesh.material.dispose()
    mesh.material=materials.length===1 ? materials[0] : materials
  }
  return {boards,satin,plaster,corners,finish,pattern,dispose(){
    for(const map of patterns.values())map.dispose()
    patterns.clear()
    for(const map of [boards,satin,plaster,weave,carpet,wood,varnish,corners,hide,cotton,velvetNap,brush]) map.dispose()
  }}
}
export type Surfaces=ReturnType<typeof createSurfaces>

// Project each triangle onto its broadest plane, including the sides of the furniture.
export function projectUV(geometry:BufferGeometry,width=1,height=1,depth=1) {
  const p=geometry.attributes.position,n=geometry.attributes.normal
  const uv=geometry.attributes.uv??new Float32BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i+=3) {
    const x=Math.abs(n.getX(i))/width,y=Math.abs(n.getY(i))/height,z=Math.abs(n.getZ(i))/depth
    for(let j=i;j<i+3;j++) {
      const horizontal=x>y && x>z ? p.getZ(j)*depth : p.getX(j)*width
      const vertical=y>x && y>z ? p.getZ(j)*depth : p.getY(j)*height
      uv.setXY(j,horizontal,vertical)
    }
  }
  // Turn the grain on posts, stretchers and panels along the timber, including
  // the sides. Use the original part axis so resizing never flips the pattern.
  for(const {first,end,axis} of geometry.userData.longGrain??[]) {
    for(let i=first;i<end;i+=3) {
      const x=Math.abs(n.getX(i))/width,y=Math.abs(n.getY(i))/height,z=Math.abs(n.getZ(i))/depth
      if(axis==='y' ? y>=Math.max(x,z) : z>=Math.max(x,y)) continue
      for(let j=i;j<i+3;j++) {
        const along=axis==='y' ? p.getY(j)*height : p.getZ(j)*depth
        const across=axis==='y' ? p.getZ(j)*depth : p.getY(j)*height
        uv.setXY(j,along,x>Math.max(y,z) ? across : p.getX(j)*width)
      }
    }
  }
  if(!geometry.attributes.uv) geometry.setAttribute('uv',uv)
  else uv.needsUpdate=true
}

export function planarUV(geometry:BufferGeometry,x:number,y:number,w:number,h:number) {
  const p=geometry.attributes.position,a=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i++) {
    a[2*i]=(p.getX(i)-x)/w
    a[2*i+1]=(p.getY(i)-y)/h
  }
  geometry.setAttribute('uv1',new Float32BufferAttribute(a,2))
}
