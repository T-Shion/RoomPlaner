import { BackSide, CanvasTexture, Mesh, MeshBasicMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace } from 'three'
import type { Lighting } from './viewSettings.ts'

// A single distant panorama keeps the cost independent of the number of windows.
// All times share the same seed, so buildings and branches stay put at sunset.
const skies={
  day:['#467fbb','#94c8ed','#f5f6ed','#b0c7c6','#8fa7a8','#728884','#dde1df','#b7c0be','#82979d','#edf6fc','#335648','#577951','#8ca45a'],
  dusk:['#525580','#b398ad','#ffce94','#b48e88','#937480','#705e6a','#d29877','#a4807b','#6c606d','#ffda9a','#303a40','#555643','#9b7949'],
  night:['#080f24','#192d52','#536282','#344969','#2c3853','#182744','#2c364b','#252c41','#131e33','#ffcb84','#0c1524','#142037','#23364b']
}

// Fractal noise gives each tree a broken silhouette and sunlit clusters of leaves.
function canopy(colors:string[],random:()=>number) {
  const tile=document.createElement('canvas')
  tile.width=tile.height=160
  const ctx=tile.getContext('2d')!,image=ctx.createImageData(160,160)
  const table=Float32Array.from({length:256*256},()=>random()-.5)
  const blend=(x:number,y:number,t:number)=>x+(y-x)*t
  function noise(x:number,y:number) {
    const i=Math.floor(x)+Math.floor(y)*256,u=x%1,v=y%1
    return blend(blend(table[i],table[i+1],u),blend(table[i+256],table[i+257],u),v)
  }
  const shades=colors.slice(10).map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))
  for(let y=0;y<160;y++) for(let x=0;x<160;x++) {
    const u=(x-80)/80,v=(y-80)/80
    const clouds=noise(x/26,y/26)+.72*noise(x/12,y/12)+.51*noise(x/5,y/5)
    const detail=.6*noise(x/2,y/2)+noise(x,y)*.52
    const edge=.77-u*u-v*v+clouds*.47+detail*.37
    const t=Math.max(0,Math.min(1.999,.95-v*.8-u*.34+clouds*.92+detail))
    const offset=4*(y*160+x),low=Math.floor(t)
    for(let k=0;k<3;k++) image.data[offset+k]=blend(shades[low][k],shades[low+1][k],t%1)
    image.data[offset+3]=Math.max(0,edge*1450)
  }
  ctx.putImageData(image,0,0)
  return tile
}
export function outsideView() {
  const canvas=document.createElement('canvas')
  const w=canvas.width=4096, h=canvas.height=1536
  const c=canvas.getContext('2d')!
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.wrapS=RepeatWrapping
  const mesh=new Mesh(new SphereGeometry(1,80,40),new MeshBasicMaterial({
    side:BackSide,map,depthWrite:false,toneMapped:false
  }))
  mesh.renderOrder=3
  let previous:Lighting['daylight']|undefined
  function update(time:Lighting['daylight']) {
    if(previous===time) return
    previous=time
    let seed=23898
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const colors=skies[time], night=time==='night'
    const gradient=c.createLinearGradient(0,180,0,790)
    gradient.addColorStop(0,colors[0])
    gradient.addColorStop(.64,colors[1])
    gradient.addColorStop(1,colors[2])
    c.fillStyle=gradient
    c.fillRect(0,0,w,h)
    // Repeat elements that cross the longitude seam.
    function repeat(x:number,draw:()=>void) {
      draw()
      if(x<360 || x>w-360) {
        c.save()
        c.translate(x<360?w:-w,0)
        draw()
        c.restore()
      }
    }
    c.fillStyle='#fff7e9'
    for(let i=0;i<57;i++) {
      const x=random()*w,y=455+random()*290
      for(let j=0;j<14;j++) {
        const u=x+random()*208-104,v=y+random()*13,r=13+random()*76
        c.globalAlpha=night ? .008 : .043
        repeat(u,()=>{
          c.beginPath()
          c.ellipse(u,v,r,3+.09*r,0,0,Math.PI*2)
          c.fill()
        })
      }
    }
    c.globalAlpha=1
    for(let i=0;i<3;i++) {
      c.fillStyle=colors[3+i]
      c.beginPath()
      c.moveTo(0,h)
      for(let x=0;x<=w;x+=2) {
        const t=x*Math.PI*2/w
        const y=719+i*29+Math.sin(t*7+i)*15+Math.sin(t*18+2*i)*9+Math.sin(t*42+i)*4
        c.lineTo(x,y+random()*3)
      }
      c.lineTo(w,h)
      c.fill()
    }
    for(let i=0;i<82;i++) {
      const x=random()*w,y=725+random()*80,b=30+random()*58
      const windows=Array.from({length:54},()=>random())
      repeat(x,()=>{
        c.fillStyle=colors[7]
        c.fillRect(x,y,b,168)
        c.fillStyle=colors[6]
        c.fillRect(x,y,b*.68,168)
        c.fillRect(x+3,y-7,b*.29,8)
        c.fillStyle=colors[8]
        c.fillRect(x-1,y,b+2,2)
        for(let j=0;j<9;j++) {
          for(let k=0;k<6;k++) {
            c.fillStyle=windows[j*6+k]<(night ? .36 : .13) ? colors[9] : colors[8]
            c.fillRect(x+b*(.04+k*.16),y+5+j*14,b*.09,6)
          }
          c.fillStyle=colors[7]
          c.fillRect(x,y+11+j*14,b*.68,2)
        }
      })
    }
    c.fillStyle=colors[10]
    c.fillRect(0,894,w,h-894)
    const trees=Array.from({length:3},()=>canopy(colors,random))
    for(let j=0;j<3;j++) {
      for(let i=0;i<100;i++) {
        const x=random()*w,y=768+random()*57+j*64,r=26+random()*55+j*12
        const tree=trees[i%3]
        repeat(x,()=>{
          c.fillStyle=colors[10]
          c.fillRect(x-1,y,2,150)
          c.drawImage(tree,x-r,y-r,r*2,r*2.35)
        })
      }
      c.globalAlpha=night ? .07 : .14
      c.fillStyle=colors[2]
      c.fillRect(0,0,w,h)
      c.globalAlpha=1
    }
    map.needsUpdate=true
  }
  return {mesh,update,dispose(){map.dispose()}}
}
