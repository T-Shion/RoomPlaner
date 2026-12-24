import { CylinderGeometry, LatheGeometry, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three'
import type { Parts } from './parts.ts'
import type { Style } from './types.ts'

// Five stems of a small indoor ficus. Leaves grow along their local Y direction.
// The slight curl, central vein and variation in age prevent a flat green silhouette.
export function indoorTree(m:Parts,leafColor:string,potColor:string,style:Style) {
  m.use('ceramic')
  const profile=style==='minimal'?[[0,0],[.16,0],[.16,.304],[.145,.304],[.145,.275],[0,.275]]:
    style==='modern'?[[0,0],[.122,0],[.125,.034],[.168,.29],[.159,.339],[.143,.339],[.14,.275],[0,.275]]:
    style==='nordic'?[[0,0],[.093,0],[.093,.042],[.149,.081],[.172,.151],[.171,.222],[.152,.301],[.142,.301],[.14,.275],[0,.275]]:
    style==='japandi'?[[0,0],[.093,0],[.095,.05],[.184,.18],[.155,.31],[.146,.31],[.14,.274],[0,.274]]:
    style==='korean'?[[0,0],[.104,0],[.16,.04],[.19,.117],[.18,.215],[.131,.291],[.127,.307],[.116,.29],[0,.274]]:
    style==='hotel'?[[0,0],[.115,0],[.13,.04],[.154,.32],[.142,.32],[.14,.29],[0,.274]]:
    style==='industrial'?[[0,0],[.142,0],[.142,.301],[.151,.303],[.15,.32],[.131,.32],[0,.274]]:
    [[0,0],[.121,0],[.122,.018],[.134,.026],[.158,.29],[.16,.315],[.157,.322],[.146,.322],[.144,.305],[.142,.275],[0,.275]]
  m.part(new LatheGeometry(profile.map(([x,y])=>new Vector2(x,y)),64),potColor,0,0,0)
  if(style==='hotel'||style==='industrial') {
    m.use('metal')
    m.part(new CylinderGeometry(.156,.156,.016,48),style==='hotel'?'#c6a060':'#575857',0,.299,0)
  }
  if(style==='natural') {
    m.use('wood')
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/12
      m.part(new CylinderGeometry(.018,.017,.281,8),potColor,.147*Math.cos(a),.158,.147*Math.sin(a))
    }
  }
  m.use('paint')
  m.part(new CylinderGeometry(.14,.14,.009,48),'#463229',0,.283,0)
  for(let i=0;i<82;i++) {
    const a=i*2.4,r=.129*Math.sqrt(i/82)
    m.part(new SphereGeometry(.007+.004*Math.sin(i*11),5,3).scale(1.29,.52,1),
      ['#50382a','#39291c','#75523a'][i%3],r*Math.sin(a),.288,r*Math.cos(a))
  }
  function stem(from:Vector3,to:Vector3,r:number) {
    const delta=to.clone().sub(from)
    const rod=new CylinderGeometry(r*.72,r,delta.length(),7)
    rod.rotateZ(-Math.atan2(Math.hypot(delta.x,delta.z),delta.y))
    rod.rotateY(Math.atan2(-delta.z,delta.x))
    const mid=from.clone().lerp(to,.5)
    m.part(rod,'#67543a',mid.x,mid.y,mid.z)
  }
  for(let branch=0;branch<5;branch++) {
    const theta=branch*2.4,side=branch===0 ? 0 : .13
    const origin=new Vector3(.04*Math.cos(theta),.282,-.04*Math.sin(theta))
    const tip=new Vector3(side*Math.cos(theta),1.186-.11*branch,-side*Math.sin(theta))
    const elbow=origin.clone().lerp(tip,.52)
    elbow.x+=Math.sin(theta+.5)*.043
    m.use('wood')
    stem(origin,elbow,.011)
    stem(elbow,tip,.007)
    for(let i=0;i<11;i++) {
      const angle=theta+i*2.4
      const root=elbow.clone().lerp(tip,i/10)
      const length=.137+.023*Math.cos(7*i+branch)
      const tilt=i===10 ? .46 : 1.32+.31*Math.sin(angle*1.62)
      const start=root.clone().add(new Vector3(.048*Math.cos(angle),.046,-.048*Math.sin(angle)))
      m.use('wood')
      stem(root,start,.0025)
      // Align both sides of the folded leaf with the midrib at u=0.
      // A multiple of four avoids narrow faces straddling that crease.
      const shape=new SphereGeometry(1,12,10)
      const p=shape.attributes.position
      for(let j=0;j<p.count;j++) {
        const u=p.getX(j),v=p.getY(j),s=p.getZ(j)
        const t=(v+1)/2
        const dip=.029*t*t-.015*Math.sin(t*Math.PI)
        p.setXYZ(j,dip+s*.0018-.013*Math.abs(u),t*length,-u*.038*(1-v*.42))
      }
      shape.computeVertexNormals()
      const first=m.colors.length
      m.use('leaf')
      m.part(shape,leafColor,start.x,start.y,start.z,-tilt,angle)
      for(let k=first;k<m.colors.length;k+=3) {
        const offset=Math.abs((m.positions[k]-start.x)*Math.sin(angle)+(m.positions[k+2]-start.z)*Math.cos(angle))
        const value=.45+.18*Math.cos(angle*3)+.26*i/10+.24*Math.exp(-offset*170)
        m.colors[k]*=value*1.12
        m.colors[k+1]*=value
        m.colors[k+2]*=value*.78
      }
    }
  }
}

// Small, closed blades keep both faces visible in the existing leaf material.
export function plantCrown(m:Parts,id:string,leaf:string,wood:string){
  const palm=id==="K05",olive=id==="K04",split=id==="K01",pachira=id==="K02"
  const pot=new Vector3(0,.279,0)
  function stem(a:Vector3,b:Vector3,r:number) {
    const v=b.clone().sub(a),mid=a.clone().lerp(b,.5)
    const g=new CylinderGeometry(r*.66,r,v.length(),6)
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),v.normalize()))
    m.part(g,palm||split?"#647342":wood,mid.x,mid.y,mid.z)
  }
  function blade(origin:Vector3,angle:number,reach:number,rise:number,arch:number,width:number,i:number){
    const g=new SphereGeometry(1,split?12:6,split?24:olive?5:7)
    const p=g.attributes.position
    for(let j=0;j<p.count;j++){
      const u=p.getX(j),v=p.getZ(j),t=(p.getY(j)+1)/2
      const notch=split?Math.max(0,Math.cos(32*t+u*2))**5:0
      const w=width*u*(1-.61*notch)*(1.35-.68*t)
      const y=t*rise+arch*4*t*(1-t)+.24*Math.abs(w)+.006*v
      p.setXYZ(j,reach*t,y,w+.013*Math.sin(i+5*t)*t)
    }
    g.computeVertexNormals()
    m.part(g.rotateY(-angle),i%5===0?"#81935c":i%3===0?"#475e40":leaf,origin.x,origin.y,origin.z)
  }
  const count=palm?9:olive?14:split?11:pachira?14:18
  const trunk=new Vector3(.034,1.17,0)
  if(pachira||olive)stem(pot,trunk,pachira?.047:.025)
  for(let i=0;i<count;i++){
    const a=i*2.4,level=i/count
    const at=(r:number,y:number)=>new Vector3(r*Math.cos(a),y,-r*Math.sin(a))
    if(palm){
      const height=.86+.58*level,span=.46-.29*level
      const point=(t:number)=>at(t*span,.28+t*(height-.28)+.22*Math.sin(t*Math.PI))
      let last=pot
      for(let j=1;j<=12;j++){
        const tip=point(j/12)
        stem(last,tip,.008-.0004*j)
        last=tip
        if(j>=4)for(const sign of [-1,1]){
          const len=.302-.012*j
          blade(tip,-a+sign*(1.24-.055*j),len,-.102,.051,.035,j+i)
        }
      }
    }else if(olive||pachira||split){
      const head=at(.13+.132*(1-level)+.04*Math.sin(i*11),.61+.68*level)
      const root=split?pot:pot.clone().lerp(trunk,.15+.79*level)
      stem(root,head,olive?.009:.013)
      if(olive){
        for(let j=0;j<9;j++){
          const tip=root.clone().lerp(head,.35+.081*j)
          blade(tip,-a+(j%2?1:-1)*.97,.147,.089,.036,.036,i+j)
        }
      }else if(pachira){
        for(let j=0;j<6;j++)blade(head,-a+j*Math.PI/3,.231,-.066+.051*Math.cos(j),.085,.069,i+j)
      }else blade(head,-a,.291,-.13+.095*Math.sin(i),.048,.157,i)
    }else{
      const sword=id==="K08",spread=sword?.125:.191
      blade(at(.095*(1-level),.28),-a,spread*(1-level),sword?.39+.42*level:.077+.214*level,sword?-.034:-.017,sword?.047:.052,i)
    }
  }
}

