import * as THREE from 'three'
import { Enemy, Drop, Resource, Structure, randomDrop, type EnemyKind, type ResourceType, type StructureType } from './entities'
import { WORLD_SIZE } from './data'
import type { ItemId, ResourceState, SaveData } from './types'
import { distance2D, makeRng } from './utils'

interface Den {
  x: number
  z: number
  timer: number
  group: THREE.Group
}

const DEN_MAT = new THREE.MeshLambertMaterial({ color: 0x39302b, flatShading: true })
const WEB_MAT = new THREE.MeshBasicMaterial({ color: 0xcfc9b8, transparent: true, opacity: 0.35, side: THREE.DoubleSide })

export class World {
  seed: number
  readonly resources: Resource[] = []
  readonly structures: Structure[] = []
  readonly enemies: Enemy[] = []
  readonly drops: Drop[] = []
  private rng: () => number
  private root = new THREE.Group()
  private dens: Den[] = []
  private scene = new THREE.Scene()
  private water!: THREE.Mesh
  private ground!: THREE.Mesh
  private patchMats: THREE.MeshBasicMaterial[] = []
  private winter = false
  private houndTimer = 0

  constructor(seed: number) {
    this.seed = seed
    this.rng = makeRng(seed)
    this.scene.add(this.root)
    this.buildTerrain()
    this.generate()
  }

  get threeScene(): THREE.Scene {
    return this.scene
  }

  get groundMaterial(): THREE.MeshLambertMaterial {
    return this.ground.material as THREE.MeshLambertMaterial
  }

  get patchMaterials(): THREE.MeshBasicMaterial[] {
    return this.patchMats
  }

  get baseColors(): { ground: number; patches: number[] } {
    return {
      ground: this.winter ? 0x8a9b8c : 0x6b8147,
      patches: this.winter ? [0xd3dcd6, 0xb8c8c2] : [0x6d8047, 0x536938],
    }
  }

  private buildTerrain(): void {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshLambertMaterial({ color: 0x274d63 }),
    )
    this.water = water
    water.rotation.x = -Math.PI / 2
    water.position.y = -0.32
    water.receiveShadow = true
    this.root.add(water)

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 1, 1),
      new THREE.MeshLambertMaterial({ color: 0x6b8147 }),
    )
    this.ground = ground
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.root.add(ground)

    const patchGeo = new THREE.CircleGeometry(1, 10)
    const patchMatA = new THREE.MeshBasicMaterial({ color: 0x6d8047, transparent: true, opacity: 0.42, depthWrite: false })
    const patchMatB = new THREE.MeshBasicMaterial({ color: 0x536938, transparent: true, opacity: 0.34, depthWrite: false })
    this.patchMats = [patchMatA, patchMatB]
    const patchesA = new THREE.InstancedMesh(patchGeo, patchMatA, 45)
    const patchesB = new THREE.InstancedMesh(patchGeo, patchMatB, 45)
    const dummy = new THREE.Object3D()
    let ia = 0
    let ib = 0
    for (let i = 0; i < 90; i++) {
      const s = 0.8 + this.rng() * 2.6
      dummy.position.set(this.randomCoord(WORLD_SIZE * 0.48), 0.003, this.randomCoord(WORLD_SIZE * 0.48))
      dummy.rotation.set(-Math.PI / 2, 0, this.rng() * Math.PI)
      dummy.scale.set(s, s * (0.6 + this.rng() * 0.7), 1)
      dummy.updateMatrix()
      if (this.rng() > 0.5) patchesA.setMatrixAt(ia++, dummy.matrix)
      else patchesB.setMatrixAt(ib++, dummy.matrix)
    }
    patchesA.count = ia
    patchesB.count = ib
    patchesA.computeBoundingSphere()
    patchesB.computeBoundingSphere()
    this.root.add(patchesA, patchesB)
  }

  private randomCoord(range: number): number {
    return (this.rng() * 2 - 1) * range
  }

  private findSpot(
    minCenter: number,
    minGap: number,
    near?: { x: number; z: number; radius: number },
    biome?: 'forest' | 'rocky' | 'grassland' | 'swamp',
  ): { x: number; z: number } {
    for (let attempt = 0; attempt < 60; attempt++) {
      let x: number
      let z: number
      if (near) {
        const a = this.rng() * Math.PI * 2
        const r = near.radius * (0.65 + this.rng() * 0.5)
        x = near.x + Math.cos(a) * r
        z = near.z + Math.sin(a) * r
      } else {
        x = this.randomCoord(WORLD_SIZE * 0.46)
        z = this.randomCoord(WORLD_SIZE * 0.46)
        if (biome) {
          const west = biome === 'forest' || biome === 'swamp'
          const south = biome === 'rocky' || biome === 'swamp'
          x = (west ? -1 : 1) * (8 + Math.abs(x) * 0.75)
          z = (south ? -1 : 1) * (8 + Math.abs(z) * 0.75)
        }
        if (Math.hypot(x, z) < minCenter) continue
      }
      if (Math.abs(x) > WORLD_SIZE * 0.47 || Math.abs(z) > WORLD_SIZE * 0.47) continue
      let ok = true
      for (const r of this.resources) {
        if (distance2D(x, z, r.group.position.x, r.group.position.z) < minGap) {
          ok = false
          break
        }
      }
      if (ok) return { x, z }
    }
    return { x: this.randomCoord(WORLD_SIZE * 0.4), z: this.randomCoord(WORLD_SIZE * 0.4) }
  }

  private addResource(type: ResourceType, x: number, z: number): Resource {
    const res = new Resource(type, x, z, this.rng)
    this.resources.push(res)
    this.root.add(res.group)
    return res
  }

  private makeDen(x: number, z: number): void {
    const group = new THREE.Group()
    group.position.set(x, 0, z)
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.15, 12), DEN_MAT)
    hole.rotation.x = -Math.PI / 2
    hole.position.y = 0.012
    group.add(hole)
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.12, 0.018, 3, 16), WEB_MAT)
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.02
      ring.rotation.z = i * 0.4
      group.add(ring)
    }
    this.root.add(group)
    this.dens.push({ x, z, timer: this.rng() * 20, group })
  }

  private generate(): void {
    const counts: [ResourceType, number, 'forest' | 'rocky' | 'grassland' | 'swamp'][] = [
      ['tree', 95, 'forest'],
      ['rock', 56, 'rocky'],
      ['grass', 82, 'grassland'],
      ['berry', 44, 'grassland'],
    ]
    for (const [type, count, biome] of counts) {
      const gap = type === 'tree' ? 3.2 : 1.8
      for (let i = 0; i < count; i++) {
        const spot = this.findSpot(8, gap, undefined, biome)
        this.addResource(type, spot.x, spot.z)
      }
    }

    const starter: [ResourceType, number, number][] = [
      ['tree', 7, -3],
      ['tree', -8, 4],
      ['rock', 5, 7],
      ['grass', -3, 6],
      ['grass', 2, -6],
      ['berry', 9, 1],
      ['berry', -6, -7],
    ]
    for (const [type, x, z] of starter) this.addResource(type, x, z)

    for (let i = 0; i < 5; i++) {
      const spot = this.findSpot(8, 4, undefined, 'swamp')
      this.makeDen(spot.x, spot.z)
    }
    for (let i = 0; i < 4; i++) {
      const spot = this.findSpot(20, 5, undefined, 'grassland')
      this.spawnEnemy(spot.x, spot.z, 'pig')
    }
  }

  clear(): void {
    for (const r of this.resources) r.dispose()
    for (const e of this.enemies) e.dispose()
    for (const s of this.structures) s.dispose()
    for (const d of this.drops) d.dispose()
    for (const d of this.dens) d.group.parent?.remove(d.group)
    this.resources.length = 0
    this.enemies.length = 0
    this.structures.length = 0
    this.drops.length = 0
    this.dens.length = 0
  }

  regenerate(seed?: number): void {
    this.clear()
    this.seed = seed ?? Math.floor(Math.random() * 1e9)
    this.rng = makeRng(this.seed)
    this.generate()
  }

  addStructure(type: StructureType, x: number, z: number): Structure {
    const struct = new Structure(type, x, z)
    this.structures.push(struct)
    this.root.add(struct.group)
    return struct
  }

  spawnDrop(item: ItemId, count: number, x: number, z: number): void {
    if (count <= 0) return
    const drop = randomDrop(this.rng, item, count, x, z)
    this.drops.push(drop)
    this.root.add(drop.group)
  }

  spawnResource(type: ResourceType, x: number, z: number): Resource {
    return this.addResource(type, x, z)
  }

  spawnEnemy(x: number, z: number, kind: EnemyKind = 'spider'): Enemy {
    const enemy = new Enemy(x, z, this.rng, kind)
    this.enemies.push(enemy)
    this.root.add(enemy.group)
    return enemy
  }

  removeResource(resource: Resource): void {
    const i = this.resources.indexOf(resource)
    if (i >= 0) this.resources.splice(i, 1)
    resource.dispose()
  }

  removeEnemy(enemy: Enemy): void {
    const i = this.enemies.indexOf(enemy)
    if (i >= 0) this.enemies.splice(i, 1)
    enemy.dispose()
  }

  removeDrop(drop: Drop): void {
    const i = this.drops.indexOf(drop)
    if (i >= 0) this.drops.splice(i, 1)
    drop.dispose()
  }

  findNearestResource(x: number, z: number, range: number): Resource | null {
    let best: Resource | null = null
    let bestD = range
    for (const r of this.resources) {
      if (!r.alive) continue
      const d = distance2D(x, z, r.group.position.x, r.group.position.z)
      if (d < bestD) {
        bestD = d
        best = r
      }
    }
    return best
  }

  findNearestEnemy(x: number, z: number, range: number): Enemy | null {
    let best: Enemy | null = null
    let bestD = range
    for (const e of this.enemies) {
      if (!e.alive) continue
      const d = distance2D(x, z, e.group.position.x, e.group.position.z)
      if (d < bestD) {
        bestD = d
        best = e
      }
    }
    return best
  }

  findNearestFire(x: number, z: number, range: number): Structure | null {
    let best: Structure | null = null
    let bestD = range
    for (const s of this.structures) {
      if (!s.lit) continue
      const d = distance2D(x, z, s.group.position.x, s.group.position.z)
      if (d < bestD) {
        bestD = d
        best = s
      }
    }
    return best
  }

  findNearestStructureOfType(x: number, z: number, range: number, type: StructureType): Structure | null {
    let best: Structure | null = null
    let bestD = range
    for (const s of this.structures) {
      if (s.type !== type) continue
      const d = distance2D(x, z, s.group.position.x, s.group.position.z)
      if (d < bestD) {
        bestD = d
        best = s
      }
    }
    return best
  }

  findStructureAt(x: number, z: number, range: number): Structure | null {
    let best: Structure | null = null
    let bestD = range
    for (const s of this.structures) {
      const d = distance2D(x, z, s.group.position.x, s.group.position.z)
      if (d < bestD) {
        bestD = d
        best = s
      }
    }
    return best
  }

  setWinter(winter: boolean): void {
    if (this.winter === winter) return
    this.winter = winter
    ;(this.water.material as THREE.MeshLambertMaterial).color.setHex(winter ? 0x7fa8bf : 0x274d63)
    ;(this.ground.material as THREE.MeshLambertMaterial).color.setHex(winter ? 0x8a9b8c : 0x6b8147)
    this.patchMats[0]?.color.setHex(winter ? 0xd3dcd6 : 0x6d8047)
    this.patchMats[1]?.color.setHex(winter ? 0xb8c8c2 : 0x536938)
  }

  update(dt: number, playerPos: THREE.Vector3, night: boolean): void {
    for (const r of this.resources) r.update(dt, this.winter)
    for (const s of this.structures) s.update(dt)
    for (const d of this.drops) d.update(dt)

    for (const e of [...this.enemies]) {
      e.update(dt, playerPos, () => {
        // 伤害由 Game 注入的回调处理
        this.onEnemyAttack?.(e)
      })
      if (!e.alive) this.removeEnemy(e)
    }

    for (const d of this.dens) {
      d.timer += dt
      if (d.timer > 42 && this.enemies.length < 12 && (night || distance2D(playerPos.x, playerPos.z, d.x, d.z) < 20)) {
        d.timer = 0
        this.spawnEnemy(d.x + (this.rng() - 0.5) * 2, d.z + (this.rng() - 0.5) * 2)
      }
    }

    this.houndTimer += dt
    if (this.houndTimer > 95 && night && this.enemies.length < 14) {
      this.houndTimer = 0
      const a = this.rng() * Math.PI * 2
      const count = 2 + Math.floor(this.rng() * 2)
      for (let i = 0; i < count; i++) {
        const angle = a + i * 0.35
        this.spawnEnemy(playerPos.x + Math.cos(angle) * 18, playerPos.z + Math.sin(angle) * 18, 'hound')
      }
    }
  }

  onEnemyAttack?: (enemy: Enemy) => void

  serialize(): Pick<SaveData, 'resources' | 'structures'> & { seed: number } {
    return {
      seed: this.seed,
      resources: this.resources.map<ResourceState>((r) => ({ alive: r.alive, hp: r.hp, respawn: r.respawn })),
      structures: this.structures.map((s) => ({
        type: s.type as ItemId,
        x: Number(s.group.position.x.toFixed(2)),
        z: Number(s.group.position.z.toFixed(2)),
        fuel: Number(s.fuel.toFixed(1)),
      })),
    }
  }

  applyResourceStates(states: ResourceState[]): void {
    states.forEach((state, i) => {
      const r = this.resources[i]
      if (!r) return
      r.alive = state.alive
      r.hp = state.hp
      r.respawn = state.respawn
      r.group.visible = state.alive
    })
  }

  applyStructures(saves: SaveData['structures']): void {
    for (const s of saves) {
      if (s.type !== 'campfire' && s.type !== 'firepit' && s.type !== 'science_machine') continue
      const struct = this.addStructure(s.type, s.x, s.z)
      struct.fuel = s.fuel
    }
  }
}
