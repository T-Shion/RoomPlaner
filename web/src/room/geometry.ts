import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Mesh, MeshLambertMaterial, SphereGeometry
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { room, type Piece } from './layout.ts'

// Combine coloured parts into one draw per movable object, with its origin at the floor.
export class Model {
  positions: number[] = []
  normals: number[] = []
  colors: number[] = []

  part(shape: BufferGeometry, color: string, x: number, y: number, z: number, tilt = 0, turn = 0) {
    if (tilt) shape.rotateZ(tilt)
    if (turn) shape.rotateY(turn)
    const c = new Color(color)
    const { position, normal } = shape.attributes
    const index = shape.index
    for (let i = 0; i < (index?.count ?? position.count); ++i) {
      const j = index ? index.getX(i) : i
      this.positions.push(position.getX(j) + x, position.getY(j) + y, position.getZ(j) + z)
      this.normals.push(normal.getX(j), normal.getY(j), normal.getZ(j))
      this.colors.push(c.r, c.g, c.b)
    }
    shape.dispose()
  }

  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, edge = 0) {
    this.part(edge ? new RoundedBoxGeometry(w, h, d, 1, edge) : new BoxGeometry(w, h, d), color, x, y, z)
  }

  mesh() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    const mesh = new Mesh(geo, new MeshLambertMaterial({ vertexColors: true }))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

const oak = '#c3966b', honey = '#e2bb8a', walnut = '#926545', ivory = '#fff6e1'
const sage = '#82a58c', pine = '#456d5d', rust = '#c87951', ochre = '#efb453'

export function furniture(p: Piece) {
  const m = new Model()
  const { width: w, depth: d, height: h } = p
  const sides = [-1, 1]
  function legs(height: number, size: number, inset: number) {
    for (const a of sides) for (const b of sides) {
      m.part(new CylinderGeometry(size, size * .7, height, 8), walnut,
        a * (w * .5 - inset), height * .5, b * (d * .5 - inset))
    }
  }
  switch (p.kind) {
    case 'sofa': {
      const fabric = w > 1 ? sage : '#d89573'
      const seats = w > 1 ? 3 : 1
      legs(.18, .045, .095)
      m.box(fabric, 0, .25, 0, w, .26, d, .055)
      m.box(fabric, 0, .49, -.5 * d + .09, w, .47, .18, .055)
      for (const s of sides) m.box(fabric, s * (w - .14) / 2, .44, 0, .14, .37, d, .055)
      const sw = (w - .28) / seats
      for (let i = 0; i < seats; i++) {
        const x = (i - (seats - 1) / 2) * sw
        m.box(fabric, x, .403, .079, sw - .008, .15, d - .16, .049)
        m.box(fabric, x, (h + .42) / 2, -.5 * d + .19, sw - .008, h - .42, .21, .07)
      }
      if (w > 1) for (const s of sides) {
        m.part(new RoundedBoxGeometry(.35, .32, .15, 1, .06), s < 0 ? ochre : ivory,
          s * .67, .64, -.035, .17 * s, -.24 * s)
      }
      break
    }
    case 'table':
    case 'chair': {
      const chair = p.kind === 'chair'
      const top = chair ? .45 : h
      legs(top - .05, .032, .065)
      m.box(oak, 0, top - .08, 0, w - .1, .07, d - .1)
      m.box(chair ? (p.id === 17 ? rust : pine) : honey, 0, top - .04, 0, w, .08, d, .029)
      if (chair) {
        const back = (d / 2 - .04) * (p.z > 1.5 ? -1 : 1)
        for (const s of sides) m.box(oak, s * (w / 2 - .052), (h + top) / 2, back, .038, h - top, .05)
        m.box(honey, 0, h - .083, back, w, .166, .08, .03)
      }
      break
    }
    case 'cabinet':
    case 'shelf': {
      const shelf = p.kind === 'shelf'
      // Sideboard doors face the centre of the room.
      const side = !shelf && d > w
      const span = side ? d : w
      const deep = side ? w : d
      const rows = shelf ? 4 : 2
      const t = .035
      const gap = (h - t) / rows
      m.box(shelf ? walnut : oak, 0, h / 2, -deep / 2 + .025, span, h, .05)
      for (const s of sides) m.box(oak, s * (span - t) / 2, h / 2, 0, t, h, deep)
      for (let i = 0; i <= rows; i++) {
        m.box(honey, 0, t / 2 + gap * i, 0, span, t, deep)
        if (i === rows) break
        const y = gap * i + t
        if (!shelf) {
          m.box('#eac69b', 0, y + gap / 2 - .018, -.01, span - .078, gap - .045, deep - .05)
          m.box(walnut, 0, y + gap * .57, deep / 2 - .02, span * .27, .021, .04)
        } else if ((p.id + i) % 3 === 0) {
          m.box('#cac0a6', 0, y + .105, .018, span * .7, .21, deep * .73, .014)
          m.box(ivory, 0, y + .14, deep * .365 + .023, .1, .035, .01)
        } else {
          const palette = [sage, ivory, rust, ochre, pine, '#e1b999']
          for (let j = 0; j < 6; j++) {
            const bh = (gap - t) * (.46 + ((j * 7 + i * 3) % 9) * .046)
            const x = (i % 2 === 0 ? -1 : 1) * (span / 2 - .092 - .074 * j)
            m.box(palette[(j + i + p.id) % 6], x, y + bh / 2, .06, .068, bh, .215)
          }
        }
      }
      if (side) {
        const result = m.mesh()
        result.rotation.y = p.x > 0 ? -Math.PI / 2 : Math.PI / 2
        return result
      }
      break
    }
    case 'bed':
      m.box(walnut, 0, .15, 0, w - .12, .3, d - .12)
      m.box(oak, 0, .27, 0, w, .13, d, .025)
      m.box(ivory, 0, .425, 0, w - .02, .23, d - .025, .075)
      m.box('#86aaa6', 0, .505, -d * .127, w, .205, d * .745, .065)
      m.box('#a7c4b8', 0, .605, d * .16, w, .067, .29, .029)
      m.box('#e8b372', 0, .605, -d * .32, w, .052, .34, .02)
      for (const s of sides) m.box(ivory, s * w / 4, h - .06, d * .368, w * .405, .12, .4, .06)
      break
    case 'plant': {
      const radius = Math.min(w, d) / 2
      m.part(new CylinderGeometry(radius * .65, radius * .49, h * .32, 16),
        p.id % 2 ? '#ca815e' : '#f2dfc3', 0, h * .16, 0)
      m.part(new CylinderGeometry(radius * .66, radius * .66, .04, 16), ivory, 0, h * .3, 0)
      m.part(new CylinderGeometry(radius * .54, radius * .54, .01, 16), walnut, 0, h * .32, 0)
      m.part(new CylinderGeometry(.014, .023, h * .54, 7), pine, 0, h * .58, 0)
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4
        const r = radius * (.46 - .025 * i)
        const leaf = new SphereGeometry(1, 7, 5).scale(.064, h * .125, .04)
        m.part(leaf, [pine, '#91b571', '#60935e'][i % 3], Math.cos(a) * r, h * (.48 + .035 * i),
          -Math.sin(a) * r, -.82 + i * .044, a)
      }
      break
    }
  }
  return m.mesh()
}

export function shell() {
  const fixed = new Model(), near = new Model()
  const { width: w, depth: d, height: h } = room
  fixed.box('#ba936e', 0, -.12, 0, w + .2, .16, d + .2)
  const tones = ['#e8c69e', '#f1d1aa', '#f5d7b3', '#eac7a7', '#edcfac']
  for (let i = 0; i < 28; i++) {
    const length = w / 4
    const offset = (i % 3) * length / 3
    for (let j = -1; j < 4; j++) {
      const start = Math.max(0, j * length + offset)
      const end = Math.min(w, (j + 1) * length + offset)
      if (start >= end) continue
      fixed.box(tones[(7 * i + 3 * (j + 1)) % 5], (start + end - w) / 2, -.02,
        -d / 2 + (i + .5) * d / 28, end - start - .003, .04, d / 28 - .003)
    }
  }
  const plaster = '#fcf5e6'
  for (const s of [-1, 1]) fixed.box(plaster, s * 2.9, h / 2, -3.05, 2.2, h, .1)
  fixed.box(plaster, 0, .425, -3.05, 3.6, .85, .1)
  fixed.box(plaster, 0, 2.275, -3.05, 3.6, .25, .1)
  for (const x of [-1.77, 0, 1.77]) fixed.box(ivory, x, 1.485, -3.05, .06, 1.21, .1)
  fixed.box(ivory, 0, 2.12, -3.05, 3.6, .06, .1)
  fixed.box(honey, 0, .865, -3.05, 3.6, .03, .1, .006)
  fixed.box('#e0e7d6', 4.05, h / 2, 0, .1, h, d + .2)
  near.box(plaster, 0, h / 2, 3.05, w, h, .1)
  near.box(plaster, -4.05, h / 2, 0, .1, h, d + .2)
  const walls = fixed.mesh(), cutaway = near.mesh()
  walls.castShadow = cutaway.castShadow = false
  return { walls, cutaway }
}

