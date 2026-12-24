import type { Fixture, Item, Style } from './types.ts'
import { check } from './types.ts'
import { uid } from './polygon.ts'
import { baseOf, codes, model, variants } from './variants.ts'

const sofaFabric='#b8afa1'
export const library:Record<string,[string,Item['category'],number,number,number,string]>={
  sofa:['ソファ','generic',1.85,.85,.85,sofaFabric],
  table:['テーブル','generic',1.35,.78,.74,'#e2bb8a'],
  chair:['チェア','generic',.48,.48,.85,'#456d5d'],
  bed:['ベッド','generic',1.4,2.05,.66,'#a3a5a8'],
  low:['ローテーブル','generic',1.05,.58,.4,'#e2bb8a'],
  shelf:['本棚','generic',.88,.39,1.8,'#c3966b'],
  cabinet:['チェスト','generic',1.15,.48,.8,'#c3966b'],
  plant:['観葉植物','generic',.61,.61,1.32,'#60935e'],
  rug:['ラグ','generic',2.26,1.55,.015,'#e8e2cf'],
  tv:['テレビ','generic',1.12,.24,.72,'#354144'],
  armchair:['一人掛けソファ','generic',.81,.81,.83,sofaFabric],
  round:['丸テーブル','generic',1.05,1.05,.73,'#d6ac7c'],
  desk:['デスク','generic',1.2,.6,.72,'#ba9268'],
  media:['テレビボード','generic',1.6,.41,.44,'#99704d'],
  ottoman:['オットマン','generic',.55,.55,.4,'#cc9c52'],
  bedside:['ナイトテーブル','generic',.44,.4,.52,'#bd9769'],
  bench:['ベンチ','generic',1.15,.42,.45,'#69877b'],
  lamp:['フロアライト','generic',.42,.42,1.52,'#ffe4af'],
  branches:['枝ものの花瓶','decor',.36,.26,.54,'#bbc5a2'],
  pampas:['ドライフラワー','decor',.28,.23,.48,'#c68663'],
  knot:['結び目の彫刻','decor',.24,.19,.22,'#986648'],
  arch:['アーチオブジェ','decor',.23,.09,.24,'#dec39f'],
  books:['洋書セット','decor',.31,.24,.09,'#687a6a'],
  candle:['キャンドル','decor',.25,.19,.18,'#fff2d6'],
  coffee:['コーヒーセット','decor',.37,.24,.115,'#a67552'],
  cushion:['クッション','decor',.43,.18,.42,'#e1a361'],
  basket:['編みかご','decor',.42,.42,.38,'#c7995e'],
  landscape:['風景画','decor',.92,.04,.62,'#647e72'],
  poster:['抽象画','decor',.52,.04,.71,'#c86b49'],
  clock:['壁掛け時計','decor',.36,.05,.36,'#a88255'],
  breakfast:['トーストの朝食','decor',.39,.28,.085,'#719393'],
  fruit:['果物のうつわ','decor',.285,.285,.145,'#e5d1ac'],
  carafe:['水差しとグラス','decor',.255,.165,.245,'#8bafac'],
  magazine:['読みかけの雑誌','decor',.36,.245,.027,'#758e85'],
  pens:['ペン立てと手帳','decor',.28,.21,.175,'#ae8460'],
  headset:['ヘッドホンスタンド','decor',.18,.15,.28,'#43464b'],
  throw:['フリンジブランケット','decor',.54,.34,.118,'#9b826d'],
  slippers:['ルームシューズ','decor',.245,.275,.085,'#929c8f'],
  tissue:['ティッシュケース','decor',.245,.13,.135,'#b78b63'],
  diffuser:['リードディフューザー','decor',.136,.13,.25,'#a07a58'],
  vanityTray:['香水とコスメ','decor',.255,.148,.146,'#c59082'],
  remote:['リモコン','decor',.052,.178,.022,'#35383b'],
  box:['直方体','custom',.8,.5,.6,'#d0ad86'],
  cylinder:['円柱','custom',.6,.6,.8,'#98aa97'],
  column:['柱','fixed',.4,.4,2.4,'#ebe5d8'],
  kitchen:['キッチン（水栓込み）','fixed',2.15,.65,1.2,'#91a597'],
  closet:['クローゼット','fixed',1.3,.6,2.15,'#cfab83'],
  fridge:['冷蔵庫','fixed',.65,.69,1.82,'#e2e4e0'],
  washer:['ドラム式洗濯機','fixed',.64,.72,1.06,'#ecece9'],
  vanity:['洗面台','fixed',.75,.55,1.88,'#a2b3a2'],
  aircon:['エアコン','fixed',.8,.25,.3,'#f5f3ee'],
  tub:['浴槽','fixed',1.5,.75,.58,'#f1eee6']
}

export const inventory:typeof library={...library}
for(const code of codes) {
  const [name,base,w,d,h]=variants[code]
  const [,category,width,depth,height,color]=library[base]
  const suffix:Record<string,string>={B:'ソファ',C:'テーブル',D:'デスク',E:'ベッド',F:'ラグ'}
  const label=suffix[code[0]]
  const fullName=label && !name.includes(label) && !['B10','E08','E09','E10'].includes(code)?name+label:name
  inventory[model(code)]=[fullName,category,w??width,d??depth,h??height,color]
}
export function coordinated(item:Item) {
  return item.category==='generic'||item.category==='decor'
}
export const wallDecor=['landscape','poster','clock']
export const decorGroups:Record<string,string[]>={
  '食卓・カフェ':['breakfast','coffee','fruit','carafe'],
  'くつろぎ・日用品':['throw','slippers','cushion','basket','tissue','remote'],
  '本・デスク':['magazine','books','pens','headset'],
  '花・香り・コスメ':['diffuser','vanityTray','branches','pampas','candle'],
  'オブジェ':['knot','arch'],
  '壁に飾る':wallDecor
}
export const tableTops=['table','low','round','cabinet','desk','media','bedside','box','C02','C04','C06','C07','D01','D04','D05','D09','G08','H06']
export const styles={
  standard:'標準',modern:'モダン',natural:'ナチュラル',minimal:'ミニマル',nordic:'北欧',
  japandi:'ジャパンディ',hotel:'ホテルライク',industrial:'インダストリアル',korean:'韓国風'
} satisfies Record<Style,string>
export const styleIds=Object.keys(styles) as Style[]
export const profiles={
  standard:{
    description:'家具ごとのオリジナルデザイン',
    wood:'#946642',body:'#c3966b',metal:'#343b40',accent:'#b58a52',light:'#fff3d7',
    fabric:'#82a58c',rug:'#e8e2cf',leaf:'#60935e',appliance:'#ecece9'
  },
  modern:{
    description:'ウォールナットと黒い金属脚',
    wood:'#5b4034',body:'#785342',metal:'#242830',accent:'#caa574',light:'#e6dfd5',
    fabric:'#505966',rug:'#8c8987',leaf:'#396454',appliance:'#737f83'
  },
  natural:{
    description:'オークの木組みと生成りの布',
    wood:'#ae7749',body:'#cf9c64',metal:'#765637',accent:'#839065',light:'#fff3d8',
    fabric:'#dfc8a5',rug:'#cfb38d',leaf:'#66834e',appliance:'#e5dac9'
  },
  minimal:{
    description:'オフホワイトと装飾を抑えた面',
    wood:'#c7bdae',body:'#f1ede6',metal:'#908c85',accent:'#b4aa9e',light:'#fffcf5',
    fabric:'#d9d4cc',rug:'#e9e4dd',leaf:'#486854',appliance:'#f3f2ee'
  },
  nordic:{
    description:'白木の丸脚とくすみブルー',
    wood:'#d5ac79',body:'#ebc998',metal:'#586465',accent:'#dfa53d',light:'#fff8e6',
    fabric:'#85acb6',rug:'#e4e6df',leaf:'#729568',appliance:'#f6f3e7'
  },
  japandi:{
    description:'格子の木枠と和紙のやわらかな光',
    wood:'#815538',body:'#b58458',metal:'#3f382f',accent:'#756e50',light:'#fff4d9',
    fabric:'#d6c6aa',rug:'#cfbc9c',leaf:'#647044',appliance:'#e5dece'
  },
  hotel:{
    description:'深い青緑と真鍮、縦のステッチ',
    wood:'#423331',body:'#654a41',metal:'#c6a060',accent:'#c9904d',light:'#fff1da',
    fabric:'#2d5962',rug:'#9d9e96',leaf:'#2b5544',appliance:'#b4ae9e'
  },
  industrial:{
    description:'黒い鉄のフレームと飴色の革',
    wood:'#75462f',body:'#a66840',metal:'#303336',accent:'#c88249',light:'#ffd897',
    fabric:'#a45630',rug:'#616463',leaf:'#465f42',appliance:'#787a77'
  },
  korean:{
    description:'雲のような曲線とミルクカラー',
    wood:'#c38d6d',body:'#f8e3cd',metal:'#b38d73',accent:'#e6998e',light:'#fff7e8',
    fabric:'#f5dfc8',rug:'#f1d8c3',leaf:'#8c9f71',appliance:'#faf2e5'
  }
} as const

export function materials(id:string,style:Style) {
  id=baseOf(id)
  const {wood,metal,accent,light,fabric,rug,leaf,appliance:finish,body}=profiles[style]
  const soft=['sofa','armchair','bed','ottoman','bench','chair'].includes(id)
  const appliance=['fridge','washer','aircon','tub','column'].includes(id)
  const main=style==='standard' ? library[id][5] :
    ['knot','poster','cushion','pampas','magazine','vanityTray','breakfast','pens','diffuser'].includes(id) ? accent :
    ['branches','candle','arch','fruit','carafe'].includes(id) ? light :
    id==='landscape' ? leaf : ['books','throw','slippers'].includes(id) ? fabric : soft ? fabric : appliance ? finish :
    id==='plant' ? leaf : id==='rug' ? rug : id==='lamp' ? light : ['tv','remote','headset'].includes(id) ? metal : body
  if(style==='standard'){
    if(id==='sofa'||id==='armchair')return {main,wood:'#775c47',metal,accent:'#635f5b',light:'#eeeae2'}
    if(id==='bed')return {main,wood,metal,accent,light:'#f3f2ef'}
  }
  return {main,wood,metal,accent,light}
}

export function styledItem(item:Item,style:Style):Item {
  check(Object.hasOwn(styles,style) && (item.category!=='custom'||style==='standard'),'デザインを選んでください。')
  const {partColors,fabric,...base}=item
  return {...base,style,color:materials(item.modelId,style).main}
}

export function itemFor(modelId:string,style:Style='standard'):Item {
  check(Object.hasOwn(inventory,modelId),'家具が見つかりません。')
  const [name,category,width,depth,height,color]=inventory[modelId]
  return styledItem({id:uid(),name,category,modelId,...(modelId==='kitchen'?{raisedTap:true}:{}),style,position:{x:0,z:0,y:0},width,depth,height,color,rotation:0},style)
}

export function opening(type:Fixture['type']):Fixture {
  const door=type==='door'
  return {id:uid(),type,wallId:'',offset:0,width:door?.8:1.5,height:door?2:1.2,
    bottomHeight:door?0:.85,color:door?'#bd9065':'#fbfaf3'}
}
