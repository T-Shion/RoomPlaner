import { CylinderGeometry, SphereGeometry, TorusGeometry, Vector2, LatheGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { materials, profiles } from './catalog.ts'
import { cushion } from './upholstery.ts'
import type { Parts } from './parts.ts'

export type DesignStyle='japandi'|'hotel'|'industrial'|'korean'
const sides=[-1,1]

// One support family per style, scaled for seating, tables and storage.
export function designBase(m:Parts,style:DesignStyle,x:number,z:number,h:number,r:number,open:boolean) {
  const {wood,metal,body}=profiles[style]
  if(style==='japandi') {
    m.use('wood')
    for(const s of sides) {
      m.box(wood,s*x*.87,h/2,0,r*2.55,h,z*2,.004)
      m.box(body,s*x*.87,h*.12,0,r*3.25,h*.24,z*2+.035,.004)
    }
    m.box(wood,0,h*.62,0,x*1.75,Math.min(h*.32,.075),.052)
  } else if(style==='industrial') {
    m.use('metal')
    const t=Math.min(.038,r*1.24)
    for(const s of sides) {
      for(const a of sides) {
        m.box(metal,s*x,h/2,a*z,t,h,t,.003)
        m.box(metal,s*x,.009,a*z,t+.011,.018,t+.011,.003)
      }
      if(open) {
        for(const a of sides) m.part(new CylinderGeometry(.011,.011,Math.hypot(2*z,h),8)
          .rotateX(a*Math.atan2(z*2,h)),metal,s*x+a*.009,h/2,0)
      } else m.box(metal,x*s,h*.66,0,t,.022,2*z)
    }
    m.box(metal,0,h*.81,-z,2*x,.028,t)
  } else if(style==='hotel') {
    m.use('metal')
    if(open) {
      for(const s of sides) {
        for(const a of sides) m.part(new CylinderGeometry(r,r*.48,h,16),metal,s*x,h/2,z*a)
        m.box(metal,s*x,h*.17,0,r*.85,.022,z*2)
      }
    } else {
      m.box(metal,0,h*.12,0,1.95*x,h*.24,z*1.93,.006)
      m.use('wood')
      m.box(wood,0,h*.62,0,1.93*x,h*.76,z*1.9,.012)
    }
  } else {
    m.use('paint')
    const radius=Math.min(r*(open?1.72:2.2),x*.45,z*.48)
    for(const s of sides) for(const a of sides)
      m.part(new CylinderGeometry(radius,radius*.93,h,22),body,x*s*.86,h/2,z*a*.86)
  }
}

function seating(m:Parts,style:DesignStyle,solo:boolean) {
  const {wood,body,metal,fabric,accent,light}=profiles[style]
  const w=solo?.81:1.85
  if(style==='korean') {
    // Overlapping rounded lobes form a cloud back and arms.
    m.use('linen')
    m.box(fabric,0,.194,0,w-.065,.388,.79,.156)
    const n=solo?3:6, span=(w-.16)/n
    for(let i=0;i<n;i++) {
      const x=span*(i-(n-1)/2)
      m.part(new SphereGeometry(1,24,16).scale(span*.69,.312-.07*(x/w)**2,.163),
        fabric,x,.535-.15*(x/w)**2,-.256)
    }
    for(const s of sides) m.part(new SphereGeometry(1,24,14).scale(.124,.217,.38),fabric,s*(w/2-.124),.39,0)
    m.part(new RoundedBoxGeometry(w-.33,.2,.632,5,.098),fabric,0,.349,.079)
    cushion(m,accent,(w/2-.335),.572,.01,.32,.32,.17,-.27)
    return
  }
  const zen=style==='japandi',luxe=style==='hotel'
  const leg=zen?.12:luxe?.087:.173
  designBase(m,style,w/2-.089,.308,leg,.032,false)
  m.use(luxe?'linen':zen?'wood':'metal')
  m.box(luxe?fabric:zen?wood:metal,0,leg+.07,0,w,.14,.807,.02)
  const inner=w-(zen?.15:luxe?.218:.098)
  if(zen) {
    for(let i=0;i<5;i++) m.box(body,0,.252+.095*i,-.356,w-.02,.073,.049,.007)
    for(const s of sides) {
      const x=s*(w/2-.044)
      m.box(wood,x,.34,0,.048,.285,.732,.008)
      m.box(body,x,.492,0,.088,.041,.8,.009)
      m.box(wood,x,.413,-.366,.062,.484,.069,.006)
    }
  } else if(luxe) {
    m.use('metal')
    m.box(metal,0,.16,0,w+.004,.015,.81,.005)
    m.use('linen')
    const n=solo?6:13
    for(let i=0;i<n;i++) m.part(new RoundedBoxGeometry(w/n-.003,.667,.192,3,.053),
      fabric,w*((i+.5)/n-.5),.517,-.309)
    for(const s of sides) {
      const x=s*(w/2-.059)
      m.box(fabric,x,.407,.035,.118,.467,.73,.04)
      m.use('metal')
      m.box(metal,x,.41,.402,.02,.354,.008,.003)
      m.use('linen')
    }
  } else {
    for(const s of sides) {
      const x=s*(w/2-.028)
      m.use('metal')
      for(const z of [-.337,.323]) m.box(metal,x,.41,z,.028,.34,.029,.003)
      m.box(metal,x,.566,0,.031,.034,.78,.004)
      m.use('wood')
      m.box(body,x,.597,0,.056,.038,.77,.01)
    }
  }
  const n=solo||luxe?1:2, span=inner/n
  for(let i=0;i<n;i++) {
    const x=span*(i-(n-1)/2)
    if(zen || luxe) {
      cushion(m,fabric,x,leg+.246,.062,span-.007,.213,.697)
      if(zen) cushion(m,fabric,x,.615,-.22,span-.014,.451,.236)
    } else {
      m.use('linen')
      m.box(fabric,x,.406,.058,span-.006,.187,.687,.057)
      m.part(new RoundedBoxGeometry(span-.007,.52,.175,3,.047).rotateX(-.13),fabric,x,.582,-.29)
      for(let j=-1;j<=1;j++) m.part(new SphereGeometry(.011,10,7),wood,x+j*span*.26,.634,-.204)
    }
  }
  if(zen || luxe) {
    const px=inner/2-.18
    cushion(m,zen?accent:light,-px,.606,-.024,.304,.314,.162,.19)
    if(!solo) cushion(m,zen?light:accent,px,.582,-.017,.332,.303,.165,-.175)
  }
}

function chair(m:Parts,style:DesignStyle) {
  const {wood,body,metal,fabric}=profiles[style]
  designBase(m,style,.177,.162,.407,.022,true)
  cushion(m,fabric,0,.435,.018,.465,.081,.429)
  if(style==='japandi') {
    m.use('wood')
    for(const s of sides) m.box(wood,s*.207,.628,-.192,.036,.417,.037,.006)
    for(let i=-4;i<=4;i++) m.box(body,.044*i,.674,-.196,.027,.274,.028,.003)
    for(const y of [.527,.816]) m.box(wood,0,y,-.191,.462,.041,.066,.009)
  } else if(style==='korean') {
    m.use('paint')
    for(const s of sides) m.part(new CylinderGeometry(.027,.027,.291,18),body,.145*s,.556,-.167)
    m.use('linen')
    for(let i=-1;i<=1;i++) m.part(new SphereGeometry(1,24,16).scale(.109,.15,.058),fabric,.126*i,.714-.037*i*i,-.178)
  } else if(style==='hotel') {
    m.use('metal')
    m.box(metal,0,.395,.015,.462,.02,.425,.009)
    m.use('linen')
    for(let i=-2;i<=2;i++) m.box(fabric,.092*i,.622,-.199+.009*i*i,.093,.446,.099,.038)
  } else {
    m.use('metal')
    for(const s of sides) m.box(metal,s*.19,.61,-.196,.023,.448,.027)
    m.use('wood')
    for(const y of [.652,.792]) m.box(body,0,y,-.18,.46,.114,.042,.009)
    m.use('metal')
    for(const x of [-.19,.19]) for(const y of [.652,.792])
      m.part(new SphereGeometry(.012,8,6),metal,x,y,-.156)
  }
}

function tabletop(m:Parts,style:DesignStyle,id:string) {
  const {body,wood,metal,light}=profiles[style]
  const low=id==='low',round=id==='round'
  const w=round?1.05:low?1.05:1.35,d=round?1.05:low?.58:.78,h=low?.4:.74
  const t=style==='industrial'?.061:style==='japandi'?.055:.04
  const y=h-t
  if(round || style==='korean') {
    m.use(style==='industrial'||style==='hotel'?'metal':style==='korean'?'paint':'wood')
    const r=style==='industrial'?.055:style==='korean'?.18:style==='hotel'?.136:.225
    const base=style==='korean'?body:style==='japandi'?wood:metal
    m.part(new CylinderGeometry(r*.85,r,y,36),base,0,y/2,0)
    if(style==='industrial'||style==='hotel') m.part(new CylinderGeometry(.28,.32,.034,42),metal,0,.017,0)
    if(style==='japandi') for(let j=0;j<20;j++) {
      const a=j*Math.PI/10
      m.box(body,.216*Math.cos(a),y/2,.216*Math.sin(a),.029,y,.029,.004)
    }
  } else designBase(m,style,w*.36,d*.34,y,.034,true)
  m.use(style==='hotel'?'ceramic':style==='korean'?'paint':'wood','top')
  const color=style==='hotel'?light:body
  if(round||style==='korean') {
    const disk=new CylinderGeometry(1,.97,t,64)
    if(!round) {
      const p=disk.attributes.position
      for(let i=0;i<p.count;i++) {
        const a=Math.atan2(p.getX(i),p.getZ(i))
        const s=1+.095*Math.cos(3*a+.6)+.055*Math.sin(2*a)
        p.setXYZ(i,p.getX(i)*s,p.getY(i),p.getZ(i)*s)
      }
      disk.computeVertexNormals()
    }
    m.part(disk.scale(w/2,1,d/2),color,0,h-t/2,0)
  } else if(style==='industrial') {
    for(let i=-2;i<=2;i++) m.box(body,0,y+t/2,i*d/5,w,t,d/5-.003,.004)
  } else m.box(color,0,y+t/2,0,w,t,d,.011)
  if(style==='hotel') {
    m.use('metal')
    if(round) m.part(new CylinderGeometry(.522,.514,.014,64),metal,0,y,0)
    else m.box(metal,0,y,0,w-.016,.021,d-.016,.008)
  }
}

function floorLight(m:Parts,style:DesignStyle) {
  const {wood,metal,body,light,accent}=profiles[style]
  const zen=style==='japandi',soft=style==='korean',luxe=style==='hotel'
  m.use('metal')
  m.part(new CylinderGeometry(.152,.178,.039,36),metal,0,.02,0)
  if(zen||soft) m.use(soft?'paint':'wood')
  m.part(new CylinderGeometry(soft?.041:.016,soft?.106:.022,1.27,22),soft?body:zen?wood:metal,0,.671,0)
  if(luxe) {
    for(const y of [.15,1.08]) m.part(new SphereGeometry(.052,22,13),metal,0,y,0)
    for(const y of [1.165,1.518]) m.part(new CylinderGeometry(.206,.206,.022,36),metal,0,y,0)
  } else if(zen) {
    for(let i=-4;i<=4;i++) {
      const r=.213*Math.sqrt(1-(i*.19)**2)
      m.part(new TorusGeometry(r,.003,5,36).rotateX(Math.PI/2),wood,0,1.239+i*.053,0)
    }
  } else if(!soft) {
    m.part(new CylinderGeometry(.066,.217,.172,32),metal,0,1.418,0)
    for(let i=0;i<10;i++) {
      const a=i*Math.PI*.2
      m.part(new CylinderGeometry(.004,.004,.187,6),metal,.15*Math.sin(a),1.256,.15*Math.cos(a))
    }
    m.part(new TorusGeometry(.15,.007,6,32).rotateX(Math.PI/2),accent,0,1.164,0)
  }
  const first=m.colors.length
  m.use('shade')
  if(zen) m.part(new SphereGeometry(1,32,24).scale(.21,.279,.21),light,0,1.239,0)
  else if(luxe) m.part(new CylinderGeometry(.201,.201,.344,36),light,0,1.339,0)
  else if(soft) m.part(new LatheGeometry([[0,0],[.215,0],[.213,.047],[.195,.104],[.163,.146],[.115,.181],[.062,.198],[0,.204]]
    .map(([x,y])=>new Vector2(x,y)),40),body,0,1.316,0)
  else m.part(new SphereGeometry(.096,24,16),light,0,1.26,0)
  const mesh=m.mesh()
  mesh.userData.shadeStart=first
  return mesh
}

export function designFurniture(m:Parts,id:string,style:DesignStyle) {
  const {main}=materials(id,style)
  const {metal,wood,body,light,accent}=profiles[style]
  const soft=style==='korean',zen=style==='japandi',luxe=style==='hotel'
  switch(id) {
    case 'sofa': case 'armchair': seating(m,style,id==='armchair');break
    case 'chair': chair(m,style);break
    case 'round': case 'table': case 'low': tabletop(m,style,id);break
    case 'lamp': return floorLight(m,style)
    case 'rug': {
      m.use('carpet')
      if(soft) {
        m.part(new CylinderGeometry(1,1,.012,56).scale(.94,1,.7),main,0,.006,0)
        for(let i=0;i<18;i++) {
          const a=i*Math.PI/9
          m.part(new CylinderGeometry(.205,.205,.012,20),main,.92*Math.cos(a),.006,.55*Math.sin(a))
        }
      } else {
        m.box(main,0,.006,0,2.26,.012,1.55)
        if(luxe) for(const s of sides) for(const r of [0,.054]) {
          m.box(accent,0,.0125,s*(.701-r),2.098-r*2,.001,.014)
          m.box(accent,s*(1.043-r),.0125,0,.014,.001,1.404-r*2)
        }
        else if(zen) for(const s of sides) {
          m.box(wood,s*1.059,.0125,0,.058,.001,1.55)
          for(let i=0;i<4;i++) m.box(light,s*(.993-i*.021),.0125,0,.009,.001,1.55)
        } else for(let i=-7;i<=7;i++) m.box(i%3?metal:accent,i*.15,.0125,0,i%3?.013:.041,.001,1.55)
      }
      break
    }
    case 'shelf': {
      const rows=soft?4:zen?5:luxe?3:6
      m.use(zen?'wood':soft?'paint':'metal')
      for(const s of sides) {
        if(zen||soft) m.box(body,.414*s,.9,0,.052,1.8,.38,.017)
        else for(const a of sides) m.box(metal,.416*s,.9,.16*a,.033,1.8,.031,.004)
      }
      if(zen) for(let i=-7;i<=7;i++) m.box(wood,.053*i,.9,-.181,.027,1.79,.018)
      if(soft||luxe) m.box(soft?light:wood,0,.9,-.164,.819,1.775,.036)
      for(let i=0;i<=rows;i++) {
        const y=.062+i*(1.715/rows)
        m.use(soft?'paint':'wood')
        m.box(body,0,y,0,.825,.039,.38,.013)
        if(i===rows) break
        m.use('paint')
        for(let j=0;j<5;j++) {
          const h=.187+.057*Math.sin(i+j*.82)
          m.box([wood,accent,light,metal,light][j],(i%2?1:-1)*(.31-.047*j),y+.019+h/2,.05,.044,h,.202)
        }
        m.use('ceramic')
        m.part(new SphereGeometry(.081,18,10),light,i%2?-.213:.213,y+.094,0)
      }
      break
    }
    case 'tv': {
      const radius=soft?.035:.006
      m.use(zen?'wood':'paint')
      m.box(zen?wood:soft?body:main,0,.409,0,1.12,.62,.055,radius)
      m.use('glass')
      m.box('#151d22',0,.407,.029,1.079,.579,.01,.004)
      m.use('metal')
      if(luxe||soft) {
        m.part(new CylinderGeometry(soft?.034:.071,soft?.058:.074,.138,20),metal,0,.069,0)
        m.part(new CylinderGeometry(1,1,.017,36).scale(soft?.18:.286,1,.12),soft?body:metal,0,.009,0)
      } else {
        for(const s of sides) m.box(zen?wood:metal,s*.341,.067,0,zen?.076:.022,.134,.219,.006)
        if(zen) m.box(wood,0,.104,.035,1.114,.041,.047,.003)
      }
      break
    }
    default: return undefined
  }
  return m.mesh()
}
