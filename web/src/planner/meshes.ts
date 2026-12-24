import { defaultBulb, type Bulb } from './viewSettings.ts'
import { Box3, Color, CylinderGeometry, CatmullRomCurve3, TubeGeometry, Vector3, TorusGeometry, MeshStandardMaterial, type Mesh } from 'three'
import type { Model } from '../room/geometry.ts'
import { Parts, type Run } from './parts.ts'
import { projectUV, type Surfaces } from './surfaces.ts'
import { library, materials } from './catalog.ts'
import { collection } from './collection.ts'
import { variantMesh } from './variantMesh.ts'
import { baseOf } from './variants.ts'
import type { Item } from './types.ts'
export { fixtureMesh } from './joinery.ts'

function baseMesh(id:string,raisedTap:boolean) {
  const [, ,w,d,h]=library[id]
  if(id==='shelf') {
    // Offset dividers, recessed plinth and a narrow reveal beneath the crown.
    const unit=new Parts()
    unit.use('wood')
    unit.box('#604534',0,.043,0,w-.09,.086,d-.065)
    unit.backPanel('#9f7654',0,.93,-.182,w-.03,1.684,.018,5)
    for(const side of [-1,1])unit.box('#c3966b',side*(w-.031)/2,.928,0,.031,1.69,d,.004)
    for(let row=0;row<=5;row++){
      const y=.1+row*.335
      unit.box('#e2bb8a',0,y,0,w-.056,.028,d-.004,.004)
      if(row===5)break
      const sign=row%2?1:-1
      if(row!==2)unit.box('#c3966b',sign*.118,y+.168,-.006,.023,.311,d-.024,.003)
      // Clothbound volumes with contrasting page blocks and small foil labels.
      unit.use('wood','trim')
      for(let j=0;j<5;j++){
        const x=sign*(.374-j*.044),height=.21+.046*Math.cos(row*3+j)
        const c=['#746c58','#efe4cb','#564338','#9c6447','#394b49'][(row+j)%5]
        unit.box(c,x,y+.014+height/2,.022,.041,height,.214)
        unit.box('#e8d8bb',x,y+.014+height,.021,.035,.002,.207)
        unit.box('#d9bc8f',x,y+.054,.13,.029,.005,.002)
      }
      unit.use('wood')
    }
    unit.box(library[id][5],0,1.794,0,w,.012,d,.004)
    return unit.mesh()
  }
  const m=new Parts(), main=library[id][5], cream='#f7f4e8', dark='#52483b'
  switch(id) {
    case 'cylinder':
      m.part(new CylinderGeometry(.5,.5,1,48),main,0,.5,0)
      break
    case 'rug':
      m.use('carpet')
      m.box(main,0,h/2,0,w,h,d,.005)
      m.use('carpet','trim')
      for(const s of [-1,1]) {
        for(const inset of [.044,.078]) {
          const trim=inset<.05?'#a48a71':'#efe4cd'
          m.box(trim,s*(w/2-inset),h,0,.012,.001,d-2*inset+.012)
          m.box(trim,0,h,s*(d/2-inset),w-2*inset-.012,.001,.012)
        }
        for(let i=0;i<54;i++) {
          const z=(i-26.5)*d/55
          m.box('#ede2cc',s*(w/2+.012),.003,z,.039+.006*Math.cos(i*9),.005,.012)
        }
      }
      break
    case 'tv':
      m.box(main,0,.42,0,w,.6,.07,.018)
      m.use('glass')
      m.box('#202931',0,.42,.036,w-.04,.56,.004)
      m.use('metal')
      for(const side of [-1,1]) for(const dir of [-1,1]){
        const foot=new CylinderGeometry(.011,.007,.19,10).rotateX(dir*.77).rotateZ(side*.45)
        m.part(foot,dark,side*.389,.063,dir*.062)
      }
      m.box(dark,0,.122,.035,1.1,.011,.012,.003)
      m.box('#9aa3a0',0,.122,.042,.038,.005,.002)
      break
    case 'closet':
      m.use('wood')
      m.box(main,0,h/2,-.02,w,h,d-.04)
      for(const sign of [-1,1]) {
        m.use('wood')
        m.use('wood','front')
        m.box(main,sign*w/4,h/2,d/2-.024,w/2-.012,h-.05,.034,.008)
        for(const x of [.052,w/2-.052])m.box(main,sign*x,h/2,d/2-.004,.021,h-.119,.011,.003)
        for(const y of [.086,h-.086])m.box(main,sign*w/4,y,d/2-.004,w/2-.104,.021,.011,.003)
        m.use('metal')
        for(const y of [.83,1.17]) m.box(dark,sign*.092,y,d/2+.008,.013,.014,.034)
        m.part(new CylinderGeometry(.009,.009,.442,12),dark,sign*.092,1,d/2+.024)
      }
      break
    case 'kitchen':
      m.use('wood')
      m.box(dark,0,.051,-.022,w-.087,.102,d-.071)
      m.box(main,0,.44,0,w,.72,d)
      m.use('ceramic','top')
      m.box(cream,0,.825,0,w+.02,.05,d+.02,.01)
      for(let i=0;i<4;i++) {
        const rows=i<2?1:3
        for(let j=0;j<rows;j++){
          const y=.082+.71*(j+.5)/rows
          m.use('wood','front')
          m.box(main,(i-1.5)*.53,y,d/2,.52,.71/rows-.009,.029,.006)
          m.use('metal')
          m.box(dark,(i-1.5)*.53,y+.355/rows-.033,d/2+.018,.312,.013,.024,.004)
        }
      }
      m.box('#a5aaa7',-.56,.853,.044,.73,.012,.433,.006)
      m.box('#687472',-.56,.86,.044,.684,.006,.39,.003)
      m.box('#939b99',-.56,.864,.044,.624,.004,.338,.002)
      m.part(new CylinderGeometry(.036,.036,.006,20),dark,-.56,.867,.044)
      if(raisedTap){
        const spout=[[-.234,.854],[-.234,1.082],[-.218,1.154],[-.144,1.191],[-.052,1.158],[-.035,1.077]]
        m.part(new TubeGeometry(new CatmullRomCurve3(spout.map(([z,y])=>new Vector3(-.56,y,z))),24,.013,10),'#979b99',0,0,0)
        m.part(new CylinderGeometry(.029,.029,.117,20),dark,-.56,.909,-.234)
        m.box(dark,-.515,.949,-.234,.11,.014,.014,.005)
      }else{
        m.part(new CylinderGeometry(.034,.034,.016,20),dark,-.56,.858,-.234)
      }
      m.use('glass')
      m.box('#353737',.58,.853,0,.66,.012,.46)
      for(const x of [.4,.76]) m.part(new TorusGeometry(.129,.002,4,40).rotateX(Math.PI/2), '#afb2b0',x,.862,0)
      break
    default: m.box(main,0,.5,0,1,1,1)
  }
  return m.mesh()
}

function restyle(mesh:ReturnType<Model['mesh']>,item:Item) {
  const id=item.modelId
  const {main,wood,accent,light,metal}=materials(id,item.style)
  const tones=new Map<string,string>([
    ['#c3966b',wood],['#926545',wood],['#e2bb8a',wood],['#eac69b',main],
    ['#52483b',metal],['#b98555',accent],['#efb453',accent],['#e8b372',accent],
    ['#fff6e1',light],['#f7f4e8',light],['#a7c4b8',light],['#ca815e',wood],
    ['#91b571',main],['#456d5d',id==='plant'?main:metal],[library[id][5],main]
  ])
  const c=new Color(), colors=mesh.geometry.attributes.color
  for(let i=0;i<colors.count;i++) {
    c.fromBufferAttribute(colors,i)
    const replacement=tones.get('#'+c.getHexString())
    if(!replacement) continue
    c.set(replacement)
    colors.setXYZ(i,c.r,c.g,c.b)
  }
}

export function objectMesh(item:Item) {
  const extra=variantMesh(item)??collection(baseOf(item.modelId),item.style,item.modelId==='E01')
  const mesh=extra??baseMesh(item.modelId,hasTap(item))
  if(!extra && item.style!=='standard') restyle(mesh,item)
  const {min,max}=new Box3().setFromObject(mesh,true)
  const size=max.clone().sub(min)
  const center=min.clone().lerp(max,.5)
  mesh.geometry.translate(-center.x,-min.y,-center.z)
  mesh.geometry.scale(1/size.x,1/size.y,1/size.z)
  const colors=mesh.geometry.attributes.color
  const source=new Color(materials(item.modelId,item.style).main), target=new Color(item.color)
  const c=new Color()
  // Keep the original palette until edited. Tint every part, retaining its
  // tonal contrast so feet, panels and upholstery remain distinguishable.
  const light=(v:Color)=>.2126*v.r+.7152*v.g+.0722*v.b
  const base=light(source), white=new Color(1,1,1)
  if(item.partColors || !source.equals(target)) {
    const runs:Run[]=mesh.geometry.userData.finishes??[{first:0,end:colors.count,zone:'paint'}]
    for(const {first,end,zone} of runs) {
      const override=item.partColors?.[zone]
      if(!override && source.equals(target)) continue
      const tint=override ? new Color(override) : target
      // Local overrides retain seam/edge shading independently of the body colour.
      let origin=base
      if(override) {
        origin=0
        for(let i=first;i<end;i++) origin=Math.max(origin,light(c.fromBufferAttribute(colors,i)))
      }
      for(let i=first;i<end;i++) {
        const diff=light(c.fromBufferAttribute(colors,i))-origin
        if(diff>0) c.copy(tint).lerp(white,Math.min(.48,diff*.7))
        else c.copy(tint).multiplyScalar(Math.max(.12,(origin+diff+.04)/(origin+.04)))
        colors.setXYZ(i,c.r,c.g,c.b)
      }
    }
  }
  // Fade light towards the back of enclosed shelves. Skip exterior faces,
  // doors and the back panel itself, which carries its own row shadows.
  const id=item.modelId
  if(id==='shelf'||id==='G03'||id==='G04'||id==='H05'){
    const {position,normal}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      if(y>.986||y<.05||z>=.32||Math.abs(normal.getZ(i))>.7)continue
      if(id==='H05' && (Math.abs(x)<.31||y<.22))continue
      if(Math.abs(x)>.47 && x*normal.getX(i)>0)continue
      const depth=(.32-z)/.82
      const shade=1-depth*(normal.getY(i)<-.5?.46:.31)
      colors.setXYZ(i,colors.getX(i)*shade,colors.getY(i)*shade,colors.getZ(i)*shade)
    }
  }
  mesh.userData.key=item.id
  mesh.userData.modelId=item.modelId
  transform(mesh,item)
  return mesh
}

// Scope the templates to one edit. Repeated chairs etc. can skip construction
// while keeping independent UVs, colours, lamp state and material lifetimes.
// Keep counter-height kitchens in older plans at their original working height.
const hasTap=(item:Item)=>item.modelId==='kitchen' && !!item.raisedTap
export const appearance=(item:Item)=>JSON.stringify([item.modelId,hasTap(item),item.style,item.color,item.fabric,item.partColors])
export function meshBatch(surfaces:Surfaces) {
  const templates=new Map<string,Mesh>()
  return (item:Item):Mesh=>{
    const key=appearance(item)
    const source=templates.get(key)
    if(!source) {
      const mesh=objectMesh(item)
      surfaces.finish(mesh,item)
      templates.set(key,mesh)
      return mesh
    }
    const mesh=source.clone()
    mesh.geometry=source.geometry.clone()
    mesh.material=Array.isArray(source.material) ? source.material.map(m=>m.clone()) : source.material.clone()
    mesh.userData.key=item.id
    transform(mesh,item)
    return mesh
  }
}

// Only the shade brightens. Its unlit vertex colours include the user's custom tint.
export function lightShade(mesh:Mesh,indoor:boolean,setting:Bulb=defaultBulb) {
  const data=mesh.userData
  const level=indoor && setting.on ? setting.brightness/100 : 0
  const on=level>0
  if(data.shadeStart===undefined || (!!data.lit===on && (!on ||
      data.level===level && data.tint===setting.color))) return
  data.level=level
  data.tint=setting.color
  const rgb=new Color(setting.color).toArray()
  const colors=mesh.geometry.attributes.color
  const offset=data.shadeStart
  data.unlit??=colors.array.slice(offset)
  for(let i=0;i<data.unlit.length;i++) {
    const value=data.unlit[i]
    colors.array[offset+i]=on ? value*(1+.15*level)+.82*level*rgb[i%3] : value
  }
  colors.needsUpdate=true
  for(const m of [mesh.material].flat()) {
    if(m instanceof MeshStandardMaterial && m.name==='shade') {
      m.emissive.set(on ? setting.color : 0)
      m.emissiveIntensity=.56*level
    }
  }
  data.lit=on
}
export function transform(mesh:Mesh,item:Item) {
  if(mesh.geometry.attributes.uv && (Math.abs(mesh.scale.x)!==item.width || mesh.scale.y!==item.height || mesh.scale.z!==item.depth))
    projectUV(mesh.geometry,item.width,item.height,item.depth)
  mesh.position.set(item.position.x,item.position.y,-item.position.z)
  mesh.scale.set(item.mirrored?-item.width:item.width,item.height,item.depth)
  mesh.rotation.y=item.rotation*Math.PI/180
}

