import type { Bulb, Lighting } from './viewSettings.ts'

export type Point = { x: number, z: number }
export type Vertex = Point & { id: string }
export type Shape = 'square' | 'rectangle' | 'ell' | 'custom'
export const floors={boards:'オーク板張り',herringbone:'ヘリンボーン',tile:'石目タイル',concrete:'モルタル',carpet:'カーペット'}
export const papers={plaster:'塗り壁',cloth:'織物クロス',grooves:'縦格子の木目',concrete:'コンクリート',stripe:'ストライプ'}
export const fabrics={auto:'デザインに合わせる',linen:'リネン',leather:'レザー',velvet:'ベルベット',cotton:'コットン'}
export type WallFinish={color?:string,paper?:keyof typeof papers}
export type Room = {
  flooring?:keyof typeof floors, floorTurn?:boolean, wallpaper?:keyof typeof papers
  ceilingColor?:string, trimColor?:string, accents?:Record<string,WallFinish>
  id: string, shape: Shape, vertices: Vertex[], floorArea: number,
  ceilingHeight: number, floorColor: string, wallColor: string
}
export type Wall = { id: string, startVertex: Vertex, endVertex: Vertex, thickness: number }
export type Fixture = {
  treatment?:string
  id: string, type: 'door' | 'window', wallId: string, offset: number,
  width: number, height: number, bottomHeight: number, color: string
}
export type Style = 'standard' | 'modern' | 'natural' | 'minimal' | 'nordic'
  | 'japandi' | 'hotel' | 'industrial' | 'korean'
export const zones={
  linen:'張り地',seat:'座面',back:'背もたれ',pillow:'クッション・枕',duvet:'掛け布団',sheet:'シーツ',
  top:'天板',front:'扉・引き出し',trim:'縁取り',wood:'木部',metal:'金属部',paint:'本体',
  carpet:'ラグ',ceramic:'陶器',glass:'ガラス',leaf:'葉',shade:'シェード'
}
export type Zone=keyof typeof zones
export type Item = {
  groupId?:string
  surfaceId?:string
  follow?:boolean
  mount?:{wallId:string,offset:number}
  raisedTap?:boolean
  partColors?:Partial<Record<Zone,string>>
  fabric?:keyof typeof fabrics
  isLocked?:boolean
  mirrored?:boolean
  id: string, name: string, category: 'generic' | 'decor' | 'fixed' | 'custom', modelId: string,
  style:Style,
  position: Point & { y: number }, width: number, depth: number, height: number,
  rotation: number, color: string
}
export type Design = { room: Room, walls: Wall[], objects: Item[], fixtures: Fixture[] }
export type View = 'plan' | 'orbit' | 'walk'
export type CameraAction = 'in' | 'out' | 'left' | 'right' | 'up' | 'down' | 'pan' | 'home'
export type MobileTool = 'move'|'size'|'lift'|'rotate'
export type MeasureMode='floor'|'surface'|''
export type Snapshot = {
  selection:string[], multi:boolean, individual:boolean,
  measure:MeasureMode,
  mobileTool:MobileTool|null,
  design: Design | null, selected: string, view: View, version: number,
  eyeHeight:number, lighting:Lighting,
  canUndo: boolean, canRedo: boolean, panning: boolean
}
export type RoomInput = Partial<Omit<Room, 'id'>>
export type RoomData = {design:Design,lighting:Lighting,eyeHeight:number}
export type Command =
  | {type:'Measure',payload:MeasureMode|'clear'}
  | {type:'OpenRoom', payload:RoomData|null}
  | {type:'LockObject',payload:boolean}
  | { type: 'GetState' | 'Undo' | 'Redo' | 'ExportImage' | 'Delete' }
  | { type: 'Duplicate' | 'Copy' | 'Cut' | 'Paste' }
  | { type: 'CreateRoom' | 'UpdateRoom', payload: RoomInput }
  | { type: 'ResizeEdge', payload:{wallId:string,length:number} }
  | { type: 'Select', payload: string, individual?:boolean }
  | {type:'ToggleSelection'|'SelectRange',payload:string[]}
  | {type:'SelectAll'|'Group'|'Ungroup'|'MultiMode'|'EscapeSelection'}
  | {type:'Transform',payload:{x?:number,z?:number,y?:number,angle?:number}}
  | { type: 'AddObject', payload: string, style?:Style, surfaceId?:string }
  | { type:'ChangeVariant',payload:string }
  | { type: 'ApplyFurnitureStyle', payload:Style }
  | { type: 'AddFixture', payload: Fixture['type'], treatment?:string }
  | { type: 'UpdateObject', payload: Partial<Omit<Item,'id' | 'name' | 'category' | 'modelId'>> }
  | { type: 'UpdateFixture', payload: Partial<Omit<Fixture,'id' | 'type'>> }
  | { type: 'SetView', payload: View }
  | { type: 'SetEyeHeight', payload:number }
  | { type: 'SetBulb', payload:{id:string,value:Bulb} }
  | { type: 'SetLighting', payload:Lighting }
  | { type: 'ExitWalk' | 'LockPointer' }
  | { type: 'WalkKeys', payload: string[] }
  | { type: 'MobileTool', payload:MobileTool }
  | { type: 'CameraCommand', payload: CameraAction }

export function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason)
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : '操作に失敗しました。'
}
