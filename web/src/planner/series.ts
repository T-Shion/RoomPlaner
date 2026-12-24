import { CylinderGeometry, SphereGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { materials, profiles } from './catalog.ts'
import type { Parts } from './parts.ts'
import type { Style } from './types.ts'
import { cushion, sofaArm } from './upholstery.ts'
import { designBase, designFurniture, type DesignStyle } from './designs.ts'

type Series=Exclude<Style,'standard'>
function hasDesign(style:Series):style is DesignStyle {
  return style==='japandi'||style==='hotel'||style==='industrial'||style==='korean'
}
const sides=[-1,1]

// All pieces in a series use the same construction: steel sleds, solid oak,
// recessed bases or splayed ash. Dimensions here are in the unscaled model.
export function supports(m:Parts,style:Series,x:number,z:number,h:number,r:number,open=false) {
  if(hasDesign(style)) return designBase(m,style,x,z,h,r,open)
  const {metal,wood,body}=profiles[style]
  if(style==='minimal') {
    m.use('paint')
    if(open) {
      for(const s of sides) m.box(body,s*x*.88,h/2,0,r*1.85,h,z*2,.006)
    } else {
      m.box(wood,0,h*.22,0,1.68*x,h*.44,1.66*z,.008)
      m.box(body,0,h*.69,0,2*x,h*.62,2*z,.009)
    }
  } else if(style==='modern') {
    m.use('metal')
    const t=Math.min(.032,r)
    for(const s of sides) {
      for(const a of sides) m.box(metal,s*x,h*.5,a*z,t,h,t,.003)
      for(const y of [t/2,h-t/2]) m.box(metal,s*x,y,0,t,t,2*z-t,.002)
    }
  } else {
    m.use('wood')
    for(const a of sides) for(const b of sides) {
      if(style==='natural') {
        m.box(wood,a*x,h/2,b*z,2*r,h,2*r,.009)
      } else {
        const leg=new CylinderGeometry(r*1.07,r*.54,h,14)
        const p=leg.attributes.position
        // Shear the post so both ends stay parallel to the floor.
        for(let i=0;i<p.count;i++) {
          const offset=(h/2-p.getY(i))*.135
          p.setX(i,p.getX(i)+a*offset)
          p.setZ(i,p.getZ(i)+b*offset)
        }
        leg.computeVertexNormals()
        m.part(leg,wood,a*x,h/2,b*z)
      }
    }
    if(open && style==='natural') for(const s of sides)
      m.box(wood,x*s,h*.32,0,r*1.3,r*1.3,z*2,.006)
  }
}

// Build the upholstered body around the frame, including the exposed wooden
// arms, instead of scaling a single sofa down for an armchair.
function lounge(m:Parts,style:Series,solo:boolean) {
  const {wood,accent,light,metal,fabric}=profiles[style]
  const minimalist=style==='minimal',steel=style==='modern',oak=style==='natural'
  const w=solo?.81:1.85,arm=oak?.066:steel?.094:minimalist?.155:.118
  const base=minimalist?.068:oak?.172:.148,inside=w-2*arm
  supports(m,style,w/2-.1,.31,base,.032)
  m.use(steel?'metal':minimalist?'linen':'wood')
  m.box(steel?metal:minimalist?fabric:wood,0,base+.024,0,w-.025,.058,.796,.015)
  m.use('linen')
  m.box(fabric,0,(.31+base)/2,0,w-.055,.32-base,.787,.03)
  m.box(fabric,0,.51,-.327,w-.082,.49,.152,.046)
  for(const s of sides) {
    const x=(w-arm)*s/2
    if(oak) {
      m.use('wood')
      for(const z of [-.34,.34]) m.box(wood,x,.387,z,.052,.42,.069,.01)
      m.box(wood,x,.602,0,arm,.048,.801,.014)
      for(let i=-3;i<=3;i++) m.box(wood,x,.397,i*.081,.027,.37,.035,.006)
    } else {
      m.use('linen')
      if(steel)m.part(new RoundedBoxGeometry(arm,.428,.824,3,.015),fabric,x,.406,0)
      else sofaArm(m,fabric,x,.406,arm,.428,.824)
    }
  }
  const count=solo||minimalist?1:2
  for(let i=0;i<count;i++) {
    const span=inside/count,x=(i-(count-1)/2)*span
    if(minimalist || steel) {
      m.use('linen')
      const radius=steel?.023:.049
      m.use('linen','seat')
      m.part(new RoundedBoxGeometry(span-.004,.154,.676,3,radius),fabric,x,.381,.076)
      m.use('linen','back')
      m.part(new RoundedBoxGeometry(span-.006,.422,.18,3,radius).rotateX(-.108),fabric,x,.636,-.192)
    } else {
      cushion(m,fabric,x,.384,.082,span-.004,.169,.671)
      cushion(m,fabric,x,.638,-.182,span-.004,.429,.216)
    }
  }
  if(!minimalist) {
    const offset=inside*.5-.215
    if(steel) {
      for(const s of sides) m.part(new CylinderGeometry(.078,.078,.418,24).rotateX(Math.PI/2),
        fabric,s*(inside/2-.083),.537,.109)
    } else {
      cushion(m,oak?accent:light,-offset,.609,.037,.338,.34,.19,.22)
      if(!solo) cushion(m,oak?light:accent,offset,.631,.012,.394,.38,.18,-.165)
    }
  }
}

function diningChair(m:Parts,style:Series) {
  const {wood,body,metal,fabric}=profiles[style]
  supports(m,style,.17,.162,.409,.026,true)
  m.use(style==='modern'?'metal':style==='minimal'?'paint':'wood')
  m.box(style==='modern'?metal:body,0,.402,0,.45,.04,.428,.014)
  switch(style) {
    case 'modern':
    case 'minimal': {
      const open=style==='modern'
      if(open)for(const s of sides)
        m.part(new CylinderGeometry(.012,.015,.314,14).rotateX(-.072),metal,s*.176,.555,-.168)
      const shell=new RoundedBoxGeometry(.468,open?.26:.426,open?.079:.046,4,open?.038:.022)
      const p=shell.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)/.234,y=p.getY(i)
        const rise=open?1:(y+.214)/.428
        p.setXYZ(i,p.getX(i)*(1-.055*rise),y-.027*u*u*rise,
          p.getZ(i)+(.084*u*u-.052*rise)*rise)
      }
      shell.computeVertexNormals()
      m.use(open?'linen':'paint','back')
      m.part(shell,open?fabric:body,0,open?.722:.609,-.182)
      break
    }
    case 'natural':
      for(const s of sides) m.box(wood,s*.196,.604,-.194,.043,.45,.047,.008)
      for(const y of [.622,.746]) m.box(body,0,y,-.197,.384,.086,.03,.008)
      break
    case 'nordic': {
      for(const s of sides)
        m.part(new CylinderGeometry(.017,.024,.368,14).rotateX(-.147),wood,s*.16,.566,-.193)
      const shell=new RoundedBoxGeometry(.482,.194,.046,6,.021)
      const p=shell.attributes.position
      for(let i=0;i<p.count;i++) {
        const u=p.getX(i)/.241
        p.setZ(i,p.getZ(i)+.105*u*u)
        p.setY(i,p.getY(i)-.032*u*u)
      }
      shell.computeVertexNormals()
      m.part(shell,body,0,.761,-.25)
      break
    }
  }
  if(style==='nordic' || style==='natural') cushion(m,fabric,0,.443,.024,.438,.066,.392)
  else {
    m.use('linen')
    cushion(m,fabric,0,.448,.022,.444,.068,.388)
  }
}

function bookcase(m:Parts,style:Series) {
  const {metal,wood,body,accent,light}=profiles[style]
  const slender=style==='modern',open=slender||style==='nordic'
  if(open) {
    m.use(slender?'metal':'wood')
    for(const a of sides) for(const b of sides)
      m.box(slender?metal:wood,a*.406,.9,b*.16,.034,1.8,.034,.005)
  } else {
    m.use(style==='minimal'?'paint':'wood')
    m.box(wood,0,.9,-.18,.85,1.79,.026)
    for(const s of sides) m.box(body,s*.422,.9,0,.036,1.8,.39,.003)
  }
  const rows=slender?5:4
  for(let i=0;i<=rows;i++) {
    const y=.087+1.695*i/rows
    m.use(style==='minimal'?'paint':'wood')
    m.box(body,0,y,0,open?.88:.81,.032,.384,.005)
    if(i===rows) break
    if(style==='minimal') m.box(body,0,y+.21,0,.03,.414,.37)
    if(style==='nordic' && i===0) {
      for(const s of sides) m.box(light,s*.19,y+.211,0,.373,.39,.33,.012)
    } else {
      for(let j=0;j<6;j++) {
        const h=.203+.065*Math.sin(j*2+i*.3)
        m.use('paint')
        m.box([light,wood,accent,metal][(i+j)%4],(i%2?1:-1)*(.32-j*.043),y+.016+h/2,.031,.04,h,.2,.003)
      }
    }
  }
}

export function styledFurniture(m:Parts,id:string,style:Series) {
  if(hasDesign(style)) return designFurniture(m,id,style)
  const {main,wood,metal,accent,light}=materials(id,style)
  switch(id) {
    case 'sofa':
    case 'armchair':
      lounge(m,style,id==='armchair')
      break
    case 'chair':
      diningChair(m,style)
      break
    case 'table':
    case 'low': {
      const low=id==='low',w=low?1.05:1.35,d=low?.58:.78,h=low?.4:.74
      const t=style==='natural'?.067:style==='nordic'?.041:.031
      if(style==='nordic') supports(m,style,w*.29,d*.25,h-t+.003,.038,true)
      else supports(m,style,w*.36,d*.31,h-t,.042,true)
      m.use(style==='minimal'?'paint':'wood','top')
      if(style==='nordic') {
        m.part(new CylinderGeometry(.5,.467,t,56).scale(w,1,d),main,0,h-t/2,0)
      } else m.box(main,0,h-t/2,0,w,t,d,style==='natural'?.018:.006)
      m.use('wood')
      if(style==='natural') m.box(wood,0,h*.31,0,w*.75,.043,.05,.009)
      break
    }
    case 'shelf':
      bookcase(m,style)
      break
    case 'rug': {
      m.use('carpet')
      if(style==='minimal') {
        m.box(main,0,.007,0,2.26,.014,1.55,.006)
      } else if(style==='nordic') {
        m.part(new CylinderGeometry(1,1,.014,64).scale(1.13,1,.775),main,0,.007,0)
        for(let i=-3;i<=3;i++) for(const s of sides) {
          const piece=new RoundedBoxGeometry(.186,.0018,.022,1,.0008).rotateY(s*.64)
          m.part(piece,i%2?wood:profiles.nordic.fabric,i*.294+s*.072,.014,0)
        }
      } else {
        m.box(main,0,.007,0,2.20,.014,1.55,.006)
        if(style==='modern') {
          for(const s of sides) {
            m.box(metal,s*1.019,.014,0,.018,.001,1.42)
            m.box(metal,0,.014,.701*s,2.02,.001,.018)
          }
        } else for(const s of sides) {
          m.box(wood,s*1.03,.014,0,.042,.001,1.54)
          for(let i=0;i<52;i++) m.box(light,s*1.115,.004,i*.029-.74,.063,.008,.017)
        }
      }
      break
    }
    case 'tv': {
      m.use(style==='natural'||style==='nordic'?'wood':'paint')
      m.box(style==='natural'||style==='nordic'?wood:main,0,.413,0,1.12,.615,.058,.012)
      m.use('glass')
      m.box('#182128',0,.413,.03,1.086,.58,.006)
      m.use('metal')
      if(style==='minimal') {
        m.box(light,0,.06,0,.37,.12,.048)
        m.box(light,0,.009,0,.51,.018,.232,.007)
      } else {
        const span=style==='nordic'?.259:style==='modern'?.412:.353
        for(const s of sides) {
          m.box(metal,span*s,.061,0,.029,.123,.041)
          m.box(style==='natural'?wood:metal,span*s,.012,0,.039,.024,.23,.006)
        }
      }
      break
    }
    case 'lamp': {
      const nordic=style==='nordic',plain=style==='minimal'
      const top=plain?1.32:1.36
      const radius=nordic?.245:plain?.192:.213
      m.use('metal')
      m.part(new CylinderGeometry(.162,.174,.034,36),metal,0,.017,0)
      if(style==='natural') {
        m.use('wood')
        for(let i=0;i<3;i++) {
          const rod=new CylinderGeometry(.016,.022,1.255,14)
          const p=rod.attributes.position
          for(let j=0;j<p.count;j++) p.setX(j,p.getX(j)+(.628-p.getY(j))*.112)
          rod.computeVertexNormals()
          m.part(rod,wood,0,.65,0,0,i*Math.PI*2/3)
        }
      } else {
        m.use(nordic?'wood':'metal')
        m.part(new CylinderGeometry(.012,nordic?.03:.014,1.25,20),nordic?wood:metal,0,.644,0)
      }
      m.use('metal')
      m.part(new CylinderGeometry(.028,.031,.125,20),plain?metal:accent,0,1.188,0)
      const first=m.colors.length
      m.use('shade')
      if(plain) m.part(new SphereGeometry(radius,36,22),main,0,top,0)
      else {
        const head=nordic?.056:style==='natural'?.16:radius
        m.part(new CylinderGeometry(head,radius,.317,48),nordic?accent:main,0,top,0)
      }
      const mesh=m.mesh()
      mesh.userData.shadeStart=first
      return mesh
    }
    default: return undefined
  }
  return m.mesh()
}
