import { CatmullRomCurve3, CylinderGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { Parts } from './parts.ts'
import { materials } from './catalog.ts'
import type { Style } from './types.ts'

// Hardware is built first. Only the final diffuser range responds to lightShade.
export function lightingModel(id:string,style:Style) {
  const m=new Parts()
  const {wood,metal,accent,light}=materials(id,style)
  const dark=style==='industrial'||style==='modern'
  const trim=style==='hotel'||style==='standard'?accent:metal
  const timber=style==='natural'||style==='japandi'||style==='nordic'
  const post=(x:number,y:number,r:number,h:number,c:string=metal)=>m.part(new CylinderGeometry(r,r,h,24),c,x,y,0)
  const ring=(x:number,y:number,r:number,c:string=trim)=>m.part(new TorusGeometry(r,.004,5,36).rotateX(Math.PI/2),c,x,y,0)
  const globe=(x:number,y:number,r:number,stretch=1)=>m.part(new SphereGeometry(r,28,16).scale(1,stretch,1),light,x,y,0)
  const arc=id==='I08',task=id==='I10',multi=id==='I03',track=id==='I05',spot=track||id==='I06'
  const heads=multi||track?[-.39,0,.39]:[0]
  const height=(x:number)=>multi?.35+.41*x:.29
  m.use('metal')
  if(id==='I02'||multi||spot){
    if(heads.length>1)m.box(metal,0,.978,0,1,.044,.091,.008)
    else post(0,.975,.087,.05)
    for(const x of heads){
      const h=height(x)
      post(x,(.96+h)/2,spot?.021:.006,.96-h)
      post(x,h+.024,spot?.054:.034,.084,trim)
      if(spot){
        post(x,h-.098,.107,.226)
        ring(x,h-.209,.104)
      }else if(timber) {
        m.use('wood')
        for(let j=0;j<4;j++)post(x,h-.022-j*.037,.068+j*.027,.018,wood)
        m.use('metal')
      }else ring(x,h-.16,multi?.126:.18)
    }
  }else if(id==='I01'){
    m.use(timber?'wood':'metal')
    post(0,.048,.324,.075,timber?wood:trim)
  }else if(id==='I14'){
    m.box(metal,0,.034,0,1,.068,.088,.012)
  }else{
    const r=arc||task?.159:id==='I09'?.126:.21
    m.turned(metal,0,0,0,[[0,0],[r,0],[r,.031],[r*.93,.048],[0,.048]])
    ring(0,.044,r*.92)
    if(arc||task){
      const path=(task?[[0,.04],[-.08,.49],[.43,.948],[.85,.79]]:
        [[0,.04],[0,.56],[.04,.87],[.21,1.05],[.52,1.104],[.799,.99],[.85,.784]])
        .map(([x,y])=>new Vector3(x,y,0))
      m.part(new TubeGeometry(new CatmullRomCurve3(path,false,'catmullrom',task?0:.5),32,task?.021:.013,8),metal,0,0,0)
      if(task)for(const p of path.slice(1,-1))m.part(new CylinderGeometry(.047,.047,.064,18).rotateX(Math.PI/2),trim,p.x,p.y,0)
      post(.85,.783,.039,.093,trim)
    }else if(id==='I09'||id==='I11'){
      post(0,.486,.031,.205,trim)
      m.use(timber?'wood':'ceramic')
      m.turned(timber?wood:dark?metal:style==='hotel'?light:wood,0,0,0,
        [[0,.04],[.112,.04],[.127,.055],[.152,.137],[.15,.216],[.137,.26],[.081,.327],[.062,.356],[.06,.43],[0,.43]])
      ring(0,.418,.064)
    }else if(id==='I12')post(0,.091,.164,.108,trim)
    else post(0,.312,.022,.59)
  }
  const first=m.colors.length
  m.use('shade')
  if(id==='I14')m.box(light,0,.081,0,.966,.054,.078,.02)
  else if(id==='I01')m.turned(light,0,0,0,[[0,-.059],[.263,-.055],[.292,-.044],[.307,-.025],[.312,.022],[0,.022]])
  else if(id==='I12')globe(0,.461,.353)
  else if(id==='I13'){
    globe(0,.625,.332,1.69)
    for(let j=-9;j<=9;j++)ring(0,.625+j*.055,.332*Math.sqrt(1-(j*.055/.561)**2), '#c6b6a1')
  }else if(id==='I09'){
    m.turned(light,0,0,0,[[0,.482],[.29,.482],[.291,.491],[.21,.844],[.208,.85],[.198,.85],[.277,.492],[0,.492]],48)
  }else if(arc||task||id==='I11'){
    const x=arc||task?.85:0
    m.turned(light,x,0,0,[[0,.569],[.212,.569],[.231,.578],[.23,.614],[.207,.676],[.161,.72],[.102,.749],[.05,.761],[0,.77]],40)
  }else for(const x of heads){
    const y=height(x)
    if(spot)post(x,y-.216,.093,.014,light)
    else if(timber)globe(x,y-.158,.128,.8)
    else {
      const r=multi?.126:.18
      m.turned(light,x,y,0,[[0,-.164],[r,-.164],[r,-.146],[r*.92,-.091],[r*.73,-.047],[r*.46,-.012],[.026,.014],[0,.014]])
    }
  }
  const mesh=m.mesh()
  mesh.userData.shadeStart=first
  return mesh
}
