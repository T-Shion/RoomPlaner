import type { Vertex } from './types.ts'
import { next } from './polygon.ts'

type Step = { vertices: Vertex[], selected: string, floorArea?:number }
type Draft = { past: Step[], current: Step, future: Step[] }
export type DraftAction =
  | { type: 'select', id: string }
  | { type: 'insert', index: number, id: string }
  | { type: 'move', vertex: Vertex }
  | { type: 'resize', vertices:Vertex[], floorArea:number }
  | { type: 'remove' | 'undo' | 'redo' }

export function beginDraft(vertices: Vertex[]): Draft {
  return { past: [], current: { vertices, selected: vertices[0].id }, future: [] }
}

// Vertices are immutable. A single release records the entire drag.
export function editDraft(draft: Draft, action: DraftAction): Draft {
  const { current, past, future } = draft
  const { vertices, selected } = current
  const index = vertices.findIndex(v => v.id === selected)
  const record = (updated: Vertex[], id = selected, floorArea=current.floorArea) => ({
    past: [...past.slice(-29), current], current: { vertices: updated, selected: id, floorArea }, future: []
  })
  switch (action.type) {
    case 'select':
      return { ...draft, current: { ...current, selected: action.id } }
    case 'resize':
      return record(action.vertices,selected,action.floorArea)
    case 'insert': {
      const a = vertices[action.index], b = next(vertices, action.index)
      const mid = { id: action.id, x: (a.x+b.x)/2, z: (a.z+b.z)/2 }
      const at = action.index + 1
      return record([...vertices.slice(0,at), mid, ...vertices.slice(at)], mid.id)
    }
    case 'remove': {
      if (vertices.length <= 3 || index < 0) return draft
      const rest = vertices.filter(v => v.id !== selected)
      return record(rest, rest[index % rest.length].id)
    }
    case 'move': {
      const p = action.vertex, original = vertices[index]
      if (!original || p.id !== selected || (original.x === p.x && original.z === p.z)) return draft
      return record(vertices.map(v => v.id === selected ? p : v))
    }
    case 'undo':
      return past.length ? { past: past.slice(0,-1), current: past.at(-1)!, future: [...future,current] } : draft
    case 'redo':
      return future.length ? { past: [...past,current], current: future.at(-1)!, future: future.slice(0,-1) } : draft
  }
}
