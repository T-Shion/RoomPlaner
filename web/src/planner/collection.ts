import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { library, materials } from './catalog.ts'
import { decoration } from './decoration.ts'
import type { Style } from './types.ts'

import { bedding, cushion, sofaArm } from './upholstery.ts'
import { Parts } from './parts.ts'
import { indoorTree } from './foliage.ts'
import { styledFurniture, supports } from './series.ts'

// Parts are expressed in meters and merged before scaling to the edited envelope.
export function collection(id:string,style:Style,narrowBed=false) {
  const m=new Parts()
  if(library[id][1]==='decor') return decoration(m,id,style)
  if(style!=='standard') {
    const variant=styledFurniture(m,id,style)
    if(variant) return variant
  }
  const {main,wood,metal,accent,light}=materials(id,style)
  const modern=style==='modern'
  const sides=[-1,1]
  function drum(color:string,x:number,y:number,z:number,r:number,h:number,bottom=r) {
    m.part(new CylinderGeometry(r,bottom,h,32),color,x,y,z)
  }
  function feet(x:number,z:number,h:number,r=.024) {
    if(style!=='standard') return supports(m,style,x,z,h,r,id==='bench')
    m.use('wood')
    for(const a of sides) for(const b of sides) {
      const end=r*.68
      m.part(new CylinderGeometry(r,end,h-.006,16),wood,a*x,h/2+.003,b*z)
      m.part(new CylinderGeometry(end*.96,end*.89,.006,16),metal,a*x,.003,b*z)
      drum(wood,a*x,h-.014,b*z,r*1.06,.022)
    }
  }
  function pull(x:number,y:number,z:number,w:number) {
    if(style==='japandi') {
      m.use('wood')
      m.box(wood,x,y,z-.009,w,.023,.012,.005)
      return
    }
    if(style==='korean'||style==='hotel') {
      m.use(style==='hotel'?'metal':'ceramic')
      m.part(new SphereGeometry(style==='hotel'?.017:.023,16,10),style==='hotel'?metal:accent,x,y,z)
      if(style==='hotel') m.part(new TorusGeometry(.024,.0035,6,18),metal,x,y-.018,z+.01)
      return
    }
    if(style==='industrial') {
      m.use('metal')
      m.box(metal,x,y,z,w,.043,.022,.006)
      m.box('#181c1b',x,y-.006,z+.012,w*.77,.017,.006)
      return
    }
    if(style==='minimal') return
    if(style==='nordic') {
      m.use('wood')
      m.part(new CylinderGeometry(.019,.013,.025,16).rotateX(Math.PI/2),wood,x,y,z)
      return
    }
    if(style==='natural') {
      m.use('wood')
      m.box(wood,x,y,z,w*.94,.026,.03,.007)
      return
    }
    m.use('metal')
    for(const a of sides) drumPost(a*w*.36)
    function drumPost(dx:number) {
      m.part(new CylinderGeometry(.006,.008,.023,12).rotateX(Math.PI/2),metal,x+dx,y,z-.002)
    }
    m.box(modern?metal:accent,x,y,z+.011,w,.012,.013,.005)
  }
  function ribs(x:number,y:number,z:number,w:number,h:number,n:number) {
    for(let i=0;i<n;i++) m.box(main,x+((i+.5)/n-.5)*w,y,z,w/n*.73,h,.018)
  }
  switch(id) {
    case 'sofa': {
      feet(.78,.32,.19,.033)
      m.use('wood')
      m.box(wood,0,.139,0,1.808,.035,.812,.012)
      m.box(wood,0,.161,0,1.734,.018,.773,.004)
      m.use('linen')
      m.box(main,0,.242,0,1.83,.15,.83,.048)
      m.box(main,0,.49,-.341,1.82,.48,.165,.05)
      for(const s of sides) sofaArm(m,main,.838*s,.42,.174,.4,.845)
      for(const x of [-.5,0,.5]) {
        cushion(m,main,x,.392,.077,.504,.175,.704)
        cushion(m,main,x,.643+.008*x,-.214,.505,.43,.235)
      }
      for(const s of sides) cushion(m,s<0?accent:light,.543*s,.644,.016,.407,.4,.215,s<0 ? .31 : -.19)
      break
    }
    case 'plant':
      indoorTree(m,main,modern||style==='industrial'?metal:style==='natural'||style==='japandi'?wood:light,style)
      break
    case 'bed': {
      feet(.55,.83,.235,.044)
      m.use('wood')
      m.box(wood,0,.19,0,1.29,.116,1.97,.019)
      m.box(wood,0,.267,0,1.42,.046,2.065,.015)
      if(style==='hotel'||style==='korean') {
        m.use('linen')
        const n=style==='hotel'?10:4
        for(let i=0;i<n;i++) {
          const x=1.36*((i+.5)/n-.5)
          if(style==='hotel') m.box(main,x,.427,.976,1.36/n-.004,.465,.135,.05)
          else m.part(new SphereGeometry(1,20,14).scale(.207,.241,.087),light,x,.413-.13*x*x,.978)
        }
      } else if(style==='japandi'||style==='industrial') {
        if(style==='industrial') m.use('metal')
        for(const s of sides) m.box(style==='japandi'?wood:metal,s*.654,.407,.984,.044,.498,.065,.004)
        m.use('wood')
        const n=style==='japandi'?6:3
        for(let i=0;i<n;i++) m.box(wood,0,.207+(i+.5)*.45/n,.984,1.283,.45/n-.014,.038,.007)
      } else if(style==='natural') {
        for(let i=-8;i<=8;i++) m.box(wood,i*.077,.437,.99,.048,.43,.035,.007)
        m.box(wood,0,.637,.99,1.36,.063,.055,.009)
      } else if(modern || style==='nordic') {
        m.use('linen')
        const count=modern?6:2
        for(let i=0;i<count;i++) m.box(modern?main:light,1.36*((i+.5)/count-.5),.43,.985,1.36/count-.004,.457,.082,.038)
      } else if(style==='minimal') {
        m.use('paint')
        m.box(light,0,.372,.985,1.382,.47,.055,.013)
      } else {
        m.box(wood,0,.39,.991,1.37,.5,.038,.012)
        for(const s of sides) {
          m.box(wood,s*.657,.389,.983,.055,.496,.062,.007)
          m.box(wood,s*.674,.264,0,.036,.068,1.98,.009)
        }
        m.box(wood,0,.624,.978,1.39,.046,.085,.012)
        m.use('linen')
        for(const s of sides)
          m.box('#cbc9c5',s*.313,.482,.96,.618,.222,.08,.036)
      }
      // Lift the head above the pillows while keeping the catalog envelope.
      for(let i=1;i<m.positions.length;i+=3) {
        if(m.positions[i]>.29 && m.positions[i+1]>.86)
          m.positions[i]+=(m.positions[i]-.29)*.48
      }
      bedding(m,main,light,.271,false,narrowBed)
      break
    }
    case 'table':
    case 'low': {
      const low=id==='low',w=low?1.05:1.35,h=low ? .4 : .74,d=low ? .58 : .78
      const top=low ? .037 : .044
      feet(w/2-.095,d/2-.095,h-top,.037)
      m.use('wood')
      m.use('wood','top')
      m.box(main,0,h-top/2,0,w,top,d,.014)
      m.use('wood')
      m.box(wood,0,h-top-.01,0,w-.048,.021,d-.048,.008)
      for(const s of sides) {
        m.box(wood,0,h-top-.035,s*(d/2-.095),w-.19,.06,.024,.005)
        m.box(wood,s*(w/2-.095),h-top-.035,0,.024,.06,d-.19,.005)
        for(const a of sides) {
          const x=a*(w/2-.095),z=s*(d/2-.095)
          m.box(wood,x,h-top-.045,z,.076,.09,.076,.007)
          m.part(new CylinderGeometry(.007,.007,.003,12).rotateX(Math.PI/2),main,x,h-top-.047,z+s*.038)
        }
      }
      break
    }
    case 'cabinet': {
      feet(.485,.17,.134,.034)
      m.use(style==='minimal'?'paint':'wood')
      m.box(wood,0,.44,-.022,1.124,.664,.416,.009)
      m.box(main,0,.781,0,1.15,.038,.48,.009)
      m.box(main,0,.118,-.004,1.14,.034,.466,.006)
      for(const s of sides) m.box(main,s*.555,.441,0,.024,.65,.453,.005)
      for(let i=0;i<3;i++) {
        const y=.239+i*.209
        m.use(style==='minimal'||style==='nordic'?'paint':'wood','front')
        m.box(style==='nordic'?light:main,0,y,.207,1.078,.202,.039,.006)
        if(style==='japandi') ribs(0,y,.232,1.069,.194,36)
        for(const s of sides) pull(s*.282,y+.015,.238,.124)
      }
      break
    }
    case 'chair': {
      // Tapered legs splay out from the mortises under the seat.
      m.use('wood')
      for(const a of sides)for(const b of sides){
        const leg=new CylinderGeometry(.026,.014,.411,16)
        leg.rotateX(-b*.095).rotateZ(a*.09)
        m.part(leg,wood,a*.191,.207,b*.178)
      }
      m.use('wood')
      m.box(wood,0,.391,0,.444,.046,.407,.022)
      for(const s of sides) {
        m.part(new CylinderGeometry(.019,.025,.422,14).rotateX(-.118),wood,.187*s,.591,-.163)
      }
      for(let i=-2;i<=2;i++) m.part(new CylinderGeometry(.009,.008,.31,12).rotateX(-.12),wood,.065*i,.587,-.21+.008*i*i)
      // A bowed back rail follows the line of the five spindles.
      const rail=new RoundedBoxGeometry(.48,.144,.048,5,.023)
      const points=rail.attributes.position
      for(let i=0;i<points.count;i++) {
        const t=points.getX(i)/.24
        points.setZ(i,points.getZ(i)+.103*t*t)
        points.setY(i,points.getY(i)*(1-.36*t*t)-.032*t*t)
      }
      rail.computeVertexNormals()
      m.part(rail.rotateX(-.12),wood,0,.787,-.244)
      for(const s of sides) {
        m.box(wood,s*.187,.224,0,.024,.024,.352,.007)
        m.box(wood,0,.336,s*.176,.374,.061,.022,.004)
      }
      cushion(m,main,0,.432,.023,.454,.073,.42)
      break
    }
    case 'armchair': {
      feet(.32,.31,.26,.03)
      m.use('wood')
      m.box(wood,0,.245,0,.79,.1,.73,.03)
      cushion(m,main,0,.355,.05,.67,.18,.71)
      cushion(m,main,0,.575,-.257,.7,.53,.2)
      m.use(modern?'metal':'wood')
      for(const s of sides) {
        for(const z of [-.29,.29]) m.box(wood,.365*s,.4,z,.045,.33,.06,.014)
        m.box(modern?metal:wood,.366*s,.575,-.01,.08,.052,.74,.025)
      }
      cushion(m,light,.06,.546,-.09,.36,.23,.13,-.15)
      break
    }
    case 'round': {
      if(style==='nordic'||style==='natural') {
        feet(.247,.247,.674,.041)
        m.use('wood','top')
        drum(main,0,.701,0,.525,.058,style==='natural'?.525:.492)
        break
      }
      if(style==='minimal') {
        m.use('paint')
        drum(main,0,.347,0,.182,.694,.235)
        m.use('paint','top')
        drum(main,0,.71,0,.525,.041)
        break
      }
      m.use('metal')
      drum(metal,0,.017,0,.307,.034,.328)
      m.use('wood')
      drum(wood,0,.348,0,.15,.64,.186)
      if(!modern) for(let n=0;n<28;n++) {
        const a=n*Math.PI/14
        m.part(new CylinderGeometry(.014,.017,.631,7),main,.167*Math.cos(a),.35,.167*Math.sin(a),
          .056,-a)
      }
      drum(wood,0,.673,0,.51,.027,.44)
      drum(main,0,.708,0,.525,.044)
      break
    }
    case 'desk': {
      m.use(style==='minimal'?'paint':'wood','top')
      m.box(main,0,.699,0,1.2,.042,.6,.012)
      m.use('wood')
      m.box(wood,0,.673,0,1.162,.018,.565,.006)
      if(modern) {
        m.use('metal')
        m.box(metal,0,.659,-.232,1.122,.04,.038,.004)
        m.box(metal,0,.658,.232,1.122,.04,.038,.004)
      } else m.box(wood,0,.606,-.244,1.11,.145,.028)
      if(style==='korean'||style==='hotel') {
        m.use(style==='hotel'?'metal':'paint')
        for(const s of sides) drum(style==='hotel'?metal:main,-.502,.34,s*.189,style==='hotel'?.022:.069,.68)
      } else if(style==='japandi') {
        m.box(wood,-.502,.34,0,.062,.68,.524,.007)
        m.box(main,-.502,.027,0,.121,.054,.552,.006)
      } else if(style==='minimal') m.box(main,-.542,.34,0,.057,.68,.565,.004)
      else if(style==='natural'||style==='nordic') {
        for(const s of sides) m.part(new CylinderGeometry(.037,style==='natural'?.038:.018,.693,16).rotateX(s*.105),
          wood,-.526,.342,-s*.199)
      } else {
        m.use('metal')
        const gauge=modern?.027:.045
        for(const z of [-.245,.245]) m.box(metal,-.539,.345,z,gauge,.68,gauge,.006)
        m.box(metal,-.539,.021,0,gauge,.042,.525)
      }
      m.use('metal')
      m.box(metal,.397,.048,.005,.282,.096,.476)
      m.use('wood')
      m.box(wood,.397,.375,0,.334,.61,.53,.01)
      for(let i=0;i<3;i++) {
        m.use(style==='minimal'||style==='nordic'?'paint':'wood','front')
        m.box(style==='nordic'?light:main,.397,.177+i*.195,.265,.319,.187,.037,.007)
        pull(.397,.223+i*.195,.292,.118)
      }
      m.use('metal')
      drum(metal,-.43,.72,-.206,.031,.002)
      m.box('#252a29',-.43,.721,-.195,.035,.002,.009,.001)
      break
    }
    case 'media': {
      feet(.708,.162,.119)
      m.use('wood')
      m.box(wood,0,.26,-.018,1.56,.287,.346)
      for(const y of [.128,.42]) m.box(main,0,y,0,1.6,.04,.41,.01)
      for(const s of sides) {
        const x=.517*s
        m.use(style==='minimal'||style==='nordic'?'paint':'wood','front')
        m.box(style==='nordic'?light:style==='minimal'||modern?main:wood,x,.271,.155,.51,.247,.04,.004)
        if(style==='standard'||style==='natural'||style==='japandi') ribs(x,.271,.182,.5,.24,style==='japandi'?22:16)
        else pull(x,.336,.18,.19)
      }
      m.use('paint')
      m.box(metal,0,.269,.155,.51,.245,.018)
      m.box(main,0,.27,.17,.51,.02,.063)
      m.box('#4c5155',0,.2,.178,.32,.049,.053,.006)
      m.box(accent,.11,.204,.205,.025,.005,.003)
      break
    }
    case 'ottoman': {
      if(style==='korean'||style==='hotel'||style==='industrial'||style==='japandi') {
        const luxe=style==='hotel',soft=style==='korean'
        m.use(luxe||style==='industrial'?'metal':'wood')
        drum(luxe||style==='industrial'?metal:wood,0,.048,0,.235,.096)
        m.use(style==='industrial'?'paint':'linen')
        if(soft) m.part(new SphereGeometry(1,28,14).scale(.275,.19,.275),main,0,.21,0)
        else {
          drum(main,0,.221,0,.264,.275,luxe?.266:.246)
          drum(main,0,.363,0,.275,.074)
          if(luxe) for(let i=0;i<18;i++) drum(main,.236*Math.cos(i*Math.PI/9),.217,.236*Math.sin(i*Math.PI/9),.046,.255)
          if(style==='japandi') drum(wood,0,.312,0,.268,.021)
        }
        break
      }
      if(style!=='standard') {
        const foot=style==='minimal'?.069:.127
        feet(.202,.202,foot,.029)
        m.use('linen')
        m.box(main,0,(foot+.326)/2,0,.55,.326-foot,.55,modern?.019:.053)
        if(style==='minimal'||modern) m.box(main,0,.352,0,.545,.093,.545,.03)
        else cushion(m,main,0,.345,0,.55,.096,.55)
        break
      }
      m.use(modern?'metal':'wood')
      drum(modern?metal:wood,0,.035,0,.225,.07,.209)
      m.use('linen')
      m.turned(main,0,0,0,[[0,.059],[.234,.059],[.261,.076],[.272,.112],[.276,.262],[.269,.294],[.249,.306],[0,.306]],48)
      m.use('linen','trim')
      m.part(new TorusGeometry(.265,.004,6,48).rotateX(Math.PI/2),accent,0,.301,0)
      m.use('linen','seat')
      m.turned(main,0,0,0,[[0,.3],[.264,.3],[.275,.312],[.278,.344],[.262,.376],[.207,.394],[.088,.402],[0,.389]],48)
      drum(wood,0,.392,0,.014,.006)
      break
    }
    case 'bedside': {
      feet(.164,.145,.124)
      m.use('wood')
      m.box(wood,0,.31,-.17,.42,.34,.02)
      for(const s of sides) m.box(main,s*.192,.31,0,.033,.37,.375)
      m.box(main,0,.14,0,.41,.033,.372)
      m.box(wood,0,.33,0,.401,.032,.36)
      m.use('wood','top')
      m.box(main,0,.502,0,.44,.036,.4,.012)
      m.use('wood','front')
      m.box(main,0,.414,0,.365,.142,.367,.01)
      if(style==='japandi'||style==='standard')ribs(0,.414,.188,.347,.132,20)
      pull(0,.421,.202,.093)
      break
    }
    case 'bench': {
      feet(.502,.147,.32,.032)
      m.use('wood')
      if(style==='natural'||style==='standard') {
        for(const s of sides) m.box(wood,0,.184,.147*s,1.006,.041,.036)
      }
      m.box(wood,0,.33,0,1.15,.071,.42,.018)
      if(!modern && style!=='minimal'){
        for(let j=-3;j<=3;j++)m.box(wood,0,.179,j*.045,1.025,.022,.031,.005)
        for(const s of sides)m.box(wood,s*.502,.164,0,.036,.027,.327,.004)
      }
      if(style==='minimal'||modern) {
        m.use('linen')
        m.box(main,0,.402,0,1.135,.096,.409,modern?.015:.046)
        break
      }
      for(const s of sides) {
        cushion(m,main,s*.277,.403,0,.546,.094,.39)
        for(const x of [-.106,.106]) drum(wood,s*.277+x,.45,0,.012,.003)
      }
      break
    }
    case 'lamp': {
      m.use('metal')
      drum(metal,0,.016,0,.172,.032,.18)
      drum(accent,0,.032,0,.168,.005,.173)
      drum(metal,0,.042,0,.08,.017,.145)
      drum(accent,0,.082,0,.028,.071,.035)
      m.use(modern?'metal':'wood')
      drum(modern?metal:wood,0,.644,0,.014,1.09,.025)
      m.use('metal')
      drum(accent,0,1.16,0,.048,.126)
      const r=modern ? .21 : .14
      for(const [radius,height] of [[r,1.517],[.21,1.213]]) {
        m.part(new TorusGeometry(radius,.0035,6,72).rotateX(Math.PI/2),accent,0,height,0)
      }
      const shade=new CylinderGeometry(r,.21,.305,96,6,false)
      // Fold the cloth into alternating pleats while keeping the outer diameter fixed.
      if(!modern) {
        const p=shade.attributes.position
        for(let i=0;i<p.count;i++) {
          const a=Math.atan2(p.getX(i),p.getZ(i))
          if(Math.round(a*48/Math.PI)%2) p.setXYZ(i,p.getX(i)*.967,p.getY(i),p.getZ(i)*.967)
        }
        shade.computeVertexNormals()
      }
      const first=m.colors.length
      m.use('shade')
      m.part(shade,style==='standard'?main:light,0,1.365,0)
      for(let k=first;k<m.colors.length;k+=3) {
        const a=Math.atan2(m.positions[k],m.positions[k+2])
        const v=(m.positions[k+1]-1.365)/.153
        const intensity=(modern ? 1 : .92+.08*Math.cos(a*48))*(1-.15*v*v)
        for(let j=0;j<3;j++) m.colors[k+j]*=intensity
      }
      const mesh=m.mesh()
      mesh.userData.shadeStart=first
      return mesh
    }
    case 'fridge': {
      m.use('metal')
      m.box(metal,0,.05,0,.59,.1,.6,.012)
      m.use('paint')
      m.box(main,0,.932,-.039,.65,1.775,.61,.032)
      m.box(metal,0,.926,.258,.636,1.732,.027)
      for(const s of sides) {
        m.use('paint')
        m.box(main,s*.161,1.273,.296,.317,1.075,.084,.018)
        m.use('metal')
        m.box(metal,s*.036,1.05,.34,.012,.415,.012,.005)
      }
      for(let i=0;i<2;i++){
        m.use('paint')
        m.box(main,0,.223+i*.337,.292,.64,.326,.093,.016)
        m.use('metal')
        m.box(metal,0,.343+i*.337,.339,.473,.016,.009)
      }
      m.use('glass')
      m.box(metal,-.173,1.465,.339,.105,.192,.012,.004)
      m.box('#83bbc0',-.173,1.509,.347,.059,.012,.004)
      break
    }
    case 'washer': {
      feet(.246,.236,.06)
      m.use('paint')
      m.box(main,0,.542,-.03,.64,1.035,.657,.036)
      m.use('metal')
      m.box(metal,0,.922,.297,.58,.12,.019,.01)
      m.box('#95b8bc',.118,.926,.31,.172,.043,.005)
      const face=(r:number,y:number,z:number,c:string,x=0)=>
        m.part(new CylinderGeometry(r,r,.027,36).rotateX(Math.PI/2),c,x,y,z)
      face(.046,.922,.31,light,-.13)
      face(.258,.512,.301,metal)
      face(.225,.512,.318,'#9ba3a5')
      m.use('glass')
      face(.21,.512,.332,'#293441')
      face(.164,.512,.348,'#445561')
      m.part(new TorusGeometry(.13,.009,6,22,1.47), '#73878f',0,.512,.362,.7)
      m.box(metal,.194,.121,.298,.108,.011,.01)
      break
    }
    case 'vanity': {
      m.use('wood')
      m.box(wood,0,.36,0,.702,.72,.505)
      for(const s of sides) {
        m.use('wood')
        m.box(main,s*.175,.383,.247,.34,.62,.033,.007)
        pull(s*.175,.627,.268,.142)
      }
      m.use('ceramic')
      m.box(light,0,.743,0,.75,.049,.55,.01)
      m.turned(light,0,.764,.049,[[0,0],[.141,0],[.198,.015],[.244,.06],[.268,.12],[.266,.124],
        [.254,.124],[.232,.072],[.19,.035],[.123,.02],[0,.018]],48,.69)
      m.use('metal')
      drum(metal,0,.784,.048,.025,.005)
      drum(metal,0,.893,-.184,.017,.274)
      m.box(metal,0,1.021,-.119,.035,.027,.16,.012)
      m.use('wood')
      m.box(wood,0,1.49,-.236,.68,.78,.061,.022)
      m.use('glass')
      m.box('#b2cdd3',0,1.49,-.205,.624,.722,.012,.005)
      m.use('wood')
      m.box(main,0,1.096,-.199,.69,.032,.15,.008)
      break
    }
    case 'aircon': {
      m.box(main,0,.163,-.016,.8,.275,.221,.033)
      m.box(metal,0,.064,.077,.724,.079,.051,.01)
      m.box(main,0,.2,.085,.784,.183,.069,.023)
      m.box('#838e91',0,.057,.103,.688,.012,.042)
      m.box(main,0,.022,.073,.748,.044,.074,.015)
      for(let i=0;i<4;i++) m.box(metal,0,.299,-.071+i*.024,.65,.004,.01)
      m.box('#5fa690',.314,.148,.122,.036,.009,.003)
      break
    }
    case 'tub': {
      m.use('ceramic')
      m.turned(main,0,0,0,[[0,0],[.516,0],[.536,.018],[.559,.055],[.717,.465],
        [.746,.545],[.749,.572],[.742,.58],[.703,.58],[.696,.574],[.69,.548],[.541,.186],
        [.485,.135],[.386,.109],[0,.109]],64,.5)
      m.use('metal')
      drum(metal,.275,.111,0,.028,.006)
      m.part(new TorusGeometry(.028,.002,6,24).rotateX(Math.PI/2),light,.275,.115,0)
      break
    }
    default: return undefined
  }
  return m.mesh()
}
