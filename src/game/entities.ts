import * as THREE from 'three'
import { actionWeight, blendPose, damp, getClip, NEUTRAL_POSE, POSE_KEYS, sampleClip, turnTowards, type PlayerAction, type Pose } from './animation'
import { ITEMS, INVENTORY_SIZE } from './data'
import type { ItemId, Slot, Stats } from './types'
import { clamp, pick } from './utils'

export type ResourceType = 'tree' | 'rock' | 'grass' | 'berry'
export type StructureType = 'campfire' | 'firepit' | 'science_machine' | 'alchemy_engine' | 'crockpot' | 'icebox'
export type EnemyKind = 'spider' | 'hound' | 'pig'

const MAT = {
  trunk: new THREE.MeshLambertMaterial({ color: 0x6b4a2c }),
  leavesA: new THREE.MeshLambertMaterial({ color: 0x417a3c }),
  leavesB: new THREE.MeshLambertMaterial({ color: 0x539145 }),
  rock: new THREE.MeshLambertMaterial({ color: 0x85837e, flatShading: true }),
  rockDark: new THREE.MeshLambertMaterial({ color: 0x66645f, flatShading: true }),
  grass: new THREE.MeshLambertMaterial({ color: 0x8fae4a }),
  berryLeaf: new THREE.MeshLambertMaterial({ color: 0x4f7f3d }),
  berry: new THREE.MeshLambertMaterial({ color: 0x9b4f7d }),
  coal: new THREE.MeshLambertMaterial({ color: 0x322b26 }),
  flame: new THREE.MeshBasicMaterial({ color: 0xff9b32 }),
  flameCore: new THREE.MeshBasicMaterial({ color: 0xffe082 }),
  metal: new THREE.MeshLambertMaterial({ color: 0x8d9298, flatShading: true }),
  wood: new THREE.MeshLambertMaterial({ color: 0x7a5230 }),
  spider: new THREE.MeshLambertMaterial({ color: 0x2a2430, flatShading: true }),
  spiderLeg: new THREE.MeshLambertMaterial({ color: 0x19161e }),
  eye: new THREE.MeshBasicMaterial({ color: 0xe05a4a }),
  skin: new THREE.MeshLambertMaterial({ color: 0xe6c39a }),
  coat: new THREE.MeshLambertMaterial({ color: 0x4c6079 }),
  hat: new THREE.MeshLambertMaterial({ color: 0x9a4a3c }),
  dark: new THREE.MeshLambertMaterial({ color: 0x2b2724 }),
  shirt: new THREE.MeshLambertMaterial({ color: 0xe8dcc0 }),
  belt: new THREE.MeshLambertMaterial({ color: 0x4a3526 }),
  buckle: new THREE.MeshLambertMaterial({ color: 0xd7ae3c }),
  scarf: new THREE.MeshLambertMaterial({ color: 0xa34b40 }),
  hair: new THREE.MeshLambertMaterial({ color: 0x503423 }),
  eyeDark: new THREE.MeshBasicMaterial({ color: 0x231d1a }),
  mouth: new THREE.MeshBasicMaterial({ color: 0x8a4a45 }),
  hatBrim: new THREE.MeshLambertMaterial({ color: 0x5d4631 }),
  hatCrown: new THREE.MeshLambertMaterial({ color: 0x6e543a }),
  boot: new THREE.MeshLambertMaterial({ color: 0x3b2d23 }),
  backpack: new THREE.MeshLambertMaterial({ color: 0x8a6a45 }),
  hound: new THREE.MeshLambertMaterial({ color: 0x8d8578, flatShading: true }),
  pig: new THREE.MeshLambertMaterial({ color: 0xd8a7a0, flatShading: true }),
  snout: new THREE.MeshLambertMaterial({ color: 0xe8c1b8 }),
  ice: new THREE.MeshLambertMaterial({ color: 0x9fc4d8, flatShading: true }),
}

const GEO = {
  trunk: new THREE.CylinderGeometry(0.16, 0.24, 2.1, 7),
  canopy: new THREE.ConeGeometry(1.15, 2.3, 8),
  rock: new THREE.DodecahedronGeometry(0.62, 0),
  rockSmall: new THREE.DodecahedronGeometry(0.34, 0),
  grassBlade: new THREE.ConeGeometry(0.09, 0.75, 4),
  bush: new THREE.SphereGeometry(0.55, 8, 6),
  berry: new THREE.SphereGeometry(0.13, 6, 5),
  log: new THREE.CylinderGeometry(0.13, 0.13, 1.5, 6),
  flame: new THREE.ConeGeometry(0.38, 1.0, 7),
  flameSmall: new THREE.ConeGeometry(0.22, 0.62, 7),
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  leg: new THREE.CylinderGeometry(0.035, 0.035, 0.85, 5),
  eye: new THREE.SphereGeometry(0.075, 6, 5),
  gear: new THREE.TorusGeometry(0.34, 0.1, 6, 12),
  torso: new THREE.CylinderGeometry(0.34, 0.43, 0.78, 10),
  beltRing: new THREE.CylinderGeometry(0.44, 0.44, 0.1, 10),
  scarfRing: new THREE.TorusGeometry(0.34, 0.085, 6, 12),
  armLimb: new THREE.CylinderGeometry(0.12, 0.14, 0.6, 8),
  hand: new THREE.SphereGeometry(0.1, 8, 6),
  legLimb: new THREE.CylinderGeometry(0.13, 0.12, 0.6, 8),
  boot: new THREE.BoxGeometry(0.22, 0.16, 0.3),
  faceEye: new THREE.SphereGeometry(0.05, 7, 6),
  nose: new THREE.ConeGeometry(0.055, 0.14, 6),
  mouthBox: new THREE.BoxGeometry(0.12, 0.025, 0.02),
  hairCap: new THREE.SphereGeometry(0.36, 10, 8),
  hatBrim: new THREE.CylinderGeometry(0.46, 0.46, 0.05, 12),
  hatCrown: new THREE.CylinderGeometry(0.26, 0.31, 0.24, 10),
  hatBand: new THREE.CylinderGeometry(0.315, 0.315, 0.06, 10),
  toolHandle: new THREE.CylinderGeometry(0.035, 0.04, 0.8, 6),
  axeHead: new THREE.BoxGeometry(0.34, 0.22, 0.07),
  pickHead: new THREE.BoxGeometry(0.52, 0.09, 0.09),
  shovelBlade: new THREE.BoxGeometry(0.3, 0.34, 0.06),
  torchTip: new THREE.ConeGeometry(0.1, 0.28, 6),
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export class Resource {
  readonly group = new THREE.Group()
  readonly type: ResourceType
  hp: number
  readonly maxHp: number
  alive = true
  respawn = 0
  readonly baseScale: number
  private flash = 0

  constructor(type: ResourceType, x: number, z: number, rng: () => number) {
    this.type = type
    this.baseScale = 0.85 + rng() * 0.4
    this.maxHp = type === 'tree' ? 4 : type === 'rock' ? 5 : 1
    this.hp = this.maxHp
    this.group.position.set(x, 0, z)
    this.group.rotation.y = rng() * Math.PI * 2
    this.group.scale.setScalar(this.baseScale)
    this.build(rng)
    this.group.userData.entity = this
  }

  private build(rng: () => number): void {
    switch (this.type) {
      case 'tree': {
        this.group.add(mesh(GEO.trunk, MAT.trunk, 0, 1.05, 0))
        const crown = mesh(GEO.canopy, rng() > 0.5 ? MAT.leavesA : MAT.leavesB, 0, 2.55, 0)
        crown.rotation.z = (rng() - 0.5) * 0.12
        this.group.add(crown)
        const crown2 = mesh(GEO.canopy, MAT.leavesA, 0.15, 3.25, -0.1)
        crown2.scale.setScalar(0.68)
        this.group.add(crown2)
        break
      }
      case 'rock': {
        const main = mesh(GEO.rock, MAT.rock, 0, 0.45, 0)
        main.scale.set(1, 0.78, 0.9)
        this.group.add(main)
        const chip = mesh(GEO.rockSmall, MAT.rockDark, 0.5, 0.22, 0.28)
        chip.rotation.set(rng(), rng(), rng())
        this.group.add(chip)
        break
      }
      case 'grass': {
        for (let i = 0; i < 4; i++) {
          const blade = mesh(GEO.grassBlade, MAT.grass, (rng() - 0.5) * 0.5, 0.38, (rng() - 0.5) * 0.5)
          blade.rotation.z = (rng() - 0.5) * 0.5
          blade.scale.y = 0.7 + rng() * 0.5
          this.group.add(blade)
        }
        break
      }
      case 'berry': {
        const bush = mesh(GEO.bush, MAT.berryLeaf, 0, 0.48, 0)
        bush.scale.y = 0.8
        this.group.add(bush)
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2
          this.group.add(mesh(GEO.berry, MAT.berry, Math.cos(a) * 0.42, 0.58 + rng() * 0.2, Math.sin(a) * 0.42))
        }
        break
      }
    }
  }

  hit(damage: number): boolean {
    if (!this.alive) return false
    this.hp -= damage
    this.flash = 0.14
    if (this.hp <= 0) {
      this.alive = false
      this.group.visible = false
      this.respawn = this.type === 'berry' ? 75 : this.type === 'grass' ? 55 : 0
      return true
    }
    return false
  }

  update(dt: number, winter = false): void {
    if (!this.alive && this.respawn > 0 && !winter) {
      this.respawn -= dt
      if (this.respawn <= 0) {
        this.alive = true
        this.hp = this.maxHp
        this.group.visible = true
      }
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt)
      this.group.scale.setScalar(this.baseScale * (1 + this.flash * 0.9))
    }
  }

  rollDrops(rng: () => number): { item: ItemId; count: number }[] {
    switch (this.type) {
      case 'tree':
        return [{ item: 'log', count: 2 + Math.floor(rng() * 2) }, { item: 'twig', count: rng() > 0.5 ? 1 : 0 }]
      case 'rock':
        return [
          { item: 'rock', count: 1 + Math.floor(rng() * 2) },
          { item: 'flint', count: rng() > 0.35 ? 1 : 0 },
          { item: 'gold', count: rng() > 0.86 ? 1 : 0 },
        ]
      case 'grass':
        return [{ item: 'grass', count: 2 }]
      case 'berry':
        return [{ item: 'berry', count: 1 + Math.floor(rng() * 2) }]
    }
  }

  dispose(): void {
    this.group.parent?.remove(this.group)
  }
}

export class Enemy {
  readonly group = new THREE.Group()
  readonly home = new THREE.Vector3()
  readonly kind: EnemyKind
  hp = 42
  alive = true
  attackCd = 0
  hitFlash = 0
  friendlyTimer = 0
  private state: 'idle' | 'chase' | 'home' = 'idle'
  private wander = 0
  private speed = 2.5
  private provoked = false

  constructor(x: number, z: number, rng: () => number, kind: EnemyKind = 'spider') {
    this.kind = kind
    this.home.set(x, 0, z)
    this.group.position.set(x, 0, z)
    this.wander = rng() * Math.PI * 2
    this.hp = kind === 'hound' ? 32 : kind === 'pig' ? 60 : 42
    this.speed = kind === 'hound' ? 3.6 : kind === 'pig' ? 1.9 : 2.5
    this.build()
    this.group.userData.entity = this
  }

  private build(): void {
    if (this.kind === 'spider') {
      const body = mesh(GEO.sphere, MAT.spider, 0, 0.45, 0)
      body.scale.set(1.0, 0.7, 1.15)
      this.group.add(body)
      const abdomen = mesh(GEO.sphere, MAT.spider, 0, 0.42, 0.45)
      abdomen.scale.setScalar(0.66)
      this.group.add(abdomen)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const leg = mesh(GEO.leg, MAT.spiderLeg, side * 0.48, 0.34, -0.35 + i * 0.25)
          leg.rotation.z = side * 0.85
          leg.rotation.y = (i - 1.5) * 0.22
          this.group.add(leg)
        }
        this.group.add(mesh(GEO.eye, MAT.eye, side * 0.14, 0.58, -0.42))
      }
      return
    }

    const mat = this.kind === 'hound' ? MAT.hound : MAT.pig
    const body = mesh(GEO.sphere, mat, 0, 0.55, 0)
    body.scale.set(this.kind === 'hound' ? 1.25 : 1.05, 0.85, 0.75)
    this.group.add(body)
    const head = mesh(GEO.sphere, mat, 0, 0.72, -0.55)
    head.scale.setScalar(this.kind === 'hound' ? 0.62 : 0.55)
    this.group.add(head)
    const snout = mesh(GEO.sphere, MAT.snout, 0, 0.66, -0.82)
    snout.scale.set(0.55, 0.4, 0.45)
    this.group.add(snout)
    for (const side of [-1, 1]) {
      this.group.add(mesh(GEO.eye, MAT.eyeDark, side * 0.2, 0.82, -0.72))
      const leg = mesh(GEO.leg, mat, side * 0.3, 0.22, 0.1)
      leg.scale.y = 0.5
      this.group.add(leg)
      if (this.kind === 'pig') {
        const ear = mesh(new THREE.ConeGeometry(0.16, 0.28, 5), mat, side * 0.3, 1.0, -0.5)
        ear.rotation.z = side * 0.3
        this.group.add(ear)
      }
    }
  }

  update(dt: number, playerPos: THREE.Vector3, onAttack: () => void): void {
    if (!this.alive) return
    this.attackCd = Math.max(0, this.attackCd - dt)
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt)

    if (this.friendlyTimer > 0) this.friendlyTimer = Math.max(0, this.friendlyTimer - dt)

    const dx = playerPos.x - this.group.position.x
    const dz = playerPos.z - this.group.position.z
    const dist = Math.hypot(dx, dz)
    const canChase = this.kind !== 'pig' || this.provoked
    const chaseRange = this.kind === 'hound' ? 14 : 9

    if (this.friendlyTimer > 0) this.state = 'chase'
    else if (canChase && dist < chaseRange) this.state = 'chase'
    else if (dist > 16) this.state = 'home'
    else if (this.state !== 'home') this.state = 'idle'

    let tx = this.home.x
    let tz = this.home.z
    if (this.friendlyTimer > 0) {
      tx = playerPos.x + 1.6
      tz = playerPos.z + 1.6
    } else if (this.state === 'chase') {
      tx = playerPos.x
      tz = playerPos.z
      this.group.rotation.y = Math.atan2(-dx, -dz)
      if (dist < 1.5 && this.attackCd === 0 && canChase) {
        this.attackCd = this.kind === 'hound' ? 0.95 : 1.25
        onAttack()
      }
    } else if (this.state === 'idle') {
      this.wander += dt * 0.7
      tx = this.home.x + Math.cos(this.wander) * 2.2
      tz = this.home.z + Math.sin(this.wander) * 2.2
    }

    const mdx = tx - this.group.position.x
    const mdz = tz - this.group.position.z
    const mlen = Math.hypot(mdx, mdz)
    if (mlen > 0.25) {
      const step = Math.min(this.speed * dt, mlen)
      this.group.position.x += (mdx / mlen) * step
      this.group.position.z += (mdz / mlen) * step
      this.group.position.y = Math.abs(Math.sin(this.wander + performance.now() * 0.008)) * 0.045
    }
    if (this.hitFlash > 0) this.group.scale.setScalar(1 + this.hitFlash * 1.5)
    else this.group.scale.setScalar(1)
  }

  feed(): void {
    if (this.kind !== 'pig') return
    this.friendlyTimer = 60
    this.provoked = false
    this.state = 'idle'
  }

  hit(damage: number): boolean {
    this.hp -= damage
    this.hitFlash = 0.12
    if (this.kind === 'pig') this.provoked = true
    if (this.hp <= 0) {
      this.alive = false
      this.group.visible = false
      return true
    }
    return false
  }

  rollDrops(rng: () => number): { item: ItemId; count: number }[] {
    if (this.kind === 'hound') {
      return [
        { item: 'hound_tooth', count: 1 },
        { item: 'monster_meat', count: 1 },
      ]
    }
    if (this.kind === 'pig') {
      return [
        { item: 'pig_skin', count: 1 },
        { item: 'monster_meat', count: 1 },
      ]
    }
    return [
      { item: 'monster_meat', count: 1 },
      { item: 'silk', count: rng() > 0.4 ? 1 : 0 },
    ]
  }

  dispose(): void {
    this.group.parent?.remove(this.group)
  }
}

export class Structure {
  readonly group = new THREE.Group()
  readonly type: StructureType
  readonly maxFuel: number
  fuel: number
  private light: THREE.PointLight | null = null
  private flame: THREE.Mesh | null = null
  private phase = 0

  constructor(type: StructureType, x: number, z: number) {
    this.type = type
    this.maxFuel = type === 'campfire' ? 110 : type === 'firepit' ? 260 : 0
    this.fuel = this.maxFuel
    this.group.position.set(x, 0, z)
    this.build()
    this.group.userData.entity = this
  }

  private build(): void {
    if (this.type === 'campfire' || this.type === 'firepit') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        const stone = mesh(GEO.rockSmall, MAT.rockDark, Math.cos(a) * 0.65, 0.18, Math.sin(a) * 0.65)
        stone.scale.setScalar(0.9)
        this.group.add(stone)
      }
      for (let i = 0; i < 3; i++) {
        const logMesh = mesh(GEO.log, MAT.wood, 0, 0.18, 0)
        logMesh.rotation.y = (i / 3) * Math.PI
        logMesh.rotation.z = Math.PI / 2 - 0.16
        this.group.add(logMesh)
      }
      this.group.add(mesh(GEO.rockSmall, MAT.coal, 0, 0.22, 0))
      this.flame = mesh(this.type === 'firepit' ? GEO.flame : GEO.flameSmall, MAT.flame, 0, 0.75, 0)
      this.group.add(this.flame)
      const core = mesh(GEO.flameSmall, MAT.flameCore, 0, 0.6, 0)
      core.scale.setScalar(0.45)
      this.group.add(core)
      this.light = new THREE.PointLight(0xffa348, this.type === 'firepit' ? 3.2 : 2.2, this.type === 'firepit' ? 13 : 10, 1.6)
      this.light.position.set(0, 1.2, 0)
      this.group.add(this.light)
    } else if (this.type === 'science_machine') {
      const base = mesh(GEO.box, MAT.wood, 0, 0.25, 0)
      base.scale.set(2.2, 0.5, 1.6)
      this.group.add(base)
      const pillar = mesh(GEO.box, MAT.metal, 0, 1.0, 0)
      pillar.scale.set(0.5, 1.4, 0.5)
      this.group.add(pillar)
      const gear = mesh(GEO.gear, MAT.metal, 0, 1.5, 0)
      gear.rotation.x = Math.PI / 2
      this.group.add(gear)
      const top = mesh(GEO.box, MAT.metal, 0, 1.85, 0)
      top.scale.set(1.4, 0.18, 1.2)
      this.group.add(top)
      const antenna = mesh(GEO.leg, MAT.metal, 0.5, 2.35, 0)
      antenna.scale.y = 1.2
      this.group.add(antenna)
    } else if (this.type === 'alchemy_engine') {
      const base = mesh(GEO.box, MAT.wood, 0, 0.3, 0)
      base.scale.set(2.6, 0.6, 2)
      this.group.add(base)
      const boiler = mesh(GEO.sphere, MAT.buckle, 0, 1.0, 0)
      boiler.scale.set(1.5, 1.3, 1.3)
      this.group.add(boiler)
      const gearA = mesh(GEO.gear, MAT.metal, -0.7, 1.4, 0)
      gearA.rotation.x = Math.PI / 2
      this.group.add(gearA)
      const gearB = mesh(GEO.gear, MAT.metal, 0.7, 1.1, 0)
      gearB.rotation.x = Math.PI / 2
      gearB.scale.setScalar(0.75)
      this.group.add(gearB)
      const antenna = mesh(GEO.leg, MAT.metal, 0, 1.9, 0)
      antenna.scale.y = 1.6
      this.group.add(antenna)
    } else if (this.type === 'crockpot') {
      const body = mesh(GEO.sphere, MAT.belt, 0, 0.5, 0)
      body.scale.set(1.7, 1.3, 1.4)
      this.group.add(body)
      const rim = mesh(GEO.gear, MAT.metal, 0, 0.9, 0)
      rim.rotation.x = Math.PI / 2
      rim.scale.setScalar(1.3)
      this.group.add(rim)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        this.group.add(mesh(GEO.rockSmall, MAT.rockDark, Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8))
      }
    } else {
      const body = mesh(GEO.box, MAT.ice, 0, 0.9, 0)
      body.scale.set(1.8, 1.8, 1.4)
      this.group.add(body)
      const door = mesh(GEO.box, MAT.metal, 0, 0.85, -0.72)
      door.scale.set(1.2, 1.3, 0.08)
      this.group.add(door)
      const handle = mesh(GEO.box, MAT.metal, 0.45, 0.85, -0.79)
      handle.scale.set(0.1, 0.35, 0.08)
      this.group.add(handle)
      const frost = mesh(GEO.sphere, MAT.flameCore, 0, 1.95, 0)
      frost.scale.setScalar(0.35)
      this.group.add(frost)
    }
  }

  get lit(): boolean {
    return this.maxFuel > 0 && this.fuel > 0
  }

  addFuel(seconds: number): void {
    if (this.maxFuel === 0) return
    this.fuel = Math.min(this.maxFuel, this.fuel + seconds)
  }

  update(dt: number): void {
    if (!this.lit) {
      if (this.light) this.light.intensity = 0
      if (this.flame) this.flame.visible = false
      return
    }
    this.fuel = Math.max(0, this.fuel - dt)
    this.phase += dt * 9
    const flicker = 0.85 + Math.sin(this.phase) * 0.12 + Math.sin(this.phase * 2.3) * 0.06
    if (this.light) this.light.intensity = (this.type === 'firepit' ? 3.2 : 2.2) * flicker
    if (this.flame) {
      this.flame.visible = true
      this.flame.scale.set(flicker, 0.9 + flicker * 0.2, flicker)
      this.flame.rotation.y += dt * 1.2
    }
  }

  dispose(): void {
    this.group.parent?.remove(this.group)
  }
}

export class Drop {
  readonly group = new THREE.Group()
  readonly item: ItemId
  count: number
  life = 100
  private baseY = 0.45
  private phase: number

  constructor(item: ItemId, count: number, x: number, z: number) {
    this.item = item
    this.count = count
    this.phase = Math.random() * Math.PI * 2
    this.group.position.set(x, this.baseY, z)
    const def = ITEMS[item]
    const m = mesh(GEO.box, new THREE.MeshLambertMaterial({ color: def.color, flatShading: true }))
    m.scale.setScalar(0.34)
    m.rotation.set(0.3, 0.5, 0.2)
    this.group.add(m)
    this.group.userData.entity = this
  }

  update(dt: number): void {
    this.life -= dt
    this.phase += dt * 3
    this.group.position.y = this.baseY + Math.sin(this.phase) * 0.1
    this.group.rotation.y += dt * 1.5
    if (this.life < 8) this.group.visible = Math.floor(this.life * 4) % 2 === 0
  }

  dispose(): void {
    this.group.parent?.remove(this.group)
    for (const child of this.group.children) {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) child.material.dispose()
    }
  }
}

const ARM_DOWN = new THREE.Vector3(0, -1, 0)

const POSE_RATES: Record<keyof Pose, number> = {
  rightArmX: 30,
  rightArmZ: 18,
  leftArmX: 30,
  leftArmZ: 18,
  torsoX: 14,
  torsoY: 14,
  headX: 12,
  headY: 12,
  rootY: 16,
}

export class Player {
  readonly group = new THREE.Group()
  readonly stats: Stats = { health: 100, hunger: 100, sanity: 100 }
  readonly inventory: Slot[] = Array.from({ length: INVENTORY_SIZE }, () => ({ item: null, count: 0 }))
  selected = 0
  speed = 4.8
  action: PlayerAction = 'none'
  actionTimer = 0
  hurtFlash = 0
  torchEquipped = false
  private actionDuration = 0
  private walkPhase = 0
  private idlePhase = 0
  private legSwing = 0
  private pose: Pose = { ...NEUTRAL_POSE }
  private body!: THREE.Group
  private head!: THREE.Group
  private leftArm!: THREE.Group
  private leftSleeve!: THREE.Mesh
  private leftHand!: THREE.Mesh
  private rightArm!: THREE.Group
  private leftLeg!: THREE.Group
  private rightLeg!: THREE.Group
  private axeTool!: THREE.Group
  private leftGripAnchor!: THREE.Object3D
  private pickTool!: THREE.Group
  private shovelTool!: THREE.Group
  private torchTool!: THREE.Group
  private torchLight!: THREE.PointLight
  private gripBlend = 0
  private readonly leftSleeveRest = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    scale: new THREE.Vector3(),
  }
  private readonly leftHandRest = new THREE.Vector3()
  private readonly tmpWorld = new THREE.Vector3()
  private readonly tmpLocal = new THREE.Vector3()
  private readonly tmpMid = new THREE.Vector3()
  private readonly tmpDir = new THREE.Vector3()
  private readonly tmpScale = new THREE.Vector3()
  private readonly tmpQuat = new THREE.Quaternion()

  constructor(x: number, z: number) {
    this.group.position.set(x, 0, z)
    this.build()
    this.group.scale.setScalar(1)
    this.group.userData.entity = this
  }

  private build(): void {
    this.leftLeg = this.makeLeg(-1)
    this.rightLeg = this.makeLeg(1)
    this.group.add(this.leftLeg, this.rightLeg)

    this.body = new THREE.Group()
    this.group.add(this.body)
    this.body.add(mesh(GEO.torso, MAT.coat, 0, 1.15, 0))
    this.body.add(mesh(new THREE.BoxGeometry(0.42, 0.5, 0.06), MAT.shirt, 0, 1.18, -0.36))
    this.body.add(mesh(GEO.beltRing, MAT.belt, 0, 0.82, 0))
    this.body.add(mesh(new THREE.BoxGeometry(0.15, 0.11, 0.05), MAT.buckle, 0, 0.82, -0.45))
    const scarf = mesh(GEO.scarfRing, MAT.scarf, 0, 1.58, 0)
    scarf.rotation.x = Math.PI / 2
    this.body.add(scarf)
    this.body.add(mesh(new THREE.BoxGeometry(0.4, 0.44, 0.16), MAT.backpack, 0, 1.15, 0.45))
    this.body.add(mesh(new THREE.BoxGeometry(0.44, 0.13, 0.08), MAT.belt, 0, 1.32, 0.5))
    for (const side of [-1, 1]) {
      this.body.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), MAT.belt, side * 0.17, 1.18, 0.36))
    }

    this.leftArm = this.makeArm(-1)
    this.leftSleeve = this.leftArm.children[0] as THREE.Mesh
    this.leftHand = this.leftArm.children[1] as THREE.Mesh
    this.leftSleeveRest.position.copy(this.leftSleeve.position)
    this.leftSleeveRest.quaternion.copy(this.leftSleeve.quaternion)
    this.leftSleeveRest.scale.copy(this.leftSleeve.scale)
    this.leftHandRest.copy(this.leftHand.position)
    this.rightArm = this.makeArm(1)
    this.body.add(this.leftArm, this.rightArm)

    this.head = new THREE.Group()
    this.head.position.set(0, 1.6, 0)
    this.body.add(this.head)
    this.buildHead()

    this.axeTool = this.makeAxe()
    this.leftGripAnchor = new THREE.Object3D()
    this.leftGripAnchor.position.set(0.04, -0.32, 0)
    this.axeTool.add(this.leftGripAnchor)
    this.pickTool = this.makePickaxe()
    this.shovelTool = this.makeShovel()
    this.torchTool = this.makeTorch()
    this.rightArm.add(this.axeTool, this.pickTool, this.shovelTool, this.torchTool)
    this.torchLight = new THREE.PointLight(0xffb45c, 0, 9, 1.6)
    this.torchLight.position.set(0.5, 1.5, 0)
    this.group.add(this.torchLight)
    this.updateEquipment()
  }

  private makeLeg(side: number): THREE.Group {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.18, 0.78, 0)
    pivot.add(mesh(GEO.legLimb, MAT.dark, 0, -0.3, 0))
    pivot.add(mesh(GEO.boot, MAT.boot, 0, -0.6, -0.06))
    return pivot
  }

  private makeArm(side: number): THREE.Group {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.43, 1.42, 0)
    const sleeve = mesh(GEO.armLimb, MAT.coat, 0, -0.3, 0)
    sleeve.rotation.z = side * 0.1
    pivot.add(sleeve)
    pivot.add(mesh(GEO.hand, MAT.skin, 0, -0.62, 0))
    return pivot
  }

  private buildHead(): void {
    const skin = mesh(GEO.sphere, MAT.skin, 0, 0.3, 0)
    skin.scale.set(0.74, 0.78, 0.74)
    this.head.add(skin)
    const hair = mesh(GEO.hairCap, MAT.hair, 0, 0.48, 0.02)
    hair.scale.set(1, 0.5, 1)
    this.head.add(hair)
    for (const side of [-1, 1]) {
      this.head.add(mesh(GEO.faceEye, MAT.eyeDark, side * 0.13, 0.34, -0.31))
    }
    const nose = mesh(GEO.nose, MAT.skin, 0, 0.26, -0.35)
    nose.rotation.x = -Math.PI / 2
    this.head.add(nose)
    this.head.add(mesh(GEO.mouthBox, MAT.mouth, 0, 0.14, -0.32))
    this.head.add(mesh(GEO.hatBrim, MAT.hatBrim, 0, 0.52, 0))
    const crown = mesh(GEO.hatCrown, MAT.hatCrown, 0, 0.68, 0)
    crown.rotation.z = -0.07
    this.head.add(crown)
    this.head.add(mesh(GEO.hatBand, MAT.scarf, 0, 0.59, 0))
  }

  private makeAxe(): THREE.Group {
    const tool = new THREE.Group()
    tool.position.set(0, -0.62, 0)
    tool.scale.setScalar(0.8)
    tool.rotation.z = -0.06
    tool.add(mesh(GEO.toolHandle, MAT.wood, 0, -0.4, 0))
    const head = mesh(GEO.axeHead, MAT.metal, 0, -0.82, -0.06)
    head.rotation.z = -0.08
    tool.add(head)
    tool.visible = false
    return tool
  }

  private makePickaxe(): THREE.Group {
    const tool = new THREE.Group()
    tool.position.set(0, -0.62, 0)
    tool.scale.setScalar(0.8)
    tool.rotation.z = -0.18
    tool.add(mesh(GEO.toolHandle, MAT.wood, 0, -0.28, 0))
    const head = mesh(GEO.pickHead, MAT.metal, 0, 0.09, 0)
    head.rotation.z = 0.12
    tool.add(head)
    tool.visible = false
    return tool
  }

  private makeShovel(): THREE.Group {
    const tool = new THREE.Group()
    tool.position.set(0, -0.62, 0)
    tool.scale.setScalar(0.8)
    tool.rotation.z = -0.14
    tool.add(mesh(GEO.toolHandle, MAT.wood, 0, -0.28, 0))
    tool.add(mesh(GEO.shovelBlade, MAT.metal, 0, 0.16, -0.02))
    tool.visible = false
    return tool
  }

  private makeTorch(): THREE.Group {
    const tool = new THREE.Group()
    tool.position.set(0, -0.62, 0)
    tool.scale.setScalar(0.8)
    tool.rotation.z = -0.12
    tool.add(mesh(GEO.toolHandle, MAT.wood, 0, -0.28, 0))
    tool.add(mesh(GEO.torchTip, MAT.flame, 0, 0.22, 0))
    tool.visible = false
    return tool
  }

  private updateEquipment(): void {
    const held = this.heldTool
    this.axeTool.visible = held === 'axe'
    this.pickTool.visible = held === 'pickaxe'
    this.shovelTool.visible = held === 'shovel'
    const torchVisible = held === 'torch'
    this.torchTool.visible = torchVisible
    this.torchLight.intensity = torchVisible ? 1.6 : 0
  }

  get selectedItem(): ItemId | null {
    return this.inventory[this.selected]?.item ?? null
  }

  get equippedTool(): 'axe' | 'pickaxe' | 'shovel' | null {
    const item = this.selectedItem
    return item ? ITEMS[item].tool ?? null : null
  }

  get heldTool(): 'axe' | 'pickaxe' | 'shovel' | 'torch' {
    const tool = this.equippedTool
    if (tool) return tool
    if (this.selectedItem === 'torch' || this.torchEquipped) return 'torch'
    return 'axe'
  }

  hasTorch(): boolean {
    return this.countItem('torch') > 0 && (this.torchEquipped || this.selectedItem === 'torch')
  }

  equipTorch(): void {
    this.torchEquipped = true
  }

  countItem(item: ItemId): number {
    return this.inventory.reduce((sum, slot) => sum + (slot.item === item ? slot.count : 0), 0)
  }

  hasItems(ingredients: Partial<Record<ItemId, number>>): boolean {
    return Object.entries(ingredients).every(([id, count]) => this.countItem(id as ItemId) >= (count ?? 0))
  }

  consume(ingredients: Partial<Record<ItemId, number>>): void {
    for (const [id, need] of Object.entries(ingredients)) {
      let left = need ?? 0
      for (const slot of this.inventory) {
        if (slot.item !== id || left <= 0) continue
        const take = Math.min(slot.count, left)
        slot.count -= take
        left -= take
        if (slot.count <= 0) {
          slot.item = null
          slot.count = 0
        }
      }
    }
    this.normalizeInventory()
  }

  addItem(item: ItemId, count: number): number {
    const def = ITEMS[item]
    let left = count
    if (def.stackable) {
      for (const slot of this.inventory) {
        if (slot.item !== item) continue
        const add = Math.min(20 - slot.count, left)
        slot.count += add
        left -= add
        if (left <= 0) {
          this.normalizeInventory()
          return 0
        }
      }
    }
    for (const slot of this.inventory) {
      if (slot.item !== null) continue
      if (!def.stackable) {
        slot.item = item
        slot.count = 1
        left -= 1
      } else {
        const add = Math.min(20, left)
        slot.item = item
        slot.count = add
        left -= add
      }
      if (left <= 0) {
        this.normalizeInventory()
        return 0
      }
    }
    this.normalizeInventory()
    return left
  }

  normalizeInventory(): void {
    const selectedItem = this.inventory[this.selected]?.item
    const merged: Slot[] = []
    for (const slot of this.inventory) {
      if (!slot.item) continue
      if (ITEMS[slot.item].stackable) {
        const existing = merged.find((s) => s.item === slot.item)
        if (existing) {
          const room = 20 - existing.count
          const take = Math.min(room, slot.count)
          existing.count += take
          slot.count -= take
          if (slot.count > 0) merged.push({ ...slot })
          continue
        }
      }
      merged.push({ ...slot })
    }
    while (merged.length < this.inventory.length) merged.push({ item: null, count: 0 })
    this.inventory.splice(0, this.inventory.length, ...merged.slice(0, this.inventory.length))
    const index = selectedItem ? this.inventory.findIndex((s) => s.item === selectedItem) : -1
    this.selected = index >= 0 ? index : clamp(this.selected, 0, this.inventory.length - 1)
  }

  selectSlot(index: number): void {
    if (index >= 0 && index < this.inventory.length) this.selected = index
  }

  ageFood(protectedFood: boolean): void {
    if (protectedFood) return
    for (const slot of this.inventory) {
      if (!slot.item) continue
      const life = ITEMS[slot.item].shelfLife
      if (!life) continue
      slot.age = (slot.age ?? 0) + 1
      if (slot.age >= life) {
        slot.item = 'rot'
        slot.count = Math.max(1, Math.floor(slot.count / 2))
        slot.age = 0
      }
    }
  }

  playAction(action: PlayerAction, duration?: number): void {
    if (action === 'none') {
      this.action = 'none'
      this.actionTimer = 0
      this.actionDuration = 0
      return
    }
    const clip = getClip(action)
    this.action = action
    this.actionDuration = duration ?? clip.duration
    this.actionTimer = this.actionDuration
  }

  faceTarget(x: number, z: number, dt: number, immediate = false): void {
    const dx = x - this.group.position.x
    const dz = z - this.group.position.z
    if (Math.hypot(dx, dz) < 0.001) return
    this.faceDirection(dx, dz, dt, immediate)
  }

  faceDirection(dx: number, dz: number, dt: number, immediate = false): void {
    const targetYaw = Math.atan2(-dx, -dz)
    this.group.rotation.y = immediate ? targetYaw : turnTowards(this.group.rotation.y, targetYaw, 14, dt)
  }

  private updateLeftGrip(dt: number): void {
    const wantsGrip = (this.action === 'chop' || this.action === 'attack') && this.heldTool === 'axe'
    this.gripBlend = damp(this.gripBlend, wantsGrip ? 1 : 0, 20, dt)
    if (this.gripBlend <= 0.001) {
      this.leftSleeve.position.copy(this.leftSleeveRest.position)
      this.leftSleeve.quaternion.copy(this.leftSleeveRest.quaternion)
      this.leftSleeve.scale.copy(this.leftSleeveRest.scale)
      this.leftHand.position.copy(this.leftHandRest)
      return
    }
    this.leftGripAnchor.getWorldPosition(this.tmpWorld)
    this.tmpLocal.copy(this.tmpWorld)
    this.leftArm.worldToLocal(this.tmpLocal)
    const length = this.tmpLocal.length()
    this.tmpMid.copy(this.tmpLocal).multiplyScalar(0.5)
    this.tmpDir.copy(this.tmpLocal).normalize()
    this.tmpScale.set(1, length / 0.6, 1)
    this.tmpQuat.setFromUnitVectors(ARM_DOWN, this.tmpDir)
    this.leftSleeve.position.lerpVectors(this.leftSleeveRest.position, this.tmpMid, this.gripBlend)
    this.leftSleeve.scale.lerpVectors(this.leftSleeveRest.scale, this.tmpScale, this.gripBlend)
    this.leftSleeve.quaternion.slerpQuaternions(this.leftSleeveRest.quaternion, this.tmpQuat, this.gripBlend)
    this.leftHand.position.lerpVectors(this.leftHandRest, this.tmpLocal, this.gripBlend)
  }

  update(dt: number, moving: boolean): void {
    this.actionTimer = Math.max(0, this.actionTimer - dt)
    if (this.actionTimer === 0) this.action = 'none'
    this.hurtFlash = Math.max(0, this.hurtFlash - dt)
    this.idlePhase += dt

    if (moving) this.walkPhase += dt * 10
    else this.walkPhase *= Math.exp(-dt * 7)

    const progress =
      this.action === 'none' || this.actionDuration <= 0 ? 0 : clamp(1 - this.actionTimer / this.actionDuration, 0, 1)
    const weight = this.action === 'none' ? 0 : actionWeight(progress)
    const gait = Math.sin(this.walkPhase)
    const stride = (moving ? gait * 0.55 : 0) * (1 - weight)
    const idleSway = Math.sin(this.idlePhase * 1.6)

    const locomotion: Pose = {
      rightArmX: (moving ? gait * 0.34 : 0) + idleSway * 0.035,
      rightArmZ: -0.08,
      leftArmX: (moving ? -gait * 0.34 : 0) + idleSway * 0.035,
      leftArmZ: 0.08,
      torsoX: moving ? 0.04 : Math.sin(this.idlePhase * 0.9) * 0.012,
      torsoY: moving ? -gait * 0.09 : idleSway * 0.018,
      headX: moving ? -0.05 : Math.sin(this.idlePhase * 1.1) * 0.025,
      headY: idleSway * 0.03,
      rootY: moving ? Math.abs(gait) * 0.038 : Math.sin(this.idlePhase * 1.8) * 0.006,
    }
    const actionPose = this.action === 'none' ? NEUTRAL_POSE : sampleClip(this.action, progress)
    const target = blendPose(locomotion, actionPose, weight)
    for (const key of POSE_KEYS) {
      if (key !== 'rightArmX' && key !== 'rightArmZ') target[key] = locomotion[key]
      this.pose[key] = damp(this.pose[key], target[key], POSE_RATES[key], dt)
    }

    this.legSwing = damp(this.legSwing, stride, 18, dt)
    this.leftLeg.rotation.x = this.legSwing
    this.rightLeg.rotation.x = -this.legSwing
    this.rightArm.rotation.x = this.pose.rightArmX
    this.rightArm.rotation.z = this.pose.rightArmZ
    this.leftArm.rotation.x = this.pose.leftArmX
    this.leftArm.rotation.z = this.pose.leftArmZ
    this.body.rotation.x = this.pose.torsoX
    this.body.rotation.y = this.pose.torsoY
    this.head.rotation.x = this.pose.headX
    this.head.rotation.y = this.pose.headY
    this.body.position.y = this.pose.rootY
    this.group.updateMatrixWorld(true)
    this.updateLeftGrip(dt)
    this.updateEquipment()

    const glow = clamp(this.hurtFlash / 0.35, 0, 1)
    for (const m of [MAT.coat, MAT.skin]) m.emissive.setRGB(0.54 * glow, 0.08 * glow, 0.08 * glow)
  }
}

export function randomDrop(rng: () => number, item: ItemId, count: number, x: number, z: number): Drop {
  if (count <= 0) return new Drop(item, 1, x, z)
  return new Drop(item, count, x + (rng() - 0.5) * 1.1, z + (rng() - 0.5) * 1.1)
}

export function pickExtra(rng: () => number): ItemId {
  return pick(rng, ['twig', 'grass', 'flint'] as const)
}
