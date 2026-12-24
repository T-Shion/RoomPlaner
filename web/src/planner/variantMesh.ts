import { Shape, ExtrudeGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Quaternion, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { plantCrown } from './foliage.ts'
import { lightingModel } from './lightingModels.ts'
import { Parts, type Finish } from './parts.ts'
import { materials, profiles } from './catalog.ts'
import type { Item } from './types.ts'
import { codes } from './variants.ts'
import { bedding, cushion, sofaArm } from './upholstery.ts'

export function variantMesh({modelId:id,style}:Item) {
  if(!codes.includes(id)||['E01','E02','E04','C02'].includes(id)) return
  const m=new Parts(),sides=[-1,1]
  const {wood,metal,accent,light,main}=materials(id,style)
  const {body,fabric,leaf}=profiles[style]
  const ink='#242932',white='#e9e7df',screen='#263948'
  const use=(f:Finish)=>m.use(f)
  const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>m.box(c,x,y,z,w,h,d,r)
  const drum=(c:string,x:number,y:number,z:number,r:number,h:number,b=r)=>
    m.part(new CylinderGeometry(r,b,h,24),c,x,y,z)
  const face=(c:string,x:number,y:number,z:number,r:number,d=.02)=>
    m.part(new CylinderGeometry(r,r,d,36).rotateX(Math.PI/2),c,x,y,z)
  const ball=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,a=0,turn=0)=>
    m.part(new SphereGeometry(1,18,12).scale(w,h,d),c,x,y,z,a,turn)
  const bar=(c:string,x:number,y:number,z:number,X:number,Y:number,Z:number,r=.018)=>{
    const v=new Vector3(X-x,Y-y,Z-z)
    if(v.lengthSq()<1e-12)return
    const g=new CylinderGeometry(r,r,v.length(),9)
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),v.normalize()))
    m.part(g,c,(X+x)/2,(Y+y)/2,(Z+z)/2)
  }
  function legs(c:string,w:number,h:number,d:number,r=.025) {
    for(const a of sides)for(const b of sides)box(c,w*a,h/2,d*b,r*2,h,r*2,.005)
  }
  function drawers(x:number,w:number,h:number,d:number,n:number) {
    use('wood')
    box(wood,x,h/2,0,w,h,d)
    for(let i=0;i<n;i++) {
      const y=h*(i+.5)/n
      m.use('wood','front')
      box(body,x,y,d/2,w-.014,h/n-.008,.027,.005)
      use('metal')
      for(const s of sides)box(metal,x+s*w*.131,y+.022,d/2+.027,.012,.012,.031)
      box(metal,x,y+.022,d/2+.043,w*.31,.013,.012,.004)
      use('wood')
    }
  }
  switch(id[0]) {
    case 'A': {
      if(id==='A07') {
        const steel=style==='modern'||style==='industrial'
        use(steel?'metal':'wood')
        for(const x of sides)for(const z of sides)
          bar(steel?metal:wood,x*.134,.006,z*.134,x*.093,.361,z*.093,steel?.012:.018)
        m.part(new TorusGeometry(.163,.009,6,32).rotateX(Math.PI/2),steel?metal:wood,0,.148,0)
        drum(steel?metal:wood,0,.365,0,.184,.038,.15)
        m.use('linen','seat')
        m.turned(main,0,0,0,[[0,.374],[.17,.374],[.186,.383],[.193,.406],[.185,.43],[.155,.442],[0,.45]])
        break
      }
      const floor=id==='A09',gaming=id==='A03',mesh=id==='A04'
      const y=floor?.08:.465
      if(!floor) {
        use('metal')
        drum(metal,0,.268,0,.043,.35,.055)
        for(let i=0;i<5;i++){
          const a=i*1.2566,x=.27*Math.sin(a),z=.27*Math.cos(a)
          bar(metal,0,.145,0,x,.077,z,.023)
          // Paired caster wheels share the hub, with a short fork to the spoke.
          const wheel=new CylinderGeometry(.039,.039,.025,12).rotateX(Math.PI/2)
          for(const side of sides)m.part(wheel.clone(),ink,x+side*.019*Math.sin(a),.039,z+side*.019*Math.cos(a),0,a)
          wheel.dispose()
          bar(metal,x,.039,z,x,.081,z,.013)
        }
        for(const s of sides) {
          box(metal,s*.264,y+.099,.02,.029,.225,.04)
          box(ink,s*.264,y+.222,.015,.069,.044,.271,.018)
        }
      }
      use('linen')
      cushion(m,main,0,y,0,.496,.125,.476)
      m.use('linen','back')
      if(mesh) {
        use('metal')
        for(const s of sides)box(metal,s*.209,y+.303,-.22,.032,.535,.06,.015)
        for(let i=0;i<28;i++){
          const t=i/27
          const bow=.052*Math.sin(t*Math.PI*1.36)
          box(ink,0,y+.06+t*.51,-.222+bow,.406,.012,.009)
          for(const s of sides)bar(metal,s*.202,y+.06+t*.51,-.222,s*.202,y+.06+t*.51,-.222+bow,.006)
        }
        box(metal,0,y+.159,-.229,.372,.065,.018,.008)
        m.use('linen','back')
        box(main,0,y+.6,-.228,.29,.135,.11,.04)
      } else {
        const h=gaming?.802:.51
        // The shell narrows at the waist. Roll the wings towards the shoulders.
        const shell=new RoundedBoxGeometry(.461,h,.133,3,.056)
        const points=shell.attributes.position
        for(let i=0;i<points.count;i++){
          const u=points.getX(i)/.231,t=points.getY(i)/h+.5
          const waist=Math.exp(-(((t-.39)/.21)**2))
          const width=gaming?1-.19*waist-.28*t**7:1-.085*waist
          const bow=.052*u*u+.03*Math.sin(t*Math.PI*2)-.046*t
          points.setXYZ(i,points.getX(i)*width,points.getY(i),points.getZ(i)+bow)
        }
        shell.computeVertexNormals()
        m.part(shell,main,0,y+h/2,-.206)
        if(gaming) {
          for(const s of sides) {
            const wing=new SphereGeometry(1,10,16)
            const p=wing.attributes.position
            for(let i=0;i<p.count;i++){
              const t=(p.getY(i)+1)*.5
              const shoulder=Math.exp(-(((t-.76)/.17)**2))
              const reach=.174-.021*Math.sin(Math.PI*t)+.053*shoulder-.055*t**8
              const depth=-.128+.038*Math.sin(6*t)-.041*t
              p.setXYZ(i,s*reach+p.getX(i)*(.039+.027*shoulder),.074+t*.682,depth+p.getZ(i)*.067)
            }
            wing.computeVertexNormals()
            m.use('linen','trim')
            m.part(wing,accent,0,y,0)
            box(ink,s*.081,y+.628,-.192,.101,.062,.023,.011)
            box(accent,s*.217,y+.052,.023,.055,.085,.419,.026)
          }
          m.use('linen','pillow')
          box(ink,0,y+.146,-.091,.35,.15,.101,.042)
          box(ink,0,y+.723,-.165,.32,.121,.105,.044)
        }
        if(floor)for(let i=0;i<4;i++)box(fabric,0,y+.084+i*.114,-.152,.46,.107,.07,.035)
      }
      break
    }
    case 'B': {
      use('linen')
      if(id==='B10') {
        const bag=new SphereGeometry(1,48,26)
        const p=bag.attributes.position
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getZ(i),t=(p.getY(i)+1)/2,a=Math.atan2(z,x)
          const gather=1+.018*Math.sin(a*13+4*t)-.044*Math.cos(a*6)**10
          const lift=Math.max(0,-z)**2*t
          const y=.052+.336*t+.404*lift-.124*t*Math.exp(-4*(x*x+z*z))
          p.setXYZ(i,.413*x*gather,Math.max(0,y-.065*(1-t)),.418*z*gather)
        }
        bag.computeVertexNormals()
        m.part(bag,main,0,0,0)
        break
      }
      const corner=id==='B04',floor=id==='B07',low=id==='B06',n=corner?3:2
      const w=corner?2.38:1.65,h=floor?.1:low?.185:.263,z=corner?.342:0
      if(!floor&&!low){use('wood');legs(wood,w/2-.125,.125,.318);use('linen')}
      box(main,0,h*.69,0,w,h*.68,.82,.04)
      for(let i=0;i<n;i++){
        const x=w*((i+.5)/n-.5),long=i===0&&corner
        if(long)box(main,x,h*.69,.71,w/n,h*.68,.82,.05)
        cushion(m,main,x,h+.084,.055+(long?z:0),w/n-.012,.174,.713+(long?.688:0))
        cushion(m,main,x,h+.356,-.286,w/n-.012,.451,.235)
      }
      if(!floor && !low) {
        use('wood')
        box(wood,0,.114,0,w-.025,.034,.795,.012)
        if(corner) {
          const x=-w/3
          box(wood,x,.114,.743,w/n-.037,.034,.69,.009)
          for(const side of sides)drum(wood,x+side*.305,.058,1.023,.03,.116,.02)
        }
      }
      if(!floor)for(const s of sides)sofaArm(m,main,s*w/2,h+.153,.126,.37,.81)
      cushion(m,accent,w/2-.194,h+.326,-.041,.32,.32,.154,-.21)
      break
    }
    case 'C': {
      const glass=id==='C07',h=id==='C04'?.69:.34
      if(!glass) {
        const oval=id==='C04'
        // Recessed fluted pedestal, shadow gap and a reverse-bevel top.
        use('wood')
        for(const x of oval?[-.26,.26]:[0]){
          const r=oval?.112:.229
          drum(wood,x,.014,0,r+.012,.028)
          const core=new CylinderGeometry(r*.92,r,h-.055,96,1)
          const p=core.attributes.position
          for(let i=0;i<p.count;i++){
            const a=Math.atan2(p.getX(i),p.getZ(i))
            const k=1+.024*Math.cos(24*a)
            p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k)
          }
          core.computeVertexNormals()
          m.part(core,wood,x,h*.5,0)
          drum(wood,x,h-.018,0,r*.87,.035)
        }
        m.use('wood','top')
        const depth=oval?.61:1
        m.part(new CylinderGeometry(.497,.472,.025,64).scale(1,1,depth),body,0,h,0)
        m.part(new CylinderGeometry(.5,.497,.021,64).scale(1,1,depth),body,0,h+.023,0)
        break
      }
      use('metal');legs(metal,.317,h,.181,.021)
      use('wood');box(wood,0,.118,0,.79,.028,.435,.008)
      m.use('glass','top');box('#a6c4cc',0,h,0,1,.033,.57,.012)
      break
    }
    case 'D': {
      const low=id==='D09',gaming=id==='D04',lift=id==='D05',tech=gaming||lift
      const h=low?.32:lift?.91:.715
      const painted=style==='minimal'||style==='korean'
      const steel=tech||style==='modern'||style==='industrial'
      const finish=painted?'paint':'wood',frame=steel?metal:painted?body:wood
      m.use(gaming?'paint':finish,'top')
      box(gaming?ink:body,0,h,0,1.2,.039,.612,painted?.019:.009)
      if(id==='D03')box(body,-.354,h,.634,.492,.039,.656,.009)
      use(steel?'metal':finish)
      box(frame,0,h-.046,-.207,1.08,.055,.037,.003)
      if(tech){
        for(const s of sides) {
          const x=s*.48
          for(const z of [-.24,.24])drum(ink,x,.008,z,.034,.016)
          box(metal,x,.036,0,.082,.04,.582,.012)
          box(metal,x,h-.038,0,.092,.038,.52,.007)
          if(gaming) {
            bar(metal,x,.054,.21,x,h-.046,-.19,.041)
            bar(accent,x,.16,.164,x,h-.15,-.107,.042)
            bar(metal,x,.05,-.202,x,.34,.027,.024)
          } else {
            box(metal,x,.263,0,.081,.434,.095,.006)
            box(ink,x,.476,0,.084,.015,.098,.004)
            box('#989c99',x,.61,0,.068,.263,.082,.005)
            box(metal,x,.794,0,.058,.18,.071,.004)
          }
        }
        box(ink,.38,h-.044,.264,.172,.049,.07,.006)
        box('#384748',.344,h-.044,.301,.067,.024,.004)
        for(let i=0;i<3;i++)face(light,.403+i*.022,h-.044,.302,.006,.004)
        box(metal,0,h-.104,-.236,.814,.021,.121,.007)
        box(metal,0,h-.078,-.289,.814,.062,.012)
      } else {
        for(const side of sides) {
          const x=side*.519
          if(id==='D06' && side===1)continue
          if(style==='japandi'||painted){
            box(frame,x,(h-.032)/2,0,.052,h-.032,.522,.009)
            box(frame,x,h-.033,0,.101,.03,.533,.006)
          }else{
            for(const z of [-1,1]){
              if(steel)box(frame,x,h/2,z*.225,.035,h,.035,.005)
              else bar(frame,x+side*.031,0,z*.258,x,h-.022,z*.208,low?.026:.021)
            }
            box(frame,x,h-.043,0,.056,.052,.486,.006)
            if(steel)box(frame,x,.017,0,.035,.034,.484,.004)
          }
        }
        if(id==='D03')for(const x of [-.538,-.17])box(frame,x,h/2,.912,.044,h,.044,.004)
        if(id==='D01'||low){
          m.use(finish,'front')
          box(body,0,h-.067,.022,.78,.084,.496,.007)
          box(frame,0,h-.042,.271,.258,.013,.012,.004)
        }
      }
      if(id==='D06'||id==='D07') {
        const n=id==='D06'?2:3
        use(finish)
        for(const s of sides) box(wood,s*.582,h+.146*n,-.199,.032,.292*n,.213,.004)
        for(let i=1;i<=n;i++){
          box(body,0,h+.289*i,-.199,1.19,.03,.212,.004)
          box(wood,0,h+.289*i-.055,-.295,1.14,.096,.016)
          if(i>1)box(wood,i%2?.238:-.238,h+.289*i-.144,-.199,.022,.264,.197)
        }
        if(n===2) drawers(.383,.38,h-.019,.55,3)
      }
      break
    }
    case 'E': {
      const bunk=id==='E11',loft=id==='E12'
      if(bunk||loft){
        use('wood');legs(wood,.501,1.76,.995)
        for(const s of sides){
          for(const y of [1.48,1.72])
            box(wood,s*.514,y,0,.042,.068,2,.006)
          for(const z of [-.557,0,.557])box(wood,s*.514,1.545,z,.034,.354,.051,.005)
          box(body,s*.51,1.31,0,.056,.168,2,.007)
          box(wood,0,.266,s*.994,1.001,.126,.043,.004)
        }
        for(const y of [1.48,1.72])box(wood,0,y,-.994,1.002,.068,.041,.006)
        for(const x of [-.387,-.054])box(wood,x,.86,1.041,.043,1.72,.041,.008)
        for(let i=1;i<7;i++)box(body,-.221,i*.241,1.041,.339,.038,.069,.008)
        box(wood,.222,1.694,1.023,.595,.075,.04,.007)
        box(wood,0,.998,-.99,1.001,.096,.038,.006)
      }
      if(id==='E08'){use('wood');legs(wood,.411,.191,.85)}
      if(id==='E07'){
        use('wood');box(wood,0,.181,0,1.03,.362,2)
        box(wood,0,.4,-.99,1.03,.8,.056)
        for(const s of sides)for(const z of [-.47,.47]){
          box(body,s*.516,.186,z,.03,.284,.917)
          box(metal,s*.534,.205,z,.024,.022,.252)
        }
      }
      const y=bunk||loft?1.39:id==='E07'?.383:id==='E08'?.19:id==='E06'?.088:0
      for(const p of bunk?[.24,y]:[y]){
        if(p>0){use('wood');box(body,0,p-.04,0,1.038,.08,2.042,.007)}
        use('linen')
        if(!['E08','E09'].includes(id)){
          bedding(m,main,style==='standard'?light:white,p,true)
        } else {
          box(light,0,p+.094,0,1,.188,2,.053)
          for(const y of [.032,.166])box(main,0,p+y,0,1.008,.009,2.006,.004)
          for(let i=-4;i<=4;i++)box(white,0,p+.186,i*.202,.975,.029,.196,.014)
        }
      }
      break
    }
    case 'F': {
      use('carpet')
      if(id==='F02'){
        box(main,0,.006,0,1,.012,1)
        for(const s of sides)for(const k of [0,.03]){
          box(wood,s*(.46-k),.012,0,.005,.001,.92-k*2)
          box(wood,0,.012,s*(.46-k),.92-k*2,.001,.005)
        }
      }else{
        const shape=new CylinderGeometry(1,1,.013,96)
        const p=shape.attributes.position
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getZ(i),a=Math.atan2(x,z)
          const r=id==='F06'?1+.089*Math.cos(6*a)+.055*Math.sin(3*a):id==='F07'?1+.169*Math.sin(8*a):1
          p.setXYZ(i,x*r,p.getY(i),z*r)
        }
        shape.computeVertexNormals()
        m.part(shape,main,0,.0065,0)
        m.use('carpet','trim')
        if(id==='F07')drum(accent,0,.013,0,.385,.001)
        else if(id!=='F06')m.part(new TorusGeometry(.905,.008,6,80).rotateX(Math.PI/2),wood,0,.012,0)
      }
      break
    }
    case 'G': {
      const steel=['G05','G09','G16'].includes(id),c=steel?metal:wood
      use(steel?'metal':'wood')
      if(id==='G08'){
        drawers(0,1,1.5,.55,6)
        box(c,0,-.043,0,.912,.086,.49,.008)
        m.use('wood','top')
        box(body,0,1.517,0,1.018,.034,.585,.006)
        break
      }
      if(id==='G16'||id==='G09'){
        const rack=id==='G09'
        for(const s of sides){
          for(const z of sides){
            face(ink,s*.438,0,z*.186,.054,.034)
            face(metal,s*.438,0,z*.209,.021,.015)
            bar(metal,s*.438,.015,z*.186,s*.438,.101,z*.186,.014)
            if(!rack)bar(metal,s*.47,.09,z*.21,s*.47,1.25,z*.21,.017)
          }
          if(rack) {
            bar(metal,s*.457,.102,0,s*.457,1.55,0,.017)
            bar(metal,s*.457,.1,-.216,s*.457,.1,.216,.019)
          }
        }
        if(rack){
          bar(metal,-.49,1.55,0,.49,1.55,0,.017)
          for(const s of sides)bar(accent,s*.48,1.55,0,s*.5,1.55,0,.025)
          m.use('wood','top')
          for(let i=0;i<7;i++)box(body,0,.112,(i-3)*.063,.879,.029,.053,.004)
        }else{
          for(const y of [.1,.575,1.05]){
            m.use('paint','front')
            box(body,0,y,0,.97,.027,.438,.009)
            for(const s of sides){
              box(body,0,y+.062,s*.215,.968,.124,.012,.005)
              box(body,s*.478,y+.062,0,.012,.124,.43,.005)
            }
          }
          use('metal')
          for(const s of sides)bar(c,s*.47,1.25,-.21,s*.47,1.25,.21,.018)
        }
        break
      }
      legs(c,.47,1.6,.21)
      const n=id==='G04'||id==='G03'?4:5
      for(let i=0;i<n;i++){
        const y=.06+i*1.51/Math.max(1,n-1)
        if(steel)m.use('wood','top')
        box(steel?body:c,0,y,0,1,.035,.47,.005)
        use(steel?'metal':'wood')
        if(steel)for(const s of sides) box(metal,0,y-.03,s*.204,.978,.032,.024)
        if(id==='G06')for(const s of sides)box(wood,s*.47,y+.047,0,.041,.072,.445,.005)
      }
      if(steel)bar(metal,-.47,.07,-.21,.47,1.49,-.21,.007)
      if(steel)bar(metal,.47,.07,-.21,-.47,1.49,-.21,.007)
      if(!steel){
        for(const s of sides){
          if(id!=='G06')box(c,s*.47,.8,0,.05,1.6,.46,.004)
          if(id==='G04')box(c,s*.16,.8,0,.037,1.6,.46)
          if(id==='G02'){
            m.use('wood','front')
            box(body,s*.25,.8,.25,.493,1.58,.04,.007)
            for(let i=0;i<20;i++){
              const x=s*(.078+i*.021)
              m.part(new CylinderGeometry(.009,.009,1.49,8),body,x,.8,.27)
            }
            use('metal')
            for(const y of [.7,.9])bar(metal,s*.044,y,.267,s*.044,y,.302,.006)
            bar(metal,s*.044,.66,.302,s*.044,.94,.302,.009)
            use('wood')
          }
        }
        if(id!=='G06')m.backPanel(c,0,.8,-.225,.96,1.6,.02,n-1)
        if(id==='G04'||id==='G03'){
          m.use('wood','front')
          for(const s of sides){
            const w=id==='G04'?.281:.87,x=id==='G04'?s*.31:0
            const y=s<0?.309:1.313
            box(body,x,y,.21,w,.446,.046,.006)
            box(wood,x,y+.128,.242,.136,.025,.024,.006)
            if(id==='G03')break
          }
        }
      }
      break
    }
    case 'H': {
      if(id==='H05'||id==='H06'){
        const tall=id==='H05',w=tall?1.6:1,h=tall?.208:.24
        const fluted=style==='natural'||style==='japandi'||style==='standard'
        use('wood')
        box(wood,0,h/2,-.014,w,h,.298,.006)
        m.use('wood','top')
        box(body,0,h+.01,0,w+.012,.024,.339,.005)
        for(const s of sides) {
          m.use('wood','front')
          const x=s*w*.301
          box(body,x,h*.51,.144,w*.387,h-.014,.022,.005)
          if(fluted)for(let j=-10;j<=10;j++)box(wood,x+w*.018*j,h*.51,.159,w*.009,h-.024,.013)
          else box(metal,x,h-.029,.163,w*.182,.009,.018)
          if(tall){
            use('wood')
            for(const dx of [-.142,.142])box(wood,s*.652+dx,.608,-.02,.021,.78,.263)
            m.backPanel(wood,s*.652,.608,-.141,.286,.776,.018,4)
            for(let j=1;j<=3;j++)box(body,s*.652,.216+j*.197,-.024,.275,.017,.266)
            m.use('wood','front')
            box(body,s*.652,.314,.111,.258,.174,.021,.004)
          }
        }
        use('wood')
        box(ink,0,h*.5,.138,w*.204,h-.019,.012)
        box(body,0,h*.5,.154,w*.204,.012,.036)
        if(tall){
          box(body,0,1,0,w,.032,.314,.005)
          box(wood,0,.603,-.149,1.02,.76,.012)
          for(let j=-20;j<=20;j++)box(body,j*.024,.603,-.137,.017,.76,.015)
          box(wood,0,.012,0,1.52,.055,.285,.005)
        }
      }else{
        use('metal')
        if(id==='H03'){
          box(metal,0,.02,0,.65,.04,.43)
          box(metal,0,.48,-.09,.14,.94,.05)
        }
        box(ink,0,.96,0,1,.58,.06,.012)
        box(metal,0,.678,.032,.994,.015,.006,.002)
        box('#9caba7',0,.678,.036,.044,.004,.002)
        if(id==='H03'){
          box(wood,0,.341,.03,.635,.023,.308,.006)
          for(const s of sides)box(metal,s*.25,.033,0,.102,.039,.384,.008)
        }
        use('glass');box(screen,0,.96,.032,.98,.55,.01)
      }
      break
    }
    case 'I':return lightingModel(id,style)
    case 'K': {
      use('ceramic')
      const high=style==='hotel'||style==='modern'
      const glaze=high?metal:style==='minimal'||style==='nordic'?light:body
      m.turned(glaze,0,0,0,[[0,0],[.136,0],[.14,.021],[.169,.026],[.185,.05],
        [high?.217:.199,.19],[.22,.278],[.224,.303],[.209,.307],[.203,.268],[0,.268]])
      drum(high?accent:wood,0,.031,0,.169,.009)
      if(style==='japandi'||style==='natural'){
        for(let j=0;j<7;j++)drum(wood,0,.061+j*.031,0,.189+j*.005,.006)
      }
      use('paint')
      drum('#493b32',0,.28,0,.207,.02)
      use('leaf')
      if(id==='K06'){
        ball(leaf,0,.59,0,.092,.36,.092)
        for(const s of sides){
          bar(leaf,0,.49,0,s*.17,.56,0,.045)
          ball(leaf,s*.17,.62,0,.048,.12,.048)
        }
      }else plantCrown(m,id,leaf,wood)
      break
    }
    case 'L': {
      use('metal')
      if(id==='L01'||id==='L02'){
        box(ink,0,.5,0,.5,1,1,.022)
        for(const x of sides)box(metal,x*.173,-.012,0,.082,.035,.862,.006)
        for(let i=0;i<10;i++)box('#424952',0,1.001,i*.057-.28,.354,.004,.024)
        face(accent,.185,.938,.506,.018)
        if(id==='L02')for(const y of [.2,.5,.8]){
          face('#424859',0,y,.51,.147)
          m.part(new TorusGeometry(.128,.015,6,32),y===.5?'#c071ec':'#6ee4ec',0,y,.53)
        }
        else {
          box(metal,0,.85,.51,.36,.03,.02)
          for(let i=0;i<17;i++)box('#404747',i*.024-.192,.376,.501,.012,.63,.006)
        }
        use('glass')
        for(const s of sides)box(screen,s*.251,.503,0,.008,.938,.934)
      }else if(id==='L07'){
        drum(metal,0,.024,0,.114,.048)
        bar(ink,0,0,0,0,.75,0,.055)
        for(const [x,y] of [[0,.5],[.55,.86]])face(accent,x,y,0,.063,.129)
        bar(metal,0,.5,0,.55,.86,0,.047)
        box(ink,.55,.86,.05,.22,.22,.06)
      }else if(id==='L09'){
        box(ink,0,.01,0,1,.02,1,.01)
        ball(metal,.05,.09,0,.14,.12,.25)
        box(ink,.05,.2,-.09,.03,.04,.07)
        box(ink,.05,.195,-.146,.008,.013,.113)
        for(const s of sides)box(accent,0,.021,s*.482,.966,.003,.006)
      }else{
        if(id==='L08'||id==='L03'){
          box(metal,0,.02,0,1,.04,.56,.016)
          const laptop=id==='L03'
          const keycap=style==='nordic'||style==='minimal'||style==='korean'?light:ink
          m.use('paint','trim')
          for(let i=0;i<5;i++)for(let j=-6;j<=6;j++){
            const space=i===4 && Math.abs(j)<=2
            if(space&&j!==0)continue
            box(i===0&&j===-6||i===2&&j===6?accent:keycap,j*.073,.049,i*(laptop?.059:.093)-.202,
              space?.357:.065,.025,laptop?.051:.079,.005)
          }
          if(laptop){
            use('metal')
            box('#87908f',0,.041,.159,.343,.006,.168,.003)
            for(const s of sides)bar(ink,s*.24,.048,-.251,s*.415,.048,-.251,.023)
          }
        }else{
          box(metal,0,.015,0,.51,.03,.34,.012)
          if(id==='L06') {
            box(metal,0,.222,-.104,.069,.419,.068,.008)
            box(metal,0,.401,-.094,1.077,.046,.05,.006)
          }
        }
        if(id!=='L08')for(const x of id==='L06'?[-.51,.51]:[0]){
          const y=id==='L03'?.328:.52,z=id==='L03'?-.26:0
          use('metal')
          if(id!=='L03'){
            if(id!=='L06')box(metal,x,.21,-.05,.08,.42,.07,.008)
            box(ink,x,.44,-.05,.187,.161,.087,.01)
          }
          box(ink,x,y,z,1,.56,.042,.01)
          box(metal,x,y-.262,z+.022,.983,.028,.009)
          face('#90bea8',x+.432,y-.262,z+.028,.004,.002)
          use('glass');box(screen,x,y+.009,z+.022,.975,.51,.006)
        }
      }
      break
    }
    case 'M': {
      use('wood')
      if(id==='M13'){
        box(ink,0,0,0,1,.4,.23,.04)
        for(const x of [-.36,-.16,.16,.36]){
          for(const s of sides)for(const t of sides)box(light,x+s*.064,t*.07,.12,.012,.12,.01)
          for(const y of [-.14,0,.14])box(light,x,y,.12,.12,.012,.01)
        }
        for(const s of sides)face(light,0,s*.06,.12,.014)
      }else if(['M01','M02','M03','M04'].includes(id)){
        const round=id==='M03',wave=id==='M04',arch=id==='M02'
        const slim=style==='modern'||style==='hotel'||style==='industrial'
        const rim=slim?.021:wave?.064:.037
        function panel(inset:number,depth:number,z:number,color:string){
          const shape=new Shape(),r=.5-inset
          if(round)shape.absarc(0,0,r,0,2*Math.PI,false)
          else if(wave){
            for(let i=0;i<96;i++){
              const a=i*Math.PI/48,t=Math.sin(a)
              const x=r*Math.cos(a)*(.96+.095*Math.cos(6*a))+.067*Math.sin(5*t)
              const y=(.877-inset)*t
              if(i===0)shape.moveTo(x,y)
              else shape.lineTo(x,y)
            }
          }else{
            shape.moveTo(-r,inset)
            shape.lineTo(r,inset)
            if(arch) shape.absarc(0,2.32,r,0,Math.PI,false)
            else {
              shape.lineTo(r,2.89-inset)
              shape.lineTo(-r,2.89-inset)
            }
          }
          shape.closePath()
          const edge=inset?.003:.009
          const g=new ExtrudeGeometry(shape,{depth,curveSegments:32,bevelSegments:2,bevelThickness:edge,bevelSize:edge})
          m.part(g,color,0,0,z)
        }
        use(slim?'metal':'wood')
        panel(0,.056,0,slim?metal:wood)
        use('glass')
        panel(rim,.008,.065,'#bcc9ce')
      }else{
        const wide=id==='M05'
        if(id==='M07')bar(wood,0,.6,0,0,0,-.32,.04)
        box(wood,0,.5,0,1,1,.055,.012)
        for(const s of sides){
          box(wood,0,.5+s*.485,.037,.96,.029,.022)
          box(wood,s*.485,.5,.037,.029,.998,.022)
        }
        use('paint')
        box(white,0,.5,.03,.94,.94,.012)
        box(light,0,.5,.037,.816,.816,.006)
        m.use('paint','trim')
        if(!wide){
          ball(leaf,-.132,.579,.042,.201,.212,.004,-.33)
          ball(accent,.176,.405,.051,.143,.247,.004,-.44)
          for(let j=0;j<6;j++){
            const arc=new TorusGeometry(.146+j*.019,.005,4,30,Math.PI*1.44)
            m.part(arc,metal,.02,.519,.06,.31)
          }
          break
        }
        ball(accent,.157,.661,.041,.096,.14,.003)
        for(let i=0;i<3;i++){
          const fill=new Shape()
          const y=.316-i*.069
          fill.moveTo(-.405,.095)
          fill.lineTo(.405,.095)
          fill.lineTo(.405,y+.067)
          fill.bezierCurveTo(.127,y-.13,-.034,y+.28,-.405,y+.018)
          fill.closePath()
          m.part(new ExtrudeGeometry(fill,{depth:.002,bevelEnabled:false}),[body,leaf,metal][i],0,0,.046+i*.004)
        }
      }
      break
    }
    case 'N': {
      const shell=style==='standard'?'#edece6':profiles[style].appliance
      use('paint')
      if(id==='N12'||id==='N13'){
        const small=id==='N13',y=small?.462:.781
        drum(shell,0,.026,0,.268,.052,.284)
        bar(metal,0,.044,-.092,0,y,-.092,.029)
        face(shell,0,y,-.106,.139,.183)
        for(let j=0;j<5;j++){
          const a=j*Math.PI*.4
          ball('#919897',.145*Math.cos(a),y+.145*Math.sin(a),0,.163,.087,.023,a+.43)
        }
        use('metal')
        for(const z of [-.036,.052])m.part(new TorusGeometry(.326,.009,5,36),metal,0,y,z)
        for(let i=0;i<32;i++){
          const a=i*Math.PI/16
          bar(metal,0,y,.133,.326*Math.cos(a),y+.326*Math.sin(a),.052,.0035)
        }
        face(shell,0,y,.139,.071)
        face(accent,0,y,.151,.035,.006)
        for(let i=-1;i<=1;i++)drum(metal,i*.049,.058,.167,.013,.014)
      }else if(id==='N14'){
        drum(ink,0,.054,0,.482,.108)
        drum(shell,0,.128,0,.5,.108,.498)
        drum(shell,0,.188,0,.474,.023,.49)
        drum(metal,0,.214,-.192,.124,.045)
        drum(shell,0,.242,-.192,.118,.017)
        box(ink,0,.117,.496,.147,.039,.009,.004)
        for(const x of sides)drum(metal,x*.042,.204,.216,.021,.009)
      }else if(id==='N11'){
        m.turned(shell,0,0,0,[[0,.035],[.373,.035],[.421,.104],[.436,.317],[.385,.58],[.231,.791],[.161,.94],[.152,.982],[.073,.982],[.073,.903]])
        use('wood');drum(wood,0,.038,0,.381,.076,.365)
        drum(ink,0,.928,0,.077,.029)
        face(accent,0,.247,.431,.022)
      }else if(id==='N07'){
        box(shell,0,.293,0,.91,.551,.99,.189)
        box(ink,0,.544,0,.894,.039,.96,.017)
        box(shell,0,.614,0,.909,.137,.984,.061)
        use('glass')
        box(screen,0,.686,.167,.463,.013,.223,.006)
        box('#86a6a0',0,.695,.156,.143,.006,.078)
        drum(metal,0,.688,-.297,.114,.023)
        box(metal,0,.481,.495,.249,.069,.025,.012)
      }else if(id==='N08'){
        m.turned(shell,0,0,0,[[0,.036],[.33,.036],[.374,.088],[.371,.298],[.301,.684],[.272,.751],[0,.751]])
        drum(ink,0,.036,0,.376,.072)
        drum(wood,0,.764,0,.267,.048,.281)
        drum(metal,0,.816,0,.069,.076)
        for(const [a,b,c,d] of [[.293,.639,.552,.594],[.552,.594,.52,.178],[.52,.178,.337,.168]])
          bar(wood,a,b,0,c,d,0,.043)
        bar(shell,-.25,.392,0,-.62,.764,0,.063)
        drum(ink,-.62,.782,0,.063,.032)
      }else if(id==='N09'){
        box(ink,0,.5,-.19,.62,1,.32,.03)
        for(const y of [.06,.84])box(shell,0,y,0,.65,y>.5?.29:.09,.71,.03)
        use('metal')
        for(let i=-5;i<=5;i++)box(metal,i*.05,.111,.129,.024,.012,.418)
        drum(metal,0,.65,.16,.094,.13)
        bar(wood,.062,.632,.191,.316,.632,.29,.029)
        for(const s of sides)face(metal,s*.196,.854,.367,.047,.035)
        use('ceramic')
        m.turned(light,0,.116,.16,[[0,0],[.086,0],[.114,.048],[.132,.226],[.116,.226],[.106,.182],[0,.174]])
        m.part(new TorusGeometry(.061,.014,6,20),light,.133,.251,.16)
        drum('#54311f',0,.302,.16,.111,.005)
      }else{
        box(shell,0,.5,0,1,1,.8,.047)
        if(id==='N01'){
          for(const y of [.32,.825]){
            box(shell,0,y,.43,.98,y<.5?.624:.34,.09,.026)
            box(metal,-.33,y,.494,.032,.192,.044,.011)
          }
          box(ink,0,.644,.424,.92,.014,.075)
        }else if(id==='N05'||id==='N06'){
          const oven=id==='N06'
          box(ink,-.095,.5,.4,.76,.89,.07,.016)
          use('glass');box(screen,-.095,.5,.44,.66,.71,.02,.009)
          use('metal')
          if(oven){
            for(const s of sides)box(metal,-.095+s*.256,.868,.492,.027,.041,.123)
            box(wood,-.095,.868,.546,.647,.041,.034,.011)
            for(const y of [.255,.31])box(metal,-.095,y,.454,.579,.012,.006)
          }else box(metal,.206,.5,.477,.035,.604,.054,.012)
          for(const y of [.3,.69]){
            face(metal,.38,y,.43,.07,.07)
            face(shell,.38,y,.469,.056,.017)
          }
        }else if(id==='N10'){
          for(let i=0;i<18;i++)box('#626962',0,.086+i*.026,.401,.846,.008,.009)
          box(ink,0,1,-.113,.831,.018,.374,.008)
          for(let j=-3;j<=3;j++)box(metal,0,1.014,-.113+j*.048,.826,.014,.013)
          face('#75968f',0,.751,.401,.045)
        }else if(id==='N03'){
          box(ink,0,1,-.033,.947,.056,.704,.024)
          use('glass');box(screen,0,1.03,-.041,.834,.014,.573,.006)
          box(metal,0,1.016,.328,.422,.024,.056)
        }else{
          box(metal,0,1,0,.996,.066,.796,.025)
          box(wood,0,1.038,0,.881,.023,.694,.009)
          box(metal,0,.057,.43,.27,.046,.144,.015)
        }
      }
      break
    }
    default:return
  }
  return m.mesh()
}
