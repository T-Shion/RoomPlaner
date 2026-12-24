import { remount } from './art.ts'
import { itemFor, opening } from './catalog.ts'
import { makeRoom, wallsFor } from './polygon.ts'
import { tatamiSize } from './edgeEdit.ts'
import { ceiling } from './variants.ts'
import type { Style, RoomData } from './types.ts'
import { type Lighting, standingHeight } from './viewSettings.ts'

// Top objects are specified in the host's local frame. Resolve once so everything
// remains an independently editable catalog item after opening a room.
type Top=[string,number,number,number?]
type Piece=[string,number,number,number?,number?,Top[]?]
type Layout={
  mirror?:boolean,name:string,mats:number,width:number,style:Style,floor:string,wall:string,
  time:Lighting['daylight'],curtain:string,window:[number,number],door:number,
  items:Piece[]
}
const side=(x:number,z:number,id:string):Piece=>['bedside',x,z,0,0,[[id,0,0]]]
const tea:Top[]=[['coffee',.22,-.04,-8],['books',-.26,.04,9]]
const work:Top[]=[['L03',0,0],['K07',-.42,.12],['pens',.38,-.04,-6]]
export const layouts:Layout[]=[
  {name:'ひとり暮らしの書斎',mats:6,width:3.6,style:'nordic',floor:'#dfc5a3',wall:'#faf7ee',
    time:'day',curtain:'J02',window:[.33,1.45],door:-.2,items:[
      ['E01',-1.23,.19,180],side(-.48,1.03,'I11'),['D01',1.43,.67,270,0,work],['A02',.77,.64,90],
      ['G03',1.53,-.72,270,0,[['K07',0,0]]],['K08',1,-1.05],['F03',.12,-.06],['basket',-.98,-1.09],['slippers',-.51,-.57,15],
      ['M06',-1.77,.17,90,1.04],['clock',-1.25,1.31,0,1.56],['I02',.57,-.42]]},
  {mirror:true,name:'夜を楽しむゲーム部屋',mats:8,width:4.32,style:'industrial',floor:'#9d806a',wall:'#b5b6b7',
    time:'night',curtain:'J05',window:[.23,1.7],door:-.22,items:[
      ['E01',-1.57,.34,180],side(-.78,1.15,'I12'),
      ['D04',1.74,.68,270,0,[['L05',.14,.16],['L08',.14,-.16],['L09',.52,-.14],['L02',-.55,.04]]],
      ['A03',.93,.66,90],['shelf',1.86,-.77,270,0,[['M13',-.19,0],['headset',.18,0]]],['armchair',.66,-.97,180],
      ['K08',-.98,-1.16],['F02',.16,.05],['basket',1.32,-1.18],['M06',-1.46,1.46,0,1.06],
      ['I05',.72,.4,90]]},
  {name:'余白のあるリビング',mats:10,width:4.5,style:'japandi',floor:'#d9c4a7',wall:'#f2eee5',
    time:'dusk',curtain:'J07',window:[.05,2.02],door:-1.68,items:[
      ['rug',0,.24],['B06',0,1.22],['low',0,.21,0,.015,tea],['media',.19,-1.49,180,.0,[['tv',0,0]]],
      ['K04',-1.79,1.34],['armchair',1.6,.02,270],['shelf',1.94,1.18,270],side(-1.19,1.27,'I13'),
      ['basket',1.66,-1.18],['M05',-2.21,.08,90,1.02],['I02',.02,.24],
      ['cabinet',-1.91,.2,90,0,[['branches',-.29,0],['knot',.24,0],['diffuser',.022,-.113]]]]},
  {name:'ふたりのリビングダイニング',mats:12,width:5.4,style:'natural',floor:'#cda77d',wall:'#fdf9f0',
    time:'day',curtain:'J02',window:[-.83,2.12],door:-2.13,items:[
      ['rug',-.86,.15],['sofa',-.86,1.22],['low',-.86,.22,0,.015,tea],
      ['media',-.66,-1.48,180,0,[['tv',0,0]]],['K01',-2.23,1.32],
      ['round',1.45,.06,0,0,[['breakfast',-.065,-.202,3],['breakfast',.046,.205,178],['diffuser',.334,0]]],['chair',1.45,.93],['chair',1.45,-.81,180],
      ['cabinet',2.39,.15,270,0,[['N09',-.31,0],['N08',.01,0],['K07',.39,.03]]],
      ['I02',1.45,.06],['lamp',.39,1.39],['landscape',-2.67,.29,90,1.17],['clock',1.42,1.76,0,1.52]]},
  {name:'窓辺で読む小さな寝室',mats:4.5,width:2.7,style:'minimal',floor:'#e7d6bc',wall:'#f5f4ee',
    time:'dusk',curtain:'J04',window:[.59,1.08],door:.52,items:[
      ['E01',-.77,.2,180],side(.06,1.02,'I09'),['G03',.96,-.44,270,0,[['magazine',0,0]]],
      ['armchair',.78,.67,338],['basket',-.8,-1.07],['slippers',-.059,-.5,8],['M06',-1.32,.38,90,1.02],
      ['I02',.74,.67]]},
  {mirror:true,name:'クリーム色のメイクルーム',mats:6,width:3.24,style:'korean',floor:'#ebd7c0',wall:'#fff7f0',
    time:'day',curtain:'J03',window:[.35,1.37],door:.32,items:[
      ['E06',-.94,.32,180],['D01',1.24,.32,270,0,[['I11',-.37,.04],['M07',.37,.1,-8],['vanityTray',.127,-.113],['diffuser',-.062,.1]]],
      ['M03',1.58,.32,270,1.07],['A07',.67,.27],['F06',.38,-.29],['K08',1.27,1.19],
      ['cabinet',-.88,-1.18,180,0,[['pampas',-.35,0],['books',.21,0,7]]],['I02',.08,0],
      ['poster',-.97,1.47,0,1.1],['basket',1.28,-1.1]]},
  {mirror:true,name:'植物と暮らすアトリエ',mats:7,width:3.78,style:'natural',floor:'#dbb58f',wall:'#f8f5eb',
    time:'day',curtain:'J02',window:[.25,1.91],door:-.52,items:[
      ['desk',.25,1.08,180,0,work],['chair',.25,.43],['shelf',-1.61,.86,90],
      ['K01',1.38,.97],['K08',-.81,1.14],['F04',.16,-.33],['armchair',-1.31,-.54,125],
      ['lamp',-1.57,.16],['I02',.25,.94],['basket',-1.06,-1.24],
      ['cabinet',1.53,-.54,270,0,[['pampas',.32,0],['magazine',-.073,.04,9],['K07',-.39,-.06]]],
      ['M05',1.85,-.54,270,1.11],['clock',-1.09,1.46,0,1.65]]},
  {mirror:true,name:'ホテルのような主寝室',mats:8,width:4.32,style:'hotel',floor:'#9e826c',wall:'#e4d9ca',
    time:'night',curtain:'J03',window:[1.33,1.22],door:1.43,items:[
      ['E04',-.5,.29,180],side(-1.64,1.08,'I09'),side(.64,1.08,'I09'),
      ['M05',-.51,1.46,0,1.19],['bench',-.5,-1.09,180,0,[['throw',.224,0]]],['rug',-.5,-.62],
      ['K02',1.68,1.05],['cabinet',1.83,-.13,270,0,[['M07',.32,.08],['branches',-.31,0],['knot',.02,-.05]]],
      ['M03',2.12,-.13,270,1.19],['basket',-1.86,-1.13],['slippers',.58,-.67,-12]]},
  {name:'映画と音楽のラウンジ',mats:9,width:4.5,style:'modern',floor:'#997c67',wall:'#d9d6d0',
    time:'night',curtain:'J04',window:[-1.3,1.43],door:1.62,items:[
      ['B02',-.25,.94],['F04',-.26,.06],['C07',-.25,.01,0,.015,[['coffee',-.23,-.03],['books',.28,.08,-9],['remote',.036,-.078,12]]],
      ['media',-.23,-1.33,180,0,[['tv',0,-.06]]],
      ['I14',-.23,-1.48,180,.44],['lamp',.78,1.1],['armchair',1.48,.19,298],
      ['K02',-1.75,1.14],['G04',-1.99,-.38,90,0,[['arch',.24,.05],['books',-.26,-.02]]],
      ['M06',1.53,1.59,0,1.03],['basket',-1.42,-1.23]]},
  {name:'二人で働くホームオフィス',mats:10,width:4.5,style:'minimal',floor:'#cdb295',wall:'#f0f1ee',
    time:'day',curtain:'J05',window:[0,2.5],door:-.3,items:[
      ['desk',-.79,1.31,180,0,work],['desk',.79,1.31,180,0,[['L04',0,.14],['L08',0,-.14],['K07',.47,.1],['M13',-.44,.1],['headset',-.476,-.098]]],
      ['A04',-.79,.6],['A02',.79,.6],['I03',-.79,1.25],['I03',.79,1.25],
      ['K02',-1.83,1.27],['shelf',1.91,1.06,270],['N10',-1.94,.44,90],
      ['G04',-1.93,-.69,90,0,[['M07',-.25,.02],['K07',.31,0]]],
      ['M06',-2.22,-.69,90,1.41],['armchair',1.59,-1.08,225],['F03',1.07,-.89],
      ['basket',.78,-1.45],['clock',-1.79,1.76,0,1.69]]},
  {name:'朝のコーヒースタンド',mats:12,width:5.4,style:'industrial',floor:'#b08c69',wall:'#e3ded3',
    time:'day',curtain:'J07',window:[1.25,2.05],door:-1.98,items:[
      ['kitchen',-1.32,1.34],['N01',.13,1.36],['table',1.39,.15,90,0,[['breakfast',-.319,-.126],['carafe',.018,.178],['fruit',.351,-.014]]],
      ['chair',.66,-.16,90],['chair',.66,.48,90],['bench',2.11,.15,270],['I03',1.39,.15,90],
      ['cabinet',-2.33,.03,90,0,[['N09',.33,.01],['N06',-.3,.01],['K07',.02,.13]]],
      ['clock',-2.66,.03,90,1.59],['M06',-1.44,1.77,0,1.25],['K04',2.18,1.33],
      ['G04',1.44,-1.54,180,0,[['I12',.31,0],['books',-.25,0]]],['N17',-1.91,.73]]},
  {name:'休日のワンルーム',mats:14,width:5.4,style:'nordic',floor:'#d7b58d',wall:'#f7f1e5',
    time:'dusk',curtain:'J02',window:[.6,2.04],door:-.88,items:[
      ['E02',-1.92,.9,180],side(-1,1.7,'I09'),['M05',-1.87,2.06,0,1.12],
      ['G04',-1.08,.5,90,0,[['K07',-.28,.03],['tissue',.28,0]]],
      ['B02',.54,1.36],['F04',.54,.56],['C06',.54,.39,0,.015,[['magazine',-.076,-.053,7],['diffuser',.203,.094]]],
      ['media',.54,-1.77,180,0,[['tv',0,0]]],['lamp',1.57,1.54],['K01',2.19,1.57],
      ['D01',2.31,-.54,270,0,work],['A02',1.71,-.54,90],['M06',-2.67,.51,90,1.14],
      ['shelf',-2.31,-1.25,90],['basket',-1.73,-1.66],['clock',2.12,2.06,0,1.51]]}
]

export function furnish(layout:Layout):RoomData {
  const {width,mats,style,floor,wall,items,time,curtain}=layout
  const w=width/2,d=mats*tatamiSize/width/2
  const vertices=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z],i)=>({id:'v'+i,x,z}))
  const room=makeRoom({shape:'custom',floorArea:mats*tatamiSize,vertices,floorColor:floor,wallColor:wall})
  const walls=wallsFor(room)
  const objects=items.flatMap(([id,x,z,rotation=0,base=0,top=[]])=>{
    const item=itemFor(id,style)
    const y=ceiling.includes(id)?room.ceilingHeight-item.height:base
    const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
    return [{...item,rotation,position:{x,y,z}},...top.map(([key,u,v,angle=0])=>({
      ...itemFor(key,style),surfaceId:item.id,rotation:(rotation+angle+360)%360,
      position:{x:x+c*u-s*v,z:z+s*u+c*v,y:y+item.height}
    }))]
  })
  // Keep the decorated wall visible from the initial three-quarter view.
  const sign=layout.mirror?-1:1
  if(layout.mirror)for(const item of objects){
    item.position.x*=-1
    item.rotation=(360-item.rotation)%360
  }
  const fixtures=[{...opening('window'),wallId:walls[2].id,offset:w-sign*layout.window[0],
    width:layout.window[1],bottomHeight:1.03,treatment:curtain},
    {...opening('door'),wallId:walls[0].id,offset:w+sign*layout.door}]
  return {design:remount({room,walls,objects,fixtures},true),lighting:{daylight:time,indoor:true},eyeHeight:standingHeight}
}
