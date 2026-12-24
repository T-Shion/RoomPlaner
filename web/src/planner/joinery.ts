import {Color, CylinderGeometry} from 'three'
import {Parts} from './parts.ts'
import type {Fixture} from './types.ts'

// Local -Z faces the room. Keep the frame within the exact opening so doors
// and windows can still meet a corner, the floor or an adjacent opening.
export function fixtureMesh(f:Fixture) {
  const m=new Parts(),w=f.width,h=f.height,t=Math.min(.052,w/7,h/7)
  const inner=w-2*t,rise=h-2*t,sides=[-1,1]
  const shade=(v:number)=>'#'+new Color(f.color).multiplyScalar(v).getHexString()
  const reveal=shade(.45),trim=shade(.84)
  m.use(f.type==='door'?'wood':'paint')
  for(const s of sides) {
    m.box(f.color,s*(w-t)/2,h/2,0,t,h,.105)
    m.box(f.color,0,h/2+s*(h-t)/2,0,inner,t,.105)
    m.box(trim,s*(w-t)/2,h/2,-.056,t,h,.013,t*.055)
    m.box(trim,0,h/2+s*(h-t)/2,-.056,inner,t,.013,t*.055)
  }
  if(f.type==='door') {
    // Recessed slab with stiles, a reveal and two inset panels.
    m.box(reveal,0,h/2,0,inner,rise,.025)
    const a=inner-.16*t,b=rise-.16*t,stile=Math.min(.087,a*.18,b*.12)
    const panel=a-2*stile
    for(const s of sides) {
      m.box(f.color,s*(a-stile)/2,h/2,0,stile,b,.046,.003)
      m.box(f.color,0,h/2+s*(b-stile)/2,0,panel,stile,.046,.003)
    }
    const divider=h*.39,bottom=(h-b)/2+stile,top=h-bottom
    m.box(f.color,0,divider,0,panel,stile,.046,.002)
    for(const [lo,hi] of [[bottom,divider-stile/2],[divider+stile/2,top]]) {
      const pad=stile*.055,y=(hi+lo)/2
      m.box(trim,0,y,0,panel-pad*2,hi-lo-pad*2,.035,.003)
      for(const s of sides) {
        m.box(f.color,s*(panel/2-pad*2),y,0,pad*2,hi-lo-pad*2,.042,.001)
        m.box(f.color,0,y+s*((hi-lo)/2-pad*2),0,panel-6*pad,2*pad,.042,.001)
      }
    }
    m.use('metal')
    const x=a/2-stile*.65,y=Math.min(.96,h*.49),r=Math.min(.026,stile*.31)
    for(const s of sides) {
      const stem=(radius:number,length:number,z:number,c:string)=>
        m.part(new CylinderGeometry(radius,radius,length,24).rotateX(Math.PI/2),c,x,y,s*z)
      stem(r,.009,.027,'#675e54')
      stem(r*.92,.005,.032,'#c5b39a')
      stem(r*.4,.044,.055,'#b7a994')
      m.box('#c5b39a',x-1.9*r,y,s*.077,4.7*r,r*.71,.021,.005)
      m.part(new CylinderGeometry(t*.14,t*.14,t*1.78,12),'#8a8071',-inner/2,h*(.5+.32*s),-.026)
    }
  } else {
    m.box(f.color,0,t*.26,-.033,w,t*.52,.196,.004)
    m.box(trim,0,t*.105,-.096,w,t*.21,.05,.002)
    m.use('metal')
    // Two slightly offset sliding frames with narrow rubber seals and a catch.
    const rail=.48*t,half=inner/2+rail*.55
    for(const s of sides) {
      const cx=s*(inner-half)/2,cz=s*.016-.009
      for(const edge of sides) {
        const x=cx+edge*(half-rail)/2
        m.box(f.color,x,h/2,cz,rail,rise,.029,.002)
        m.box(f.color,cx,h/2+edge*(rise-rail)/2,cz,half-2*rail,rail,.029,.002)
        m.box('#5a6061',x-edge*rail*.53,h/2,cz,rail*.16,rise-2*rail,.012)
        m.box('#5a6061',cx,h/2+edge*(rise/2-1.035*rail),cz,half-2*rail,rail*.16,.012)
      }
      m.box('#a9a899',s*(inner/2+.18*t),h/2,-.063,t*.1,rise,.004)
      m.box('#999b98',0,t*.55,-.025+s*.033,inner,t*.11,.01)
    }
    m.box('#696d6a',0,h*.52,-.048,t*.46,t*1.74,.018,.004)
    m.part(new CylinderGeometry(t*.22,t*.22,.022,18).rotateX(Math.PI/2),'#b6b1a6',0,h*.52,-.06)
    m.box('#ddd7c9',t*.24,h*.52+t*.35,-.076,t*.22,t*1.17,.014,.003)
  }
  const mesh=m.mesh()
  mesh.castShadow=false
  mesh.userData.key=f.id
  return mesh
}
