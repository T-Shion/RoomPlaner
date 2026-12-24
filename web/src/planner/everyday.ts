import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three'
import { materials, profiles } from './catalog.ts'
import type { Parts } from './parts.ts'
import type { Style } from './types.ts'

// Small arrangements share a single editable footprint and at most three finishes.
export function everyday(m:Parts,id:string,style:Style) {
  const {main,wood,metal,accent,light}=materials(id,style)
  const {fabric,leaf}=profiles[style]
  const ink='#302e2d',paper='#f4efdf',brass='#bc945d'
  const ball=(color:string,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0)=>
    m.part(new SphereGeometry(1,14,9).scale(w,h,d),color,x,y,z,tilt)
  const tube=(c:string,x:number,y:number,z:number,r:number,h:number,a=0,b=0,n=16)=>
    m.part(new CylinderGeometry(r,r,h,n),c,x,y,z,a,b)
  const tray=(w:number,d:number)=>{
    m.use('wood')
    m.box(wood,0,.006,0,w,.012,d,.006)
    for(const s of [-1,1]){
      m.box(wood,0,.015,s*(d-.007)/2,w,.016,.007,.003)
      m.box(wood,s*(w-.007)/2,.015,0,.007,.016,d-.012,.003)
    }
  }
  switch(id){
    case 'breakfast':{
      m.use('linen')
      m.box(fabric,0,.002,0,.39,.004,.28,.002)
      m.use('ceramic')
      m.turned(main,-.063,.004,0,[[0,0],[.055,0],[.098,.009],[.112,.021],[.11,.024],[.082,.012],[0,.009]],32)
      m.turned(light,.106,.004,-.061,[[0,0],[.033,0],[.046,.077],[.042,.077],[.039,.066],[0,.066]],24)
      tube('#563522',.106,.071,-.061,.04,.002)
      m.part(new TorusGeometry(.023,.005,6,16),light,.15,.045,-.061)
      m.use('paint')
      m.box('#b67139',-.063,.026,0,.116,.026,.127,.012)
      m.box('#e8b976',-.063,.039,0,.106,.005,.118,.002)
      m.box('#ffdf89',-.07,.048,-.006,.038,.012,.031,.004)
      for(const s of [-1,1])ball('#b84c3b',.089+s*.019,.024,.066,.019,.021,.019)
      m.box(ink,.152,.008,.058,.009,.006,.125,.003)
      ball(brass,.152,.012,.007,.014,.004,.022)
      break
    }
    case 'fruit':{
      m.use('ceramic')
      m.turned(main,0,0,0,[[0,0],[.07,0],[.075,.012],[.118,.037],[.142,.078],[.136,.081],[.108,.046],[.068,.022],[0,.021]],28)
      m.use('paint')
      for(let j=0;j<6;j++){
        const r=j===5?0:.068,a=j*2*Math.PI/5,x=r*Math.sin(a),z=r*Math.cos(a),y=j===5?.111:.076
        ball(['#d88536','#bb4935','#dda331','#a2ae54','#ea9d3c','#b54e33'][j],x,y,z,.041,.038,.041)
        tube(wood,x,y+.04,z,.002,.015,.27,0,6)
        if(j%2)ball(leaf,x+.013,y+.04,z,.017,.003,.008,.26)
      }
      break
    }
    case 'carafe':
      tray(.255,.165)
      m.use('glass')
      m.turned(main,-.051,.012,0,[[0,0],[.052,0],[.059,.012],[.058,.124],[.031,.166],[.031,.21],[.034,.22],[.027,.22],[.026,.196],[0,.196]],24)
      m.use('wood')
      tube(wood,-.051,.238,0,.032,.016)
      m.use('glass')
      for(const z of [-.035,.035])
        m.turned('#afc4c1',.065,.012,z,[[0,0],[.029,0],[.034,.086],[.03,.086],[.026,.01],[0,.01]],20)
      break
    case 'magazine':
      m.use('paint')
      for(const s of [-1,1]){
        m.box(main,.09*s,.004,0,.18,.007,.245,.003)
        // A curved page rises at the binding and settles at the outer edge.
        for(let j=0;j<9;j++){
          const x=(j+.5)/9,h=.021-.009*Math.max(0,1-4*x)-.006*Math.max(0,5*x-4)
          m.box(paper,s*.019*j+s*.01,h/2+.004,0,.019,h,.236)
        }
      }
      m.box(main,-.087,.0254,-.028,.105,.001,.11)
      ball(light,-.073,.027,-.047,.021,.001,.021)
      m.box(leaf,-.087,.0264,.004,.105,.001,.045)
      for(const s of [-1,1])for(let j=0;j<5;j++)
        m.box('#796f64',s*.088,.0254,.047+j*.011,j===4?.067:.105,.001,.002)
      m.box(ink,.088,.0254,-.073,.107,.001,.012)
      m.box(accent,.087,.0254,-.01,.104,.001,.08)
      break
    case 'pens':
      m.use('paint')
      m.box(main,.054,.009,.008,.14,.018,.19,.007)
      m.box(paper,.057,.011,.009,.136,.011,.184)
      m.box(main,.054,.018,.008,.14,.003,.19)
      m.box(metal,.101,.02,.008,.006,.002,.19)
      m.box(light,.046,.02,-.037,.059,.001,.026)
      m.use('ceramic')
      m.turned(light,-.102,0,-.052,[[0,0],[.045,0],[.043,.096],[.038,.096],[.037,.01],[0,.01]],18)
      m.use('wood')
      for(let i=-2;i<=2;i++)
        tube([wood,accent,metal,main,wood][i+2],-.102+i*.011,.084,-.051+.014*Math.cos(i*3),.004,.165+.013*Math.sin(i*2),-.092*i,i,7)
      break
    case 'headset':
      m.use('wood')
      m.box(wood,0,.009,0,.164,.018,.15,.009)
      m.box(wood,0,.143,0,.02,.27,.024,.009)
      m.box(wood,0,.267,0,.069,.018,.067,.008)
      m.use('metal')
      m.part(new TorusGeometry(.085,.009,8,24,Math.PI).scale(1,1,1.8),main,0,.191,0)
      for(const s of [-1,1]){
        m.use('metal')
        m.box(metal,s*.085,.173,0,.009,.066,.022,.004)
        ball(main,s*.081,.123,0,.018,.053,.046)
        m.use('linen')
        ball(fabric,s*.059,.123,0,.017,.051,.043)
      }
      break
    case 'throw':
      m.use('linen')
      for(let j=0;j<3;j++)m.box(main,(j-1)*.005,.021+j*.038,0,.532,.042,.306,.02)
      m.use('linen','trim')
      for(const s of [-1,1]){
        for(const dx of [.188,.211])m.box(light,s*dx,.118,0,.009,.002,.263)
        for(let j=0;j<16;j++)tube(j%3?main:light,s*(.018+j*.015),.083,.161,.004,.062,.08*Math.sin(j),0,6)
      }
      break
    case 'slippers':
      m.use('linen')
      for(const s of [-1,1]){
        const x=s*.063,z=s*.012
        m.use('linen','trim')
        ball(wood,x,.011,z,.057,.011,.126)
        ball(light,x,.021,z,.056,.012,.125)
        m.use('linen')
        // The toe box is open towards the heel, with a darker fabric lining.
        m.part(new SphereGeometry(1,16,8,Math.PI,Math.PI,0,Math.PI/2)
          .scale(.057,.061,.142),main,x,.021,z+.018)
        const lining=new SphereGeometry(1,16,8,0,Math.PI,0,Math.PI/2).scale(.051,.054,-.13)
        lining.computeVertexNormals()
        m.part(lining,metal,x,.021,z+.017)
        m.part(new TorusGeometry(.055,.004,6,16,Math.PI),light,x,.021,z+.018)
      }
      break
    case 'tissue':
      m.use('wood')
      m.box(main,0,.045,0,.245,.09,.13,.014)
      m.box(wood,0,.091,0,.234,.008,.119,.004)
      m.box(ink,0,.095,0,.123,.003,.019)
      m.use('paint','trim')
      for(const s of [-1,1])m.box(paper,s*.022,.111,0,.054,.034,.008,.004)
      ball(light,0,.124,0,.047,.012,.008,.16)
      break
    case 'diffuser':
      m.use('glass')
      m.turned(main,0,0,0,[[0,0],[.04,0],[.047,.008],[.047,.082],[.021,.093],[.021,.11],[0,.11]],24)
      m.use('paint','trim')
      m.box(paper,0,.048,.046,.049,.045,.002)
      m.box(metal,0,.05,.048,.024,.005,.001)
      m.use('wood')
      tube(wood,0,.105,0,.025,.02)
      for(let j=0;j<7;j++)tube(j%2?wood:metal,.029*Math.cos(j*.9),.176,.029*Math.sin(j*.9),.0018,.154,-.39,-j*.9,6)
      break
    case 'vanityTray':
      tray(.255,.148)
      m.use('glass')
      m.box(main,-.066,.053,0,.077,.082,.064,.011)
      m.box(light,-.066,.053,.032,.045,.037,.003)
      tube(main,.012,.045,.022,.028,.066)
      tube(light,.076,.065,-.018,.031,.106)
      m.use('metal')
      tube(brass,-.066,.101,0,.014,.019)
      m.box(metal,-.066,.12,0,.048,.025,.04,.005)
      tube(brass,.012,.088,.022,.028,.022)
      tube(metal,.076,.13,-.018,.021,.028)
      break
    case 'remote':
      m.use('paint')
      m.box(main,0,.01,0,.052,.02,.178,.01)
      m.use('paint','trim')
      tube(metal,0,.02,-.023,.018,.003)
      tube(light,0,.022,-.023,.009,.002)
      for(const s of [-1,1])for(let i=0;i<5;i++)
        m.box(i===0&&s<0?'#b44d39':light,s*.011,.021,i===0?-.062:i*.014,.014,.003,.007)
      break
    default: throw new Error('小物が見つかりません。')
  }
}
