// Render catalog illustrations offline with the actual room geometry.
// Supersampling and depth-based contact shadows cost nothing at page load.
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { Box3, Color, Group, Matrix3, Matrix4, Vector3 } from 'three'
import { layouts, furnish } from '../src/planner/templates.ts'
import { makeFloor, makeWall } from '../src/planner/architecture.ts'
import { objectMesh, lightShade } from '../src/planner/meshes.ts'
import { baseOf, ceiling } from '../src/planner/variants.ts'

const dir=new URL('../src/planner/rooms/',import.meta.url)
mkdirSync(dir,{recursive:true})
const width=480,height=340,w=width*2,h=height*2
function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type),data])
  return Buffer.concat([int(data.length),body,int(crc32(body))])
}
function render(layout,index){
  const {design:d}=furnish(layout)
  const group=new Group()
  group.add(makeFloor(d),makeWall(d.walls[2],d),makeWall(d.walls[3],d))
  for(const item of d.objects){
    const mesh=objectMesh(item)
    lightShade(mesh,true)
    group.add(mesh)
  }
  group.updateMatrixWorld()
  const view=new Matrix4().makeRotationX(.58).multiply(new Matrix4().makeRotationY(-.51))
  const box=new Box3()
  const meshes=[]
  group.traverse(m=>{
    if(!m.isMesh)return
    const matrix=view.clone().multiply(m.matrixWorld)
    const {position,normal,color}=m.geometry.attributes
    const points=Array.from({length:position.count},(_,i)=>{
      const p=new Vector3().fromBufferAttribute(position,i).applyMatrix4(matrix)
      box.expandByPoint(p)
      return p
    })
    meshes.push({m,points,normal,color})
  })
  const lamps=d.objects.filter(o=>baseOf(o.modelId)==='lamp').map(o=>
    new Vector3(o.position.x,o.position.y+o.height*(ceiling.includes(o.modelId)?.15:.77),-o.position.z).applyMatrix4(view))
  const center=box.getCenter(new Vector3()),span=box.getSize(new Vector3())
  const scale=Math.min((w-32)/span.x,(h-22)/span.y)
  const depth=new Float32Array(w*h).fill(-Infinity),rgb=new Uint8ClampedArray(w*h*3)
  const sun=new Vector3(.54,.78,-.32).normalize()
  const night=layout.time==='night', dusk=layout.time==='dusk'
  const ambient=night?[.4,.42,.55]:dusk?[.74,.59,.47]:[.85,.85,.84]
  for(const {m,points,normal,color} of meshes){
    const nm=new Matrix3().getNormalMatrix(m.matrixWorld)
    const idx=m.geometry.index
    const at=i=>points[idx?idx.getX(i):i]
    for(let i=0;i<(idx?.count??points.length);i+=3){
      const a=at(i),b=at(i+1),c=at(i+2)
      const px=b.x-a.x,py=b.y-a.y,qx=c.x-a.x,qy=c.y-a.y
      const det=px*qy-py*qx
      if(Math.abs(det)<1e-10)continue
      const ax=(a.x-center.x)*scale+w/2,ay=(center.y-a.y)*scale+h/2
      const j=idx?idx.getX(i):i
      const vertex=t=>{
        const v=idx?idx.getX(t):t
        const tint=color?new Color().fromBufferAttribute(color,v):m.material.color.clone()
        const n=new Vector3().fromBufferAttribute(normal,v).applyNormalMatrix(nm)
        return tint.multiplyScalar(.76+Math.max(-.32,n.dot(sun))*(night?.26:.49))
      }
      const ca=vertex(i),cb=vertex(i+1),cc=vertex(i+2)
      const lit=j*3>=m.userData.shadeStart
      const left=Math.ceil(ax+Math.min(0,px,qx)*scale),right=ax+Math.max(0,px,qx)*scale
      const top=Math.ceil(ay-Math.max(0,py,qy)*scale),bottom=ay-Math.min(0,py,qy)*scale
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
        const u=((x-ax)*qy+(y-ay)*qx)/(scale*det)
        const v=((ay-y)*px-(x-ax)*py)/(scale*det)
        if(u<0||v<0||u+v>1)continue
        const k=y*w+x,z=a.z+(b.z-a.z)*u+(c.z-a.z)*v
        if(z<=depth[k])continue
        depth[k]=z
        let warm=0
        for(const p of lamps)warm+=(night?.24:dusk?.14:.035)/(.14+((x-w/2)/scale+center.x-p.x)**2+
          ((h/2-y)/scale+center.y-p.y)**2+(z-p.z)**2)
        const value=(channel,k)=>255*Math.pow(((1-u-v)*ca[channel]+u*cb[channel]+v*cc[channel])*(ambient[k]+warm*[1,.59,.26][k]),.45)
        rgb[3*k]=lit?255:value('r',0)
        rgb[3*k+1]=lit?239:value('g',1)
        rgb[3*k+2]=lit?195:value('b',2)
      }
    }
  }
  const pixels=Buffer.alloc((width*4+1)*height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let r=0,g=0,b=0,n=0
    for(const offset of [0,1,w,w+1]){
      const k=2*(y*w+x)+offset
      if(!isFinite(depth[k]))continue
      let shade=1
      for(const step of [4,11,24])for(const dir of [1,-1,w,-w,w+1,-w-1,w-1,1-w]){
        const diff=(depth[k+dir*step]-depth[k])*scale
        if(diff>step*.72 && diff<step*6)shade-=.018
      }
      r+=rgb[k*3]*shade;g+=rgb[k*3+1]*shade;b+=rgb[k*3+2]*shade;n++
    }
    if(n)pixels.set([r/n,g/n,b/n,255*n/4],4*(y*width+x)+1+y)
  }
  const header=Buffer.concat([int(width),int(height),Buffer.from([8,6,0,0,0])])
  writeFileSync(new URL(index+'.png',dir),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]))
}
layouts.forEach(render)
