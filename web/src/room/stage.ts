import {
  Box3, Box3Helper, Color, DirectionalLight, HemisphereLight, MathUtils,
  OrthographicCamera, PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3,
  WebGLRenderer
} from 'three'
import type { RoomModel } from './model.ts'
import { room, type Point } from './layout.ts'
import { furniture, shell } from './geometry.ts'

export function createStage(canvas: HTMLCanvasElement, model: RoomModel) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new Scene()
  const { walls, cutaway } = shell()
  const objects = model.pieces.map(furniture)
  const sunlight = new DirectionalLight(0xfff2db, 2.05)
  sunlight.position.set(-3.5, 8, 4)
  sunlight.castShadow = true
  sunlight.shadow.mapSize.set(1024, 1024)
  Object.assign(sunlight.shadow.camera, { left: -5.6, right: 5.6, top: 5.6, bottom: -5.6, near: .5, far: 18 })
  sunlight.shadow.camera.updateProjectionMatrix()
  sunlight.shadow.normalBias = .014
  sunlight.shadow.bias = -.00028
  sunlight.shadow.radius = 3
  const bounds = new Box3()
  const selection = new Box3Helper(bounds, 0x326244)
  scene.add(walls, cutaway, sunlight, new HemisphereLight(0xfffaff, 0xffead4, 1.85), ...objects, selection)
  const plan = new OrthographicCamera(-6, 6, 5, -5, .1, 50)
  plan.position.set(-5.6, 12.2, 11)
  plan.lookAt(0, .82, 0)
  const eye = new PerspectiveCamera(67, 1, .035, 40)
  const studio = new Color('#eff0ea')
  const sky = new Color('#c1deed')
  const floor = new Plane(new Vector3(0, 1, 0), 0)
  const ray = new Raycaster()
  const cursor = new Vector2()
  const point = new Vector3()

  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight)
    renderer.setSize(width, height, false)
    const aspect = width / height
    const half = Math.max(4.98, 5.55 / aspect)
    Object.assign(plan, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
    plan.updateProjectionMatrix()
    eye.aspect = aspect
    eye.updateProjectionMatrix()
  }

  function draw() {
    const inside = model.view === 'fps'
    cutaway.visible = inside
    scene.background = inside ? sky : studio
    selection.visible = !inside && !!model.selected
    for (let i = 0; i < objects.length; i++) {
      const mesh = objects[i], item = model.pieces[i]
      const p = model.drag?.item === item ? model.drag.preview : item
      // The design uses +Z towards the window. Three.js cameras face -Z at yaw zero.
      if (mesh.position.x !== p.x || mesh.position.z !== -p.z) {
        mesh.position.set(p.x, 0, -p.z)
        renderer.shadowMap.needsUpdate = true
      }
      if (item === model.selected && !inside) {
        bounds.min.set(p.x - item.width / 2, .008, -p.z - item.depth / 2)
        bounds.max.set(p.x + item.width / 2, item.height, -p.z + item.depth / 2)
      }
    }
    if (inside) {
      const { x, z, pitch, yaw } = model.pose
      eye.position.set(x, room.eye, -z)
      eye.rotation.set(MathUtils.degToRad(pitch), -MathUtils.degToRad(yaw), 0, 'YXZ')
    }
    renderer.render(scene, inside ? eye : plan)
  }

  function project(x: number, y: number): Point | null {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    cursor.set((x - rect.left) * 2 / rect.width - 1, 1 - (y - rect.top) * 2 / rect.height)
    ray.setFromCamera(cursor, plan)
    return ray.ray.intersectPlane(floor, point) ? { x: point.x, z: -point.z } : null
  }

  function pick() {
    const hit = ray.intersectObjects(objects, false)[0]
    return hit ? model.pieces[objects.indexOf(hit.object as typeof objects[number])].id : 0
  }

  function dispose() {
    for (const mesh of [walls, cutaway, ...objects]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    selection.dispose()
    sunlight.shadow.dispose()
    renderer.dispose()
  }
  resize()
  draw()
  return { draw, project, pick, resize, dispose }
}
