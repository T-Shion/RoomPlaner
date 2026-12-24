import { BoxGeometry, CatmullRomCurve3, Color, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Parts } from './parts.ts'

// Model the soft occlusion on the upholstery behind a loose pillow. Work in
// metres before the piece is normalized, with no extra texture or render pass.
function pillowShadow(m:Parts,x:number,y:number,z:number,w:number,h:number,d:number) {
  for(let i=0;i<m.positions.length;i+=3) {
    const dx=(m.positions[i]-x)/w,dy=(m.positions[i+1]-y)/h,dz=(m.positions[i+2]-z)/d
    if(Math.abs(dx)>1 || Math.abs(dy)>1 || Math.abs(dz)>1.5) continue
    const distance=Math.sqrt(dx*dx+dy*dy+dz*dz)
    const shade=1-.76*Math.exp(-4*Math.max(0,distance-.38))
    for(let k=0;k<3;k++) m.colors[i+k]*=shade
  }
}

// Rounded upholstery with a slightly uneven crown. The piping follows the same
// profile as the cushion, including its creases, before either piece is rotated.
export function cushion(m:Parts,color:string,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0) {
  const loose=tilt!==0, seat=h<d
  const pillow=seat && d>.42 && h>.14 && w/d>1.27 && w<1 && d<.5
  const chair=seat && w<=.5 && h<=.13
  const power=loose ? 2.55 : pillow ? 3.05 : 5.6
  const curve=(v:number)=>Math.abs(v)**power
  const pitch=loose ? -.36 : pillow ? (z>0?-.105:.105) : seat ? -.025 : -.13
  const phase=23*x+9*y+4*z
  const valley=(distance:number,width:number)=>Math.exp(-(distance*distance)/(width*width))
  function form(u:number,v:number,s:number) {
    const t=1/(curve(u)+curve(v)+curve(s))**(1/power)
    u*=t
    v*=t
    s*=t
    if(loose) {
      // Filled centre, pressed corners and gathers radiating from the hem.
      const lip=valley(s,.18),corner=u*u*v*v
      const pinch=.94+.53*corner+.06*lip
      const folds=.14*valley(u+.49*v-.18,.067)+.19*valley(u-.32*v+.13,.078)
        +.09*valley(u-.68*v,.063)
      const dent=folds*v**4+.12*u**4*valley(v+.4*u,.09)
      const crown=1+.035*Math.sin(8*u+phase+3*v)-dent
      return new Vector3(u*pinch,v*(pinch-.081*Math.cos(u*3+tilt*3)),s*crown)
    }
    if(pillow){
      const tuck=valley(v,.22),corner=u*u*s*s
      const gather=valley(s+.21*u+.1,.12)*u**4+valley(u-.3*s-.1,.102)*s**4
      return new Vector3(u*(1+.27*corner+.045*tuck),v*(1.06-.22*gather+.034*Math.cos(9*u+phase+4*s)),s*(1+.32*corner+.065*tuck))
    }
    const face=seat ? s : v
    const rim=seat ? face**6 : Math.max(0,-face)**3
    const gather=(.09*valley(u-.24*face+.38,.094)+.074*valley(u+.26*face-.45,.11))*rim
    const fold=Math.sin(17*u+face*5+phase)*rim+Math.cos(14*face+u*3+phase)*u**6
    const crown=1+.032*fold-gather+.046*(1-u*u)*(1-face*face)
    // A loaded centre and a rolled front edge on seats, lumbar loft on backs.
    const center=valley(u,.59)*valley(face+.13,.57)
    if(seat){
      const dish=(chair?.25:.115)*center*Math.max(0,v)
      const roll=(chair?.17:.055)*Math.max(0,s)**5
      return new Vector3(u*(chair?1-.06*(1-s):1),v*crown-dish-roll,s)
    }
    const pleat=valley(Math.abs(u)-.41,.106)*valley(v+.14,.26)
    const loft=.16*valley(v+.39,.36)-.24*pleat+.018*Math.sin(8*u+phase)*v
    return new Vector3(u,v-.025*u*u,s*crown+Math.max(0,s)*loft)
  }
  if(loose) pillowShadow(m,x,y,z,w,h,d*1.27)
  // Shared edge vertices keep highlights continuous when computing normals
  // after deformation. The flat faces need more detail than the narrow sides.
  const box=new BoxGeometry(2,2,2,loose?24:18,loose?18:seat?6:14,loose?8:seat?14:6)
  box.deleteAttribute('normal')
  box.deleteAttribute('uv')
  const shape=mergeVertices(box)
  box.dispose()
  const p=shape.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),v=p.getY(i),s=p.getZ(i)
    const point=form(u,v,s)
    p.setXYZ(i,point.x*w/2,point.y*h/2,point.z*d/2)
  }
  shape.computeVertexNormals()
  m.use('linen',loose||pillow?'pillow':seat?'seat':'back')
  const start=m.colors.length
  m.part(shape.rotateX(pitch),color,x,y,z,tilt,-tilt)
  const trimStart=m.colors.length
  const path=Array.from({length:64},(_,i)=>{
    const a=i*Math.PI/32
    const u=Math.cos(a),v=Math.sin(a)
    const rim=loose||pillow ? 0 : .84
    const scale=((1-curve(rim))/(curve(u)+curve(v)))**(1/power)
    const point=seat ? form(u*scale,rim,v*scale) : form(u*scale,v*scale,rim)
    return point.multiply(new Vector3(w/2,h/2,d/2))
  })
  const piping=new TubeGeometry(new CatmullRomCurve3(path,true),64,loose||pillow ? .002 : .0028,4,true)
  const trim='#'+new Color(color).multiplyScalar(.73).getHexString()
  m.part(piping.rotateX(pitch),trim,x,y,z,tilt,-tilt)
  for(let i=start;i<m.colors.length;i+=3) {
    const bottom=Math.max(0,.5-(m.positions[i+1]-y)/h)
    const edge=Math.abs((m.positions[i]-x)/w)*2
    const back=seat ? Math.max(0,(z-m.positions[i+2])/d*2) : 0
    const tuck=!loose&&!seat ? valley(edge-.41,.12)*valley((m.positions[i+1]-y)/h+.07,.14) : 0
    // Darken the join where the cord meets the cloth, keeping the lip lit.
    const axis=seat?1:2
    const face=2*(m.positions[i+axis]-(seat?y:z))/(seat?h:d)
    const hem=i<trimStart && !loose && !pillow ? valley(face-.84,.105)*Math.min(1,edge**4+bottom**4+back**4) : 0
    const shade=Math.max(.16,1-.64*bottom**4-.39*Math.min(1,edge**8)-.62*back**4-.34*tuck-.23*hem)
    for(let k=0;k<3;k++) m.colors[i+k]*=shade
  }
}

// Stitch the arm along the crown. The curve eases upwards into the back.
export function sofaArm(m:Parts,color:string,x:number,y:number,w:number,h:number,d:number) {
  const g=new RoundedBoxGeometry(w,h,d,2,w*.36)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i)/d, top=.5+p.getY(i)/h
    const swell=1+.062*Math.sin(top*Math.PI)
    p.setXYZ(i,p.getX(i)*swell,p.getY(i)+top*(.074*(.5-z)**2-.018),p.getZ(i))
  }
  g.computeVertexNormals()
  m.use('linen')
  m.part(g,color,x,y,0)
  const seam=Array.from({length:9},(_,i)=>{
    const z=(i-4)*.11
    return new Vector3(0,h/2+.074*(.5-z)**2-.018,z*d)
  })
  m.part(new TubeGeometry(new CatmullRomCurve3(seam),12,.002,4), '#'+new Color(color).multiplyScalar(.64).getHexString(),x,y,0)
}

// One plain duvet with a rounded edge and soft folds along the drape.
export function bedding(m:Parts,main:string,light:string,base=.271,single=false,narrowBed=false) {
  const width=single?1:1.32, shift=base-.271
  m.use('linen','sheet')
  m.box(light,0,base+.113,0,width,.226,1.97,.065)
  // A welt at both edges of the mattress remains visible behind the cover.
  for(const y of [.036,.19]) m.box(light,0,base+y,0,width+.006,.009,1.978,.004)
  if(single) cushion(m,light,0,base+.299,-.718,.682,.163,.441)
  else if(narrowBed) cushion(m,light,0,.589,.713,.95,.19,.456)
  else for(const s of [-1,1]) cushion(m,light,s*.325,.593+s*.008,.718+s*.017,.632,.195,.454)
  const shape=new BoxGeometry(2,2,2,single?28:48,2,single?23:34)
  const p=shape.attributes.position
  const rim=new Map<number,Vector3>()
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),v=p.getY(i),s=p.getZ(i)
    const foot=Math.max(0,(-s-.82)/.18)
    const depth=-.262+s*.755+.034*foot*(1-foot)
    const a=Math.abs(u),t=Math.max(0,(a-.7)/.3)
    const wave=Math.sin(14*u+depth*5)+.36*Math.sin(34*u-depth*8)+.18*Math.cos(51*u+depth*12)
    const width=a<.7 ? u*.88 : Math.sign(u)*(.616+.112*Math.sin(t*Math.PI/2))
    // Bend down around the foot without adding both drops at the corners.
    const drop=.209*(t*t+foot**2.5*(1-.85*t*t))
    const hem=.009*Math.cos(4*s)*s**6+.006*Math.sin(depth*17+u*3)
    const pull=.032*valleyAtEdge(u,depth)
    const ripple=.011*wave+.004*Math.sin(31*depth+u*6)-pull
      +.014*Math.cos(4*u+depth*3)+.008*s**6*Math.sin(9*u)
      +.018*(1-a*a)*(1-s*s)
      +.024*Math.exp(-((s-.79)**2)/.032)*(1-.42*a)
      +.007*Math.sin(11*depth-6*u)*s*s
    p.setXYZ(i,width+t*t*(.015*Math.sin(depth*21+u*8)+.006*Math.cos(depth*38)),.553+v*(.064-.029*s**12)-drop+ripple+hem,
      depth-.023*foot+.014*s*(1-v*v)+.012*Math.sin(u*6)+.008*Math.sin(u*15))
    if(s===1 && v===0) rim.set(u,new Vector3().fromBufferAttribute(p,i))
  }
  shape.computeVertexNormals()
  if(single) shape.scale(-.755,1,-1)
  m.use('linen','duvet')
  m.part(shape,main,0,shift,0)
  // A self-fabric turned hem follows the same gathers as the upper panel.
  const hemLine=[...rim.values()].sort((a,b)=>a.x-b.x)
  if(single) for(const v of hemLine)v.set(-.755*v.x,v.y,-v.z)
  m.part(new TubeGeometry(new CatmullRomCurve3(hemLine),40,.006,5),main,0,shift,0)
  function valleyAtEdge(u:number,depth:number) {
    const diagonal=(depth+.22+.31*u+.08*Math.sin(u*4))/.067
    const fold=(depth-.02-.2*u)/.05
    return u*u*(Math.exp(-diagonal*diagonal)+.7*Math.exp(-fold*fold))
  }
}
