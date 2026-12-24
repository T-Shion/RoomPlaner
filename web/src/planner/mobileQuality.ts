// Keep the CSS viewport, picking coordinates and scene detail independent of GPU load.
export class MobileQuality {
  private level=0
  private previous=-1
  private elapsed=0
  private count=0
  private fast=0

  ratio(width:number,height:number,dpr:number) {
    const scale=[1,.8,.64][this.level]
    return Math.min(dpr,1.5,Math.sqrt(1100000/(width*height)))*scale
  }

  sample(now:number) {
    const gap=now-this.previous
    const first=this.previous<0
    this.previous=now
    if(first || gap<=0 || gap>180) {
      this.elapsed=this.count=this.fast=0
      return false
    }
    this.elapsed+=gap
    this.count++
    if(this.elapsed<800)return false
    const mean=this.elapsed/this.count
    this.elapsed=this.count=0
    this.fast=mean<18?this.fast+1:0
    const before=this.level
    if(mean>27)this.level=Math.min(2,this.level+1)
    else if(this.fast>=4)this.level=Math.max(0,this.level-1)
    if(before===this.level)return false
    this.fast=0
    return true
  }
}
