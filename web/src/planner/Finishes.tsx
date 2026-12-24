import {useState} from 'react'
import {Paint} from './Paint.tsx'
import {bounds} from './polygon.ts'
import {partIndex} from './partIndex.ts'
import {fabrics,floors,papers,zones,type Design,type Item,type RoomInput,type WallFinish} from './types.ts'
import type {Send} from './ui.tsx'

const neutrals=['#fffdf7','#ede8dd','#d4caba','#aaa8a0','#83847d','#545854','#302f2c','#b5bba8','#758271','#82949a','#c7a18c','#a36a50']
const timber=['#f4dfbb','#dec398','#c69c70','#b27c50','#966345','#76513d','#594136','#3a302b','#242523']

export function FurnitureFinishes({item,edit}:{item:Item,edit:(patch:Partial<Item>)=>void}) {
  const parts=partIndex[(item.style==='standard'?'':item.style+'-')+item.modelId]
  const [zone,select]=useState(parts?.[0])
  if(!parts)return null
  const {partColors={}}=item
  const cloth=parts.some(p=>['linen','seat','back','sheet','pillow','duvet'].includes(p))
  const chosen=partColors[zone]
  return <div className="finishing">
    {cloth && <label className="field">生地
      <select value={item.fabric??'auto'} onChange={e=>edit({fabric:e.target.value as Item['fabric']})}>
        {Object.entries(fabrics).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
    </label>}
    {parts.length>1 && <>
      <h3>パーツ別カラー</h3>
      <div className="zoneList">{parts.map(p=><button key={p} aria-pressed={p===zone}
        onClick={()=>select(p)}>{partColors[p] && <i style={{background:partColors[p]}}/>}{zones[p]}</button>)}</div>
      <Paint key={zone} label={zones[zone]+(chosen?'の色':'（自動配色）')} color={chosen??item.color} automatic={!chosen}
        custom={zone==='wood'||zone==='top'?timber:neutrals}
        update={color=>edit({partColors:{...partColors,[zone]:color}})}/>
      {chosen && <button className="wide" onClick={()=>{
        const next={...partColors}
        delete next[zone]
        edit({partColors:next})
      }}>このパーツを自動配色に戻す</button>}
    </>}
    {(item.category==='generic'||item.category==='decor') && <small>デザインを変更すると生地とパーツの色も切り替わります。</small>}
  </div>
}

function FinishTiles<K extends string>({choices,current,change}:{
  choices:Record<K,string>,current:K,change:(id:K)=>void
}) {
  return <div className="finishTiles">{(Object.keys(choices) as K[]).map(id=>
    <button key={id} aria-pressed={id===current} onClick={()=>change(id)}>
      <i data-pattern={id}/>{choices[id]}
    </button>)}</div>
}

export function RoomFinishes({design,send}:{design:Design,send:Send}) {
  const {room:r,walls}=design
  const [selected,select]=useState('')
  const id=walls.some(w=>w.id===selected)?selected:''
  const change=(payload:RoomInput)=>send({type:'UpdateRoom',payload})
  const accents=r.accents??{}
  const accent=accents[id]
  const wall=(v:WallFinish)=>id ? change({accents:{...accents,[id]:{...accent,...v}}})
    : change(v.color?{wallColor:v.color}:{wallpaper:v.paper})
  const {l,t,w,d}=bounds(r.vertices)
  const scale=100/Math.max(w,d)
  return <>
    <div className="finishing">
      <h3>床材</h3>
      <FinishTiles choices={floors} current={r.flooring??'boards'} change={flooring=>change({flooring})}/>
      <button className="wide" aria-pressed={!!r.floorTurn} onClick={()=>change({floorTurn:!r.floorTurn})}>
        床材の向き　{r.floorTurn?'90°':'0°'} ↻</button>
      <Paint label="床の色" color={r.floorColor} custom={[...timber,...neutrals.slice(0,5)]} update={floorColor=>change({floorColor})}/>
    </div>
    <div className="finishing">
      <h3>壁紙</h3>
      <div className="wallTarget">
        <svg aria-hidden="true" viewBox={[-8,-8,w*scale+16,d*scale+16].join(' ')}>
          {walls.map(({id:key,startVertex:a,endVertex:b})=><line key={key}
            x1={(a.x-l)*scale} y1={(t-a.z)*scale} x2={(b.x-l)*scale} y2={(t-b.z)*scale}
            stroke={!id||id===key?'#254e3a':'#cdd5ce'} strokeWidth="5" strokeLinecap="round"/>)}
        </svg>
        <select aria-label="壁紙を変える面" value={id} onChange={e=>select(e.target.value)}>
          <option value="">壁全体の標準</option>
          {walls.map((w,i)=><option key={w.id} value={w.id}>壁 {i+1}{accents[w.id]?'（個別設定）':''}</option>)}
        </select>
      </div>
      <FinishTiles choices={papers} current={accent?.paper??r.wallpaper??'plaster'} change={paper=>wall({paper})}/>
      <Paint label="壁の色" color={accent?.color??r.wallColor} custom={neutrals} update={color=>wall({color})}/>
      {accent && <button className="wide" onClick={()=>{
        const next={...accents}
        delete next[id]
        change({accents:next})
      }}>この壁を標準に戻す</button>}
      {!id && Object.keys(accents).length>0 && <small>個別に指定した色や壁紙は維持されます。</small>}
    </div>
    <details className="finishing"><summary>天井と巾木</summary>
      <Paint label="天井の色（室内体験）" color={r.ceilingColor??'#f9f7ef'} custom={neutrals} update={ceilingColor=>change({ceilingColor})}/>
      <Paint label="巾木の色" color={r.trimColor??'#ede8dc'} custom={[...timber,'#ede8dc','#ffffff']} update={trimColor=>change({trimColor})}/>
    </details>
  </>
}
