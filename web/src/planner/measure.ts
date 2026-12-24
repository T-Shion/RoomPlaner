import type { Item } from './types.ts'
export type Mark=Item['position']
type Screen={x:number,y:number}
export function lengthCm(a:Mark,b:Mark) {
  return Math.round(Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)*1000)/10
}

// A tap adds an endpoint. A drag refines it. A cancelled touch restores the previous line.
export class Tape {
  points:Mark[]=[]
  private prior:Mark[]=[]
  private index=0
  private start?:Screen
  begin(p:Mark,screen:(v:Mark)=>Screen,at:Screen,radius:number){
    this.prior=[...this.points]
    this.index=this.points.length
    if(this.points.length===2){
      const distances=this.points.map(q=>{
        const pixel=screen(q)
        return Math.hypot(pixel.x-at.x,pixel.y-at.y)
      })
      if(Math.min(...distances)<=radius)this.index=distances[0]<distances[1]?0:1
      else {this.index=0;this.points=[]}
    }
    this.points[this.index]=p
    this.start=this.points.length===1?at:undefined
  }
  move(p:Mark,at:Screen){
    if(this.start){
      if(Math.hypot(at.x-this.start.x,at.y-this.start.y)<6)return
      this.index=1
      this.start=undefined
    }
    this.points[this.index]=p
  }
  finish(commit:boolean){if(!commit)this.points=this.prior}
  clear(){this.points=[];this.prior=[]}
}

export function tapeOverlay(canvas:HTMLCanvasElement,screen:(p:Mark)=>Screen){
  const tape=new Tape()
  const layer=document.createElement('div')
  layer.className='tape'
  const line=document.createElement('i'),label=document.createElement('output')
  const dots=['A','B'].map(letter=>{
    const dot=document.createElement('b')
    dot.textContent=letter
    return dot
  })
  layer.append(line,...dots,label)
  canvas.after(layer)
  function draw(active:boolean){
    layer.hidden=!active || !tape.points.length
    if(layer.hidden)return
    const [a,b]=tape.points.map(screen)
    const place=(el:HTMLElement,x:number,y:number)=>{el.style.left=x+'px';el.style.top=y+'px'}
    place(dots[0],a.x,a.y)
    dots[1].hidden=line.hidden=!b
    if(b){
      place(dots[1],b.x,b.y)
      place(line,a.x,a.y)
      line.style.width=Math.hypot(b.x-a.x,b.y-a.y)+'px'
      line.style.transform='rotate('+Math.atan2(b.y-a.y,b.x-a.x)+'rad)'
    }
    label.textContent=b?lengthCm(tape.points[0],tape.points[1])+' cm':'終点を選択'
    const x=b?(a.x+b.x)/2:a.x, y=b?(a.y+b.y)/2:a.y
    place(label,Math.max(65,Math.min(canvas.clientWidth-65,x)),y<114?y+36:y-36)
  }
  return {tape,draw,remove:()=>layer.remove()}
}
