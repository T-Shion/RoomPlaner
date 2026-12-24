import {
  BoxGeometry, CylinderGeometry, LatheGeometry, Quaternion, Shape, ShapeGeometry, SphereGeometry,
  TorusGeometry, TorusKnotGeometry, Vector2, Vector3
} from 'three'
import { materials, profiles } from './catalog.ts'
import type { Parts } from './parts.ts'
import type { Style } from './types.ts'
import { everyday } from './everyday.ts'
import { cushion } from './upholstery.ts'

function pottery(m:Parts,color:string,x:number,z:number,y:number,outline:number[][]) {
  m.use('ceramic')
  m.part(new LatheGeometry(outline.map(([r,h])=>new Vector2(r,h)),32),color,x,y,z)
}

// Branches grow from inside an open vessel. Fixed angles keep the silhouette
// identical in the catalog, the room and the history.
function arrangement(m:Parts,style:Style,dried:boolean) {
  const {main,wood}=materials(dried?'pampas':'branches',style)
  const {leaf}=profiles[style]
  const bottle=style==='industrial'||style==='modern'
  const round=style==='korean'||style==='nordic'
  const stemColor=dried?'#a2764e':wood
  pottery(m,main,0,0,0,bottle?
    [[0,0],[.069,0],[.069,.142],[.064,.157],[.031,.2],[.031,.24],[.026,.24],[.026,.212],[0,.2]]:
    round?[[0,0],[.048,0],[.078,.04],[.098,.088],[.094,.142],[.059,.184],[.033,.19],[.033,.225],[.027,.225],[.027,.19],[0,.18]]:
    [[0,0],[.054,0],[.076,.037],[.087,.113],[.085,.145],[.072,.17],[.038,.193],[.034,.219],[.028,.219],[.028,.19],[0,.187]])
  if(style==='hotel'||style==='japandi') {
    m.use(style==='hotel'?'metal':'wood')
    m.part(new TorusGeometry(.035,.003,6,32).rotateX(Math.PI/2),style==='hotel'?profiles.hotel.metal:wood,0,.211,0)
  }
  function stem(a:Vector3,b:Vector3) {
    const v=b.clone().sub(a)
    const turn=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),v.clone().normalize())
    const mid=a.clone().lerp(b,.5)
    m.use('wood')
    m.part(new CylinderGeometry(.0013,.0024,v.length(),6).applyQuaternion(turn),stemColor,mid.x,mid.y,mid.z)
  }
  for(let i=0;i<(dried?9:5);i++) {
    const a=2.4*i,r=i===0?.015:dried?.083:.119
    const root=new Vector3(.014*Math.cos(a),.201,.014*Math.sin(a))
    const end=new Vector3(r*Math.cos(a),.509-.019*i,r*Math.sin(a))
    stem(root,end)
    if(dried) {
      m.use('linen')
      const fill=['#ecd5aa','#dbb983','#b3956f'][i%3]
      for(let j=-2;j<=2;j++) {
        const plume=new SphereGeometry(1,7,6).scale(.009,.064,.008)
        m.part(plume,fill,end.x+j*.006,end.y-.005*Math.abs(j),end.z,-j*.145-.29*Math.cos(a),a)
      }
    } else {
      for(let j=0;j<7;j++) {
        const p=root.clone().lerp(end,.38+j*.1)
        const angle=j*2.4+a
        const dx=Math.cos(angle),dz=-Math.sin(angle)
        const tip=p.clone().add(new Vector3(dx*.026,.017,dz*.026))
        stem(p,tip)
        m.use('leaf')
        const blade=new SphereGeometry(1,9,6).scale(.029,.002,.012)
        m.part(blade,j%4===0?'#819067':leaf,tip.x+.021*dx,tip.y+.018,tip.z+.021*dz,.714,angle)
      }
    }
  }
}

// Flat pigment shapes sit just above the print, behind the raised frame.
function artwork(m:Parts,style:Style,wide:boolean) {
  const {wood,light,metal,accent,leaf,body,fabric}=profiles[style]
  const w=wide?.92:.52,h=wide?.62:.71
  const brass=style==='hotel'||style==='industrial'
  m.use('paint')
  m.box(light,0,h/2,0,w-.021,h-.021,.018)
  m.use(brass?'metal':'wood')
  for(const s of [-1,1]) {
    m.box(brass?metal:wood,s*(w/2-.01),h/2,0,.02,h,.04,.003)
    m.box(brass?metal:wood,0,h/2+s*(h/2-.01),0,w-.04,.02,.04,.003)
  }
  m.use('paint')
  function disc(color:string,x:number,y:number,r:number,z:number) {
    m.part(new CylinderGeometry(r,r,.0007,48).rotateX(Math.PI/2),color,x,y,z)
  }
  if(wide) {
    m.box(style==='hotel'?fabric:'#e9dfcd',0,.31,.01,.8,.5,.002)
    disc(accent,.162,.424,.086,.012)
    for(let j=0;j<4;j++) {
      const shape=new Shape()
      shape.moveTo(-.4,.06)
      for(let i=0;i<=48;i++) {
        const t=i/48
        shape.lineTo(t*.8-.4,.327-.068*j+.059*Math.sin(t*7+2.1*j)+.021*Math.cos(t*19+j))
      }
      shape.lineTo(.4,.06)
      shape.closePath()
      m.part(new ShapeGeometry(shape),[body,'#99a393',leaf,'#384f48'][j],0,0,.013+j*.0013)
    }
  } else {
    const paint=materials('poster',style).main
    disc(paint,-.057,.383,.147,.011)
    m.box(paint,-.057,.259,.011,.294,.249,.001)
    disc(light,-.057,.383,.084,.013)
    m.box(light,-.057,.258,.013,.168,.253,.001)
    disc(wood,.111,.544,.066,.015)
    for(let j=0;j<5;j++) {
      const r=.082+j*.014
      m.part(new TorusGeometry(r,.003,5,34,Math.PI),leaf,.068,.269,.014)
      for(const s of [-1,1]) m.box(leaf,.068+r*s,.198,.014,.006,.143,.003)
    }
  }
}

function clock(m:Parts,style:Style) {
  const {wood,metal,light,accent}=profiles[style]
  m.use('wood')
  m.part(new CylinderGeometry(.179,.179,.04,56).rotateX(Math.PI/2),wood,0,.18,0)
  m.use('paint')
  m.part(new CylinderGeometry(.16,.16,.003,56).rotateX(Math.PI/2),light,0,.18,.021)
  m.use('metal')
  const ink=style==='hotel'?'#413633':metal
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    m.part(new BoxGeometry(.006,i%3?.014:.026,.003),ink,-.137*Math.sin(a),.18+.137*Math.cos(a),.024,a)
  }
  for(const [a,len] of [[.96,.087],[-1.08,.122]])
    m.part(new BoxGeometry(.01,len,.004),ink,-len*.5*Math.sin(a),.18+len*.5*Math.cos(a),.027,a)
  m.part(new SphereGeometry(.012,12,8),accent,0,.18,.031)
}

export function decoration(m:Parts,id:string,style:Style) {
  const {main,wood,metal,accent,light}=materials(id,style)
  const {fabric,body}=profiles[style]
  switch(id) {
    case 'poster': case 'landscape': artwork(m,style,id==='landscape'); break
    case 'clock': clock(m,style); break
    case 'branches': case 'pampas': arrangement(m,style,id==='pampas'); break
    case 'cushion':
      cushion(m,main,0,.21,0,.43,.42,.18,.081)
      break
    case 'knot':
      m.use('wood')
      m.box(wood,0,.012,0,.16,.024,.111,.006)
      m.use(style==='hotel'||style==='industrial'?'metal':'ceramic')
      m.part(new TorusKnotGeometry(.062,.022,108,10,2,3).rotateZ(.41),main,0,.121,0)
      break
    case 'arch':
      m.use('ceramic')
      for(let i=0;i<3;i++) {
        const r=.042+.03*i,color=[wood,main,light][i]
        m.part(new TorusGeometry(r,.013,10,44,Math.PI).scale(1,1,2.6),color,0,.124,0)
        for(const s of [-1,1]) m.part(new CylinderGeometry(.013,.013,.124,12).scale(1,1,2.6),color,s*r,.062,0)
      }
      break
    case 'books':
      for(let i=0;i<3;i++) {
        const w=.278-i*.023,d=.202-i*.014,a=[.09,-.058,.18][i],color=[main,wood,light][i]
        const y=.015+i*.03
        m.use('paint')
        m.part(new BoxGeometry(w-.009,.024,d-.008),'#eee2ce',0,y,0,0,a)
        m.use('linen')
        for(const s of [-1,1]) m.part(new BoxGeometry(w,.003,d),color,0,y+.0135*s,0,0,a)
        m.part(new BoxGeometry(w,.03,.006),color,Math.sin(a)*d/2,y,Math.cos(a)*d/2,0,a)
        for(const x of [-w*.38,w*.38]) m.part(new BoxGeometry(.005,.027,.002),
          accent,x*Math.cos(a)+(d/2+.004)*Math.sin(a),y,(d/2+.004)*Math.cos(a)-x*Math.sin(a),0,a)
      }
      break
    case 'coffee':
      m.use('wood')
      m.box(main,0,.009,0,.37,.018,.239,.008)
      for(const s of [-1,1]) {
        m.box(wood,0,.018,s*.114,.365,.021,.01,.003)
        m.box(wood,s*.179,.018,0,.012,.021,.224,.003)
        const x=s*.084,c=s===1?light:accent
        pottery(m,c,x,0,.018,[[0,0],[.072,0],[.074,.01],[.04,.006],[.029,.009],[.032,.026],[.044,.082],[.039,.082],[.037,.07],[0,.07]])
        m.part(new TorusGeometry(.019,.005,7,22),c,x+s*.046,.073,0)
        m.part(new CylinderGeometry(.038,.038,.002,32),'#593628',x,.09,0)
      }
      break
    case 'candle':
      m.use('metal')
      m.part(new CylinderGeometry(.125,.118,.012,40).scale(1,1,.78),metal,0,.006,0)
      for(const [x,z,h,r,c] of [[-.045,-.007,.158,.041,main],[.041,-.023,.107,.034,light],[.024,.044,.061,.029,body]] as const) {
        m.use('paint')
        m.part(new CylinderGeometry(r,r,h,24),c,x,.012+h/2,z)
        m.part(new CylinderGeometry(.0015,.002,.012,7),wood,x,.018+h,z)
      }
      break
    case 'basket':
      m.use('wood')
      m.part(new CylinderGeometry(.192,.155,.268,32,1,true),wood,0,.134,0)
      for(let j=0;j<16;j++) m.part(new TorusGeometry(.157+j*.00242,.01,6,32).rotateX(Math.PI/2),j%3?main:wood,0,.01+.017*j,0)
      for(let j=0;j<24;j++) {
        const a=j*Math.PI/12
        m.part(new CylinderGeometry(.006,.006,.269,5),main,.179*Math.cos(a),.137,.179*Math.sin(a),-.137,-a)
      }
      for(const s of [-1,1]) m.part(new TorusGeometry(.064,.009,6,22,Math.PI).rotateY(Math.PI/2),main,s*.183,.257,0)
      m.use('linen')
      for(const s of [-1,1]) m.part(new CylinderGeometry(.076,.076,.26,24),s>0?fabric:light,s*.073,.22,0,s*.13)
      break
    default: everyday(m,id,style)
  }
  return m.mesh()
}
