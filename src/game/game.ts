import * as THREE from 'three'
import { getClip, type PlayerAction } from './animation'
import { AudioManager } from './audio'
import { DAYS_PER_SEASON, DAY_LENGTH, HOTBAR_SIZE, ITEMS, LIGHT_KEYFRAMES, PHASES, RECIPES, SAVE_KEY, SEASONS, WEATHERS, WORLD_SIZE } from './data'
import { Enemy, Player, Resource, Structure, type StructureType } from './entities'
import { Input, type PointerSample } from './input'
import type { GameBridge, HudSnapshot, ItemId, SaveData, ToastMsg, WeatherType } from './types'
import { World } from './world'
import { WeatherFX } from './weather'
import { clamp, distance2D, lerp, lerpColor } from './utils'

type PendingAction =
  | { kind: 'gather'; target: Resource }
  | { kind: 'attack'; target: Enemy }
  | { kind: 'dig'; target: Resource }

type LightFrame = { readonly t: number; readonly sun: number; readonly ambient: number; readonly sky: number }

interface Particle {
  mesh: THREE.Mesh
  life: number
  maxLife: number
  velocity: THREE.Vector3
}

export class Game {
  private container: HTMLElement
  private bridge: GameBridge
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.OrthographicCamera
  private input: Input
  private audio = new AudioManager()
  private world: World
  private player: Player

  private sun!: THREE.DirectionalLight
  private hemi!: THREE.HemisphereLight
  private ghost: THREE.Mesh
  private raycaster = new THREE.Raycaster()
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private particleGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13)
  private particleMats = new Map<number, THREE.MeshBasicMaterial>()
  private particles: Particle[] = []
  private particlePool: Particle[] = []

  private clock = 0.25
  private day = 1
  private elapsed = 0
  private uiTimer = 0
  private saveTimer = 0
  private actionCd = 0
  private pendingImpact: { left: number; run: () => void } | null = null
  private moveTarget: THREE.Vector3 | null = null
  private pending: PendingAction | null = null
  private placement: ItemId | null = null
  private sprinting = false
  private virtualMove = new THREE.Vector2()
  private alive = true
  private techTier = 0
  private dark = false
  private nearbyFire = false
  private warmth = 100
  private weather: WeatherType = 'clear'
  private weatherNext: WeatherType = 'clear'
  private weatherBlend = 1
  private weatherTimer = 55
  private weatherFlash = 0
  private thunderCooldown = 0
  private hailSoundTimer = 0
  private weatherFX!: WeatherFX
  private weatherWeightsCache: Record<WeatherType, number> = {} as Record<WeatherType, number>
  private toasts: ToastMsg[] = []
  private toastSeq = 0
  private viewSize = 27
  private raf = 0
  private lastTime = 0
  private disposed = false

  constructor(container: HTMLElement, bridge: GameBridge) {
    this.container = container
    this.bridge = bridge

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    container.appendChild(this.renderer.domElement)

    this.world = new World(Math.floor(Math.random() * 1e9))
    this.scene = this.world.threeScene
    this.player = new Player(0, 0)
    this.scene.add(this.player.group)

    this.camera = new THREE.OrthographicCamera(-20, 20, 12, -12, 0.1, 300)
    this.camera.position.set(0, 30, 30)
    this.camera.lookAt(0, 0, 0)

    this.setupLights()
    this.weatherFX = new WeatherFX(
      this.scene,
      this.world.groundMaterial,
      this.world.patchMaterials,
      this.world.baseColors,
    )
    this.updateLighting()
    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.08, 1.6),
      new THREE.MeshBasicMaterial({ color: 0x86d98a, transparent: true, opacity: 0.55, depthWrite: false }),
    )
    this.ghost.visible = false
    this.scene.add(this.ghost)

    this.input = new Input(this.renderer.domElement)
    this.world.onEnemyAttack = (enemy: Enemy) =>
      this.damagePlayer(enemy.kind === 'hound' ? 12 : enemy.kind === 'pig' ? 10 : 9, enemy.group.position, enemy.kind)

    this.resize()
    window.addEventListener('resize', this.resize)
    this.weatherNext = this.pickWeather()
    this.weatherTimer = 45 + Math.random() * 40
    this.pushSnapshot()
    this.toast('欢迎来到荒野。先采集树枝、燧石和木头，活过第一夜。', 'info')
  }

  private setupLights(): void {
    this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4c5032, 0.85)
    this.scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight(0xffe6bd, 1)
    this.sun.position.set(22, 34, 16)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    const cam = this.sun.shadow.camera
    cam.left = -48
    cam.right = 48
    cam.top = 48
    cam.bottom = -48
    cam.near = 1
    cam.far = 110
    this.sun.shadow.bias = -0.0004
    this.scene.add(this.sun)
    this.scene.add(this.sun.target)
    this.scene.fog = new THREE.Fog(0x9fc4d8, 36, 82)
    this.scene.background = new THREE.Color(0x9fc4d8)
  }

  start(): void {
    if (this.raf) return
    this.lastTime = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  private scheduleImpact(action: Exclude<PlayerAction, 'none'>, run: () => void): void {
    const clip = getClip(action)
    this.pendingImpact = { left: clip.duration * clip.impactAt, run }
  }

  private updateImpact(dt: number): void {
    if (!this.pendingImpact) return
    this.pendingImpact.left -= dt
    if (this.pendingImpact.left > 0) return
    const run = this.pendingImpact.run
    this.pendingImpact = null
    run()
  }

  private loop = (now: number): void => {
    if (this.disposed) return
    const dt = Math.min((now - this.lastTime) / 1000, 0.05)
    this.lastTime = now
    this.audio.setMuted(this.bridge.muted)
    this.handleGlobalKeys()
    if (!this.bridge.pauseOpen && this.alive) this.update(dt)
    this.render(dt)
    this.raf = requestAnimationFrame(this.loop)
  }

  private handleGlobalKeys(): void {
    const input = this.input
    const wheel = input.takeWheel()
    if (wheel !== 0) {
      this.viewSize = clamp(this.viewSize + wheel * 2, 16, 40)
      this.resize()
    }
    if (input.consumePress('Escape')) {
      if (this.placement) this.cancelPlacement()
      else {
        this.bridge.pauseOpen = !this.bridge.pauseOpen
        this.bridge.craftOpen = false
        this.bridge.inventoryOpen = false
      }
    }
    if (input.consumePress('KeyC')) {
      this.bridge.craftOpen = !this.bridge.craftOpen
      this.bridge.inventoryOpen = false
    }
    if (input.consumePress('Tab')) {
      this.bridge.inventoryOpen = !this.bridge.inventoryOpen
      this.bridge.craftOpen = false
    }
    if (input.consumePress('KeyM')) {
      this.bridge.muted = !this.bridge.muted
      this.audio.setMuted(this.bridge.muted)
      this.toast(this.bridge.muted ? '音效已关闭' : '音效已开启')
    }
  }

  private update(dt: number): void {
    this.elapsed += dt
    this.updateImpact(dt)
    this.actionCd = Math.max(0, this.actionCd - dt)
    this.clock += dt / DAY_LENGTH
    while (this.clock >= 1) {
      this.clock -= 1
      const previousSeason = this.getSeasonIndex()
      this.day += 1
      const p = this.player.group.position
      const icebox = this.world.findNearestStructureOfType(p.x, p.z, 5, 'icebox')
      this.player.ageFood(!!icebox)
      if (!icebox && this.player.inventory.some((s) => s.item === 'rot')) {
        this.toast('有些食物腐坏了。', 'bad')
      }
      this.audio.play('day')
      this.toast(`第 ${this.day} 天开始了。`, 'good')
      if (this.getSeasonIndex() !== previousSeason) {
        this.toast(`季节更替：${this.getSeason().name}季来临。`, 'info')
      }
    }
    const season = this.getSeason()
    this.world.setWinter(season.name === '冬')
    this.weatherFX.setBaseColors(this.world.baseColors)
    this.updateWeather(dt)
    this.weatherWeightsCache = this.weatherWeights()
    this.updateLighting()
    const flash = this.weatherFX.update(dt, this.player.group.position, this.weatherWeightsCache)
    if (flash > 0) {
      this.hemi.intensity += flash * 2
      const background = this.scene.background as THREE.Color
      background.lerp(new THREE.Color(0xffffff), flash * 0.55)
      if (this.scene.fog) this.scene.fog.color.lerp(new THREE.Color(0xffffff), flash * 0.55)
    }
    this.thunderCooldown = Math.max(0, this.thunderCooldown - dt)
    if (flash > 0.95 && this.thunderCooldown <= 0) {
      this.audio.play('thunder')
      this.thunderCooldown = 2.5
    }
    const audioLevels: Record<WeatherType, number> = {
      clear: 0,
      rain_light: 0.12,
      rain_heavy: 0.28,
      thunderstorm: 0.34,
      hail: 0.18,
      snow_light: 0.025,
      snow_heavy: 0.05,
      fireflies: 0,
    }
    let weatherLevel = 0
    for (const type of Object.keys(audioLevels) as WeatherType[]) {
      weatherLevel += audioLevels[type] * (this.weatherWeightsCache[type] ?? 0)
    }
    this.audio.setWeather(weatherLevel)
    this.hailSoundTimer -= dt
    if ((this.weatherWeightsCache.hail ?? 0) > 0.2 && this.hailSoundTimer <= 0) {
      this.audio.play('hailtick')
      this.hailSoundTimer = 0.7 + Math.random() * 0.8
    }
    this.handleHotkeys()
    this.updatePlacement()
    this.updateMovement(dt)
    this.handleClick()
    this.handlePendingAction(dt)
    const wc = this.weatherWeightsCache
    const rainNow =
      WEATHERS.rain_light.intensity * wc.rain_light +
      WEATHERS.rain_heavy.intensity * wc.rain_heavy +
      WEATHERS.thunderstorm.intensity * wc.thunderstorm
    if (rainNow > 0) {
      for (const structure of this.world.structures) {
        if (structure.maxFuel > 0 && structure.fuel > 0) {
          structure.fuel = Math.max(0, structure.fuel - dt * rainNow * 0.28)
        }
      }
    }
    this.world.update(dt, this.player.group.position, this.getPhase().name === '夜晚')
    this.collectDrops()
    this.updateSurvival(dt)
    this.updateParticles(dt)

    this.saveTimer += dt
    if (this.saveTimer > 30 && this.alive) {
      this.saveTimer = 0
      this.save(true)
    }
    this.uiTimer += dt
    if (this.uiTimer > 0.12) {
      this.uiTimer = 0
      this.pushSnapshot()
    }
  }

  private handleHotkeys(): void {
    const input = this.input
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      if (input.consumePress(`Digit${i + 1}`)) this.player.selectSlot(i)
    }
    if (input.consumePress('KeyE')) this.useSelected()
    if (input.consumePress('KeyR')) this.addFuelToFire()
    if (input.consumePress('KeyF')) this.cookNearFire()
    if (input.consumePress('Space')) this.attackNearest()
  }

  attackNearest(): void {
    if (!this.alive) return
    const pos = this.player.group.position
    const enemy = this.world.findNearestEnemy(pos.x, pos.z, 2.8)
    const resource = enemy
      ? null
      : this.world.findNearestResource(pos.x, pos.z, 2.6)
    if (enemy) {
      this.player.faceTarget(enemy.group.position.x, enemy.group.position.z, 0, true)
      this.pending = { kind: 'attack', target: enemy }
      this.attack(enemy)
    } else if (resource) {
      this.player.faceTarget(resource.group.position.x, resource.group.position.z, 0, true)
      const digging = this.player.equippedTool === 'shovel' && (resource.type === 'berry' || resource.type === 'grass')
      this.pending = digging ? { kind: 'dig', target: resource } : { kind: 'gather', target: resource }
      if (digging) this.dig(resource)
      else this.gather(resource)
    } else {
      this.toast('附近没有可交互的目标。')
    }
  }

  setVirtualMove(x: number, z: number): void {
    this.virtualMove.set(x, z)
  }


  private updateMovement(dt: number): void {
    const input = this.input
    let dx = 0
    let dz = 0
    if (input.key('KeyW') || input.key('ArrowUp')) dz -= 1
    if (input.key('KeyS') || input.key('ArrowDown')) dz += 1
    if (input.key('KeyA') || input.key('ArrowLeft')) dx -= 1
    if (input.key('KeyD') || input.key('ArrowRight')) dx += 1
    if (Math.abs(this.virtualMove.x) > 0.12 || Math.abs(this.virtualMove.y) > 0.12) {
      dx = this.virtualMove.x
      dz = this.virtualMove.y
    }

    if (dx !== 0 || dz !== 0) {
      this.moveTarget = null
      this.pending = null
    } else if (this.moveTarget) {
      const tx = this.moveTarget.x - this.player.group.position.x
      const tz = this.moveTarget.z - this.player.group.position.z
      const len = Math.hypot(tx, tz)
      if (len < 0.4) this.moveTarget = null
      else {
        dx = tx / len
        dz = tz / len
      }
    }

    const len = Math.hypot(dx, dz)
    let moved = false
    if (len > 0 && this.player.action === 'none') {
      this.sprinting = input.key('ShiftLeft') || input.key('ShiftRight')
      const speed = this.player.speed * (this.sprinting ? 1.45 : 1)
      const pos = this.player.group.position
      pos.x = clamp(pos.x + (dx / len) * speed * dt, -WORLD_SIZE * 0.47, WORLD_SIZE * 0.47)
      pos.z = clamp(pos.z + (dz / len) * speed * dt, -WORLD_SIZE * 0.47, WORLD_SIZE * 0.47)
      this.player.faceDirection(dx, dz, dt)
      moved = true
    } else {
      this.sprinting = false
    }
    this.player.update(dt, moved)
  }

  private pointerToGround(sample: PointerSample): THREE.Vector3 | null {
    this.raycaster.setFromCamera(new THREE.Vector2(sample.x, sample.y), this.camera)
    const point = new THREE.Vector3()
    return this.raycaster.ray.intersectPlane(this.groundPlane, point)
  }

  private handleClick(): void {
    const input = this.input
    if (input.takeRightClick()) {
      if (this.placement) this.cancelPlacement()
      else {
        this.moveTarget = null
        this.pending = null
      }
    }
    const click = input.takeClick()
    if (!click) return

    if (this.placement) {
      const point = this.pointerToGround(click)
      if (point) this.placeStructure(point.x, point.z)
      return
    }

    this.raycaster.setFromCamera(new THREE.Vector2(click.x, click.y), this.camera)
    const targets: THREE.Object3D[] = []
    for (const r of this.world.resources) if (r.alive) targets.push(r.group)
    for (const e of this.world.enemies) if (e.alive) targets.push(e.group)
    for (const s of this.world.structures) targets.push(s.group)
    for (const d of this.world.drops) targets.push(d.group)
    const hits = this.raycaster.intersectObjects(targets, true)

    if (hits.length > 0) {
      const entity = this.findEntity(hits[0]!.object)
      if (entity instanceof Resource) {
        const digging = this.player.equippedTool === 'shovel' && (entity.type === 'berry' || entity.type === 'grass')
        this.pending = digging ? { kind: 'dig', target: entity } : { kind: 'gather', target: entity }
        this.setMoveNear(entity.group.position, 1.7)
        return
      }
      if (entity instanceof Enemy) {
        if (entity.kind === 'pig' && this.player.selectedItem === 'berry') {
          entity.feed()
          this.consumeSelected()
          this.audio.play('eat')
          this.toast('猪人吃饱了，会暂时跟着你。', 'good')
          return
        }
        this.pending = { kind: 'attack', target: entity }
        this.setMoveNear(entity.group.position, 1.5)
        return
      }
      if (entity instanceof Structure) {
        if (entity.maxFuel > 0 && this.player.selectedItem === 'log') {
          entity.addFuel(ITEMS.log.fuel ?? 45)
          this.consumeSelected()
          this.audio.play('place')
          this.toast('添加了燃料。', 'good')
        } else {
          const hints: Partial<Record<typeof entity.type, string>> = {
            science_machine: '科学机器嗡嗡作响，一级科技已解锁。',
            alchemy_engine: '炼金引擎运转中，二级科技已解锁。',
            crockpot: '靠近烹饪锅按 F 可以炖肉。',
            icebox: '靠近冰箱时食物不会腐坏。',
          }
          this.toast(hints[entity.type] ?? '靠近营火可取暖、烹饪。')
        }
        return
      }
    }

    const point = this.pointerToGround(click)
    if (point) {
      this.moveTarget = point.clone()
      this.pending = null
    }
  }

  private findEntity(object: THREE.Object3D | null): unknown {
    let current: THREE.Object3D | null = object
    while (current) {
      if (current.userData.entity) return current.userData.entity
      current = current.parent
    }
    return null
  }

  private setMoveNear(target: THREE.Vector3, distance: number): void {
    const pos = this.player.group.position
    const dx = pos.x - target.x
    const dz = pos.z - target.z
    const len = Math.hypot(dx, dz) || 1
    this.moveTarget = new THREE.Vector3(target.x + (dx / len) * distance, 0, target.z + (dz / len) * distance)
  }

  private handlePendingAction(dt: number): void {
    if (!this.pending || this.actionCd > 0 || this.moveTarget) return
    const pos = this.player.group.position
    if (this.pending.kind === 'gather' || this.pending.kind === 'dig') {
      const r = this.pending.target
      if (!r.alive || !this.world.resources.includes(r)) {
        this.pending = null
        return
      }
      const d = distance2D(pos.x, pos.z, r.group.position.x, r.group.position.z)
      if (d > 2.5) {
        if (d > 6) this.pending = null
        return
      }
      this.player.faceTarget(r.group.position.x, r.group.position.z, dt)
      if (this.pending.kind === 'dig') this.dig(r)
      else this.gather(r)
    } else {
      const e = this.pending.target
      if (!e.alive || !this.world.enemies.includes(e)) {
        this.pending = null
        return
      }
      const d = distance2D(pos.x, pos.z, e.group.position.x, e.group.position.z)
      if (d > 2.7) {
        if (d > 7) this.pending = null
        return
      }
      this.player.faceTarget(e.group.position.x, e.group.position.z, dt)
      this.attack(e)
    }
  }

  private gather(resource: Resource): void {
    if (this.actionCd > 0) return
    const tool = this.player.equippedTool
    const damage =
      resource.type === 'tree' ? (tool === 'axe' ? 2 : 1) : resource.type === 'rock' ? (tool === 'pickaxe' ? 3 : 1) : 1
    const action: Exclude<PlayerAction, 'none'> =
      resource.type === 'rock' ? 'mine' : resource.type === 'tree' ? 'chop' : 'pluck'
    this.player.playAction(action)
    this.actionCd = getClip(action).duration + 0.04
    this.scheduleImpact(action, () => {
      if (!resource.alive || !this.world.resources.includes(resource)) return
      this.audio.play(action === 'pluck' ? 'pickup' : action)
      const color = resource.type === 'rock' ? 0x9a9690 : resource.type === 'berry' ? 0x9b4f7d : 0x6c9c4a
      this.spawnBurst(resource.group.position, color, action === 'pluck' ? 4 : 6)
      const depleted = resource.hit(damage)
      if (!depleted) return
      for (const drop of resource.rollDrops(Math.random)) {
        this.world.spawnDrop(drop.item, drop.count, resource.group.position.x, resource.group.position.z)
      }
      this.world.removeResource(resource)
      if (this.pending?.kind === 'gather' && this.pending.target === resource) this.pending = null
    })
  }

  private dig(resource: Resource): void {
    if (this.actionCd > 0) return
    const item = resource.type === 'berry' ? 'sapling' : 'grass_tuft'
    const action: Exclude<PlayerAction, 'none'> = 'dig'
    this.player.playAction(action)
    this.actionCd = getClip(action).duration + 0.04
    this.pending = null
    this.scheduleImpact(action, () => {
      if (!resource.alive || !this.world.resources.includes(resource)) return
      this.audio.play('mine')
      this.spawnBurst(resource.group.position, 0x7a5230, 5)
      this.world.spawnDrop(item, 1, resource.group.position.x, resource.group.position.z)
      this.world.removeResource(resource)
      this.toast(`挖到了${ITEMS[item].name}，可在制作栏种植。`, 'good')
    })
  }

  private attack(enemy: Enemy): void {
    if (this.actionCd > 0) return
    const damage = this.player.equippedTool === 'axe' ? 24 : 18
    const action: Exclude<PlayerAction, 'none'> = 'attack'
    this.player.playAction(action)
    this.actionCd = getClip(action).duration + 0.14
    this.scheduleImpact(action, () => {
      if (!enemy.alive || !this.world.enemies.includes(enemy)) return
      this.audio.play('hit')
      this.spawnBurst(enemy.group.position, 0xa8473f, 5)
      const dead = enemy.hit(damage)
      if (!dead) return
      for (const drop of enemy.rollDrops(Math.random)) {
        this.world.spawnDrop(drop.item, drop.count, enemy.group.position.x, enemy.group.position.z)
      }
      const defeated = enemy.kind === 'hound' ? '猎犬' : enemy.kind === 'pig' ? '猪人' : '蜘蛛'
      this.toast(`击败了${defeated}。`, 'good')
      this.world.removeEnemy(enemy)
      if (this.pending?.kind === 'attack' && this.pending.target === enemy) this.pending = null
    })
  }

  private damagePlayer(amount: number, source: THREE.Vector3, kind: Enemy['kind'] = 'spider'): void {
    if (!this.alive) return
    this.player.stats.health -= amount
    this.player.hurtFlash = 0.35
    this.audio.play('hurt')
    const pos = this.player.group.position
    const dx = pos.x - source.x
    const dz = pos.z - source.z
    const len = Math.hypot(dx, dz) || 1
    pos.x = clamp(pos.x + (dx / len) * 0.55, -WORLD_SIZE * 0.47, WORLD_SIZE * 0.47)
    pos.z = clamp(pos.z + (dz / len) * 0.55, -WORLD_SIZE * 0.47, WORLD_SIZE * 0.47)
    const names = { spider: '蜘蛛', hound: '猎犬', pig: '猪人' }
    this.toast(`你受到了${names[kind]}的伤害！`, 'bad')
    if (this.player.stats.health <= 0) this.die()
  }

  private collectDrops(): void {
    const pos = this.player.group.position
    for (const drop of [...this.world.drops]) {
      if (distance2D(pos.x, pos.z, drop.group.position.x, drop.group.position.z) > 1.4) continue
      const left = this.player.addItem(drop.item, drop.count)
      if (left === 0) {
        this.world.removeDrop(drop)
        this.audio.play('pickup')
      } else {
        drop.count = left
      }
    }
  }

  private consumeSelected(): void {
    const slot = this.player.inventory[this.player.selected]
    if (!slot || !slot.item) return
    slot.count -= 1
    if (slot.count <= 0) {
      slot.item = null
      slot.count = 0
    }
  }

  private useSelected(): void {
    const item = this.player.selectedItem
    if (!item) {
      this.toast('当前快捷栏是空的。')
      return
    }
    const def = ITEMS[item]
    if (def.food) {
      const slot = this.player.inventory[this.player.selected]!
      slot.count -= 1
      if (slot.count <= 0) {
        slot.item = null
        slot.count = 0
      }
      this.player.stats.health = clamp(this.player.stats.health + (def.food.health ?? 0), 0, 100)
      this.player.stats.hunger = clamp(this.player.stats.hunger + def.food.hunger, 0, 100)
      this.player.stats.sanity = clamp(this.player.stats.sanity + (def.food.sanity ?? 0), 0, 100)
      this.audio.play('eat')
      this.toast(`吃下了${def.name}。`, 'good')
      return
    }
    if (item === 'log') {
      this.toast('木头用来添柴，按 R 给附近营火添加燃料。')
      return
    }
    if (item === 'torch') {
      this.player.equipTorch()
      this.toast('火把已点燃，夜晚会自动照明。', 'good')
      return
    }
    if (item === 'winter_coat') {
      this.toast('毛皮衣已装备，冬季会减缓保暖流失。', 'good')
      return
    }
    this.toast(`${def.name}不能直接食用。用 C 打开制作栏。`)
  }

  private addFuelToFire(): void {
    const item = this.player.selectedItem
    if (!item || !ITEMS[item].fuel) {
      this.toast('请先选中木头等燃料。')
      return
    }
    const pos = this.player.group.position
    const fire = this.world.findNearestFire(pos.x, pos.z, 2.8)
    if (!fire) {
      this.toast('需要站在营火旁才能添柴。')
      return
    }
    fire.addFuel(ITEMS[item].fuel ?? 45)
    this.consumeSelected()
    this.audio.play('place')
    this.toast(`给火堆添加了${ITEMS[item].name}。`, 'good')
    this.spawnBurst(fire.group.position, 0xffb14a, 4)
  }

  private cookNearFire(): void {
    const pos = this.player.group.position
    const pot = this.world.findNearestStructureOfType(pos.x, pos.z, 3.0, 'crockpot')
    if (pot) {
      if (this.player.countItem('berry') > 0 && this.player.countItem('monster_meat') > 0) {
        this.player.consume({ berry: 1, monster_meat: 1 })
        this.player.addItem('stew', 1)
        this.toast('炖好了一锅炖肉。', 'good')
      } else if (this.player.countItem('berry') > 0) {
        this.player.consume({ berry: 1 })
        this.player.addItem('berry_cooked', 1)
        this.toast('烤好了一颗浆果。', 'good')
      } else {
        this.toast('烹饪锅需要浆果，或浆果加怪物肉。')
        return
      }
      this.audio.play('craft')
      this.spawnBurst(pot.group.position, 0xffb14a, 6)
      return
    }

    const fire = this.world.findNearestFire(pos.x, pos.z, 3.0)
    if (!fire) {
      this.toast('需要靠近燃烧的火堆或烹饪锅才能烹饪。')
      return
    }
    if (this.player.countItem('berry') <= 0) {
      this.toast('没有可烹饪的浆果。')
      return
    }
    this.player.consume({ berry: 1 })
    this.player.addItem('berry_cooked', 1)
    this.audio.play('craft')
    this.toast('烤好了一颗浆果。', 'good')
    this.spawnBurst(fire.group.position, 0xffb14a, 5)
  }

  selectSlot(index: number): void {
    this.player.selectSlot(index)
    this.pushSnapshot()
  }

  useSelectedItem(): void {
    if (!this.alive) return
    this.useSelected()
  }

  cook(): void {
    if (!this.alive) return
    this.cookNearFire()
  }

  addFuel(): void {
    if (!this.alive) return
    this.addFuelToFire()
  }

  craft(id: ItemId): void {
    if (!this.alive) return
    const recipe = RECIPES.find((r) => r.id === id)
    if (!recipe) return
    if (recipe.tier > this.techTier) {
      this.toast(this.techTier === 0 ? '需要先建造科学机器。' : '需要先建造炼金引擎。', 'bad')
      return
    }
    if (!this.player.hasItems(recipe.ingredients)) {
      this.toast('材料不足。', 'bad')
      return
    }
    this.player.consume(recipe.ingredients)
    this.audio.play('craft')
    if (recipe.placeable) {
      this.setPlacement(id)
      this.toast('点击地面放置建筑，右键取消。', 'good')
    } else {
      const left = this.player.addItem(id, 1)
      if (left > 0) this.toast('背包已满！', 'bad')
      else {
        const index = this.player.inventory.findIndex((slot) => slot.item === id)
        if (index >= 0) this.player.selectSlot(index)
        if (id === 'torch') {
          this.player.equipTorch()
          this.toast('火把已点燃，夜晚会自动照明。', 'good')
        } else {
          this.toast(`制作并装备了${recipe.name}。`, 'good')
        }
      }
    }
    this.pushSnapshot()
  }

  private setPlacement(id: ItemId): void {
    this.placement = id
    this.ghost.visible = true
    const color = ITEMS[id]?.color ?? 0xffffff
    ;(this.ghost.material as THREE.MeshBasicMaterial).color.setHex(color)
  }

  private cancelPlacement(): void {
    if (this.placement) {
      const recipe = RECIPES.find((r) => r.id === this.placement)
      if (recipe) {
        for (const [id, count] of Object.entries(recipe.ingredients)) {
          this.player.addItem(id as ItemId, count ?? 0)
        }
      }
    }
    this.placement = null
    this.ghost.visible = false
    this.toast('已取消放置，材料已退回。')
    this.pushSnapshot()
  }

  private canPlaceAt(x: number, z: number): boolean {
    if (Math.abs(x) > WORLD_SIZE * 0.45 || Math.abs(z) > WORLD_SIZE * 0.45) return false
    for (const s of this.world.structures) {
      if (distance2D(x, z, s.group.position.x, s.group.position.z) < 2.8) return false
    }
    const pos = this.player.group.position
    if (distance2D(x, z, pos.x, pos.z) < 1.3) return false
    return true
  }

  private updatePlacement(): void {
    if (!this.placement) {
      this.ghost.visible = false
      return
    }
    const point = this.pointerToGround({ x: this.input.pointer.x, y: this.input.pointer.y })
    if (!point) return
    this.ghost.visible = true
    this.ghost.position.set(point.x, 0.16, point.z)
    const ok = this.canPlaceAt(point.x, point.z)
    const mat = this.ghost.material as THREE.MeshBasicMaterial
    mat.color.setHex(ok ? 0x8fe08e : 0xe06a5a)
    mat.opacity = ok ? 0.55 : 0.35
  }

  private placeStructure(x: number, z: number): void {
    if (!this.placement) return
    if (!this.canPlaceAt(x, z)) {
      this.toast('这里无法放置建筑。', 'bad')
      return
    }
    if (this.placement === 'sapling' || this.placement === 'grass_tuft') {
      this.world.spawnResource(this.placement === 'sapling' ? 'berry' : 'grass', x, z)
      this.toast(`种下了${ITEMS[this.placement].name}。`, 'good')
      this.audio.play('place')
      this.placement = null
      this.ghost.visible = false
      this.pushSnapshot()
      return
    }

    const type = this.placement as StructureType
    this.world.addStructure(type, x, z)
    if (type === 'science_machine') {
      this.techTier = Math.max(this.techTier, 1)
      this.toast('科学机器启动！一级科技已解锁。', 'good')
    } else if (type === 'alchemy_engine') {
      this.techTier = Math.max(this.techTier, 2)
      this.toast('炼金引擎启动！二级科技已解锁。', 'good')
    } else {
      this.toast(`放置了${ITEMS[type].name}。`, 'good')
    }
    this.audio.play('place')
    this.spawnBurst(new THREE.Vector3(x, 0.4, z), 0xd9c08a, 8)
    this.placement = null
    this.ghost.visible = false
    this.pushSnapshot()
  }

  private updateSurvival(dt: number): void {
    const pos = this.player.group.position
    const fire = this.world.findNearestFire(pos.x, pos.z, 8)
    this.nearbyFire = !!fire
    const phase = this.getPhase().name
    const daylight = phase === '白昼' || phase === '黎明'
    const litNear = !!fire && distance2D(pos.x, pos.z, fire.group.position.x, fire.group.position.z) < 7.2
    this.dark = !daylight && !litNear && !this.player.hasTorch()
    const stats = this.player.stats

    stats.hunger = clamp(stats.hunger - dt * 0.5 * (this.sprinting ? 1.5 : 1), 0, 100)
    if (this.dark) stats.sanity = clamp(stats.sanity - dt * 3.4, 0, 100)
    else if (this.nearbyFire) stats.sanity = clamp(stats.sanity + dt * 3.6, 0, 100)
    else stats.sanity = clamp(stats.sanity + dt * 0.22, 0, 100)

    if (this.world.findNearestEnemy(pos.x, pos.z, 6)) stats.sanity = clamp(stats.sanity - dt * 1.1, 0, 100)

    const wc = this.weatherWeightsCache
    const storm = wc.thunderstorm ?? 0
    const hail = wc.hail ?? 0
    const fireflies = wc.fireflies ?? 0
    const snow =
      WEATHERS.snow_light.intensity * (wc.snow_light ?? 0) +
      WEATHERS.snow_heavy.intensity * (wc.snow_heavy ?? 0)
    stats.sanity = clamp(
      stats.sanity + dt * (fireflies * 0.6 - storm * 0.8 - hail * 0.35),
      0,
      100,
    )

    const winter = this.getSeason().name === '冬'
    if (winter) {
      const insulated = this.player.selectedItem === 'winter_coat' || this.player.hasTorch()
      const drain = litNear ? -5 : insulated ? 0.35 : 0.9 + snow * 0.6
      this.warmth = clamp(this.warmth - dt * drain, 0, 100)
      if (this.warmth <= 0) stats.health = clamp(stats.health - dt * 1.1, 0, 100)
    } else {
      this.warmth = clamp(this.warmth + dt * 4, 0, 100)
    }
    if (hail > 0.2) stats.health = clamp(stats.health - dt * hail * 0.25, 0, 100)

    if (stats.hunger <= 0) stats.health = clamp(stats.health - dt * 2.2, 0, 100)
    if (stats.sanity <= 0) stats.health = clamp(stats.health - dt * 0.8, 0, 100)
    if (stats.hunger > 65 && stats.sanity > 45) stats.health = clamp(stats.health + dt * 0.35, 0, 100)
    if (stats.health <= 0) this.die()
  }

  private getPhase(): (typeof PHASES)[number] {
    return PHASES.find((p) => this.clock < p.until) ?? PHASES[PHASES.length - 1]!
  }

  private getSeasonIndex(): number {
    return Math.floor((this.day - 1) / DAYS_PER_SEASON) % SEASONS.length
  }

  private getSeason(): (typeof SEASONS)[number] {
    return SEASONS[this.getSeasonIndex()]!
  }

  private get seasonDay(): number {
    return ((this.day - 1) % DAYS_PER_SEASON) + 1
  }

  private pickWeather(): WeatherType {
    const night = this.getPhase().name === '夜晚'
    const winter = this.getSeason().name === '冬'
    const pool: [WeatherType, number][] = winter
      ? [['clear', 4], ['snow_light', 3], ['snow_heavy', 2]]
      : [['clear', 4], ['rain_light', 3], ['rain_heavy', 2], ['thunderstorm', 1], ['hail', 1]]
    if (night) pool.push(['fireflies', 2])
    const available = pool.filter(([type]) => type !== this.weatherNext)
    const total = available.reduce((sum, [, weight]) => sum + weight, 0)
    let roll = Math.random() * total
    for (const [type, weight] of available) {
      roll -= weight
      if (roll <= 0) return type
    }
    return available[0]?.[0] ?? 'clear'
  }

  private updateWeather(dt: number): void {
    this.weatherBlend = Math.min(1, this.weatherBlend + dt / 6)
    this.weatherTimer -= dt
    this.weatherFlash = Math.max(0, this.weatherFlash - dt)
    if (this.weatherTimer <= 0 && this.weatherBlend >= 1) {
      this.weather = this.weatherNext
      this.weatherNext = this.pickWeather()
      this.weatherBlend = 0
      const [min, max] = WEATHERS[this.weatherNext].duration
      this.weatherTimer = min + Math.random() * (max - min)
      this.toast(`天气变化：${WEATHERS[this.weatherNext].name}`)
    }
  }

  private weatherWeight(type: WeatherType): number {
    if (this.weather === this.weatherNext) return type === this.weather ? 1 : 0
    if (type === this.weather) return 1 - this.weatherBlend
    if (type === this.weatherNext) return this.weatherBlend
    return 0
  }

  private get dominantWeather(): WeatherType {
    return this.weatherBlend < 0.5 ? this.weather : this.weatherNext
  }

  private weatherWeights(): Record<WeatherType, number> {
    const weights = {} as Record<WeatherType, number>
    for (const type of Object.keys(WEATHERS) as WeatherType[]) weights[type] = this.weatherWeight(type)
    return weights
  }

  private updateLighting(): void {
    let a: LightFrame = LIGHT_KEYFRAMES[0]!
    let b: LightFrame = LIGHT_KEYFRAMES[LIGHT_KEYFRAMES.length - 1]!
    for (let i = 0; i < LIGHT_KEYFRAMES.length - 1; i++) {
      if (this.clock >= LIGHT_KEYFRAMES[i]!.t && this.clock <= LIGHT_KEYFRAMES[i + 1]!.t) {
        a = LIGHT_KEYFRAMES[i]!
        b = LIGHT_KEYFRAMES[i + 1]!
        break
      }
    }
    const t = b.t === a.t ? 0 : (this.clock - a.t) / (b.t - a.t)
    this.sun.intensity = lerp(a.sun, b.sun, t)
    this.hemi.intensity = lerp(a.ambient, b.ambient, t)
    const baseSky = lerpColor(a.sky, b.sky, t)
    const weatherTint = this.weatherFX.skyTint(this.weatherWeightsCache)
    const sky = lerpColor(baseSky, weatherTint.color, weatherTint.amount)
    this.scene.background = new THREE.Color(sky)
    if (this.scene.fog) this.scene.fog.color.setHex(sky)

    const angle = this.clock * Math.PI * 2 - Math.PI / 2
    this.sun.position.set(Math.cos(angle) * 34, Math.max(14, Math.sin(angle) * 38), 18)
    this.sun.target.position.set(this.player.group.position.x, 0, this.player.group.position.z)
    this.sun.target.updateMatrixWorld()
  }

  private spawnBurst(at: THREE.Vector3, color: number, count: number): void {
    let material = this.particleMats.get(color)
    if (!material) {
      material = new THREE.MeshBasicMaterial({ color, transparent: true })
      this.particleMats.set(color, material)
    }
    for (let i = 0; i < count; i++) {
      const particle = this.particlePool.pop() ?? {
        mesh: new THREE.Mesh(this.particleGeo, material),
        life: 0,
        maxLife: 0.8,
        velocity: new THREE.Vector3(),
      }
      particle.mesh.material = material
      particle.mesh.position.set(at.x + (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.5, at.z + (Math.random() - 0.5) * 0.6)
      particle.mesh.scale.setScalar(1)
      particle.life = 0.5 + Math.random() * 0.3
      particle.velocity.set((Math.random() - 0.5) * 3, 1.8 + Math.random() * 2, (Math.random() - 0.5) * 3)
      this.scene.add(particle.mesh)
      this.particles.push(particle)
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!
      p.life -= dt
      p.velocity.y -= 9 * dt
      p.mesh.position.addScaledVector(p.velocity, dt)
      p.mesh.scale.setScalar(clamp(p.life / p.maxLife, 0.05, 1))
      if (p.life <= 0) {
        this.scene.remove(p.mesh)
        this.particles.splice(i, 1)
        if (this.particlePool.length < 80) this.particlePool.push(p)
      }
    }
  }

  private die(): void {
    if (!this.alive) return
    this.alive = false
    this.player.stats.health = 0
    this.pending = null
    this.moveTarget = null
    this.audio.play('hurt')
    this.toast('你倒下了……', 'bad')
    this.pushSnapshot()
  }

  toast(text: string, kind: ToastMsg['kind'] = 'info'): void {
    this.toasts.push({ id: ++this.toastSeq, text, kind })
    if (this.toasts.length > 4) this.toasts.shift()
    const id = this.toastSeq
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id)
      this.pushSnapshot()
    }, 3800)
    this.pushSnapshot()
  }

  private pushSnapshot(): void {
    const phase = this.getPhase()
    const season = this.getSeason()
    const dominant = this.dominantWeather
    const snapshot: HudSnapshot = {
      stats: { ...this.player.stats },
      day: this.day,
      clock: this.clock,
      phase: phase.name,
      phaseIcon: phase.icon,
      season: season.name,
      seasonIcon: season.icon,
      seasonDay: this.seasonDay,
      warmth: this.warmth,
      weather: dominant,
      weatherName: WEATHERS[dominant].name,
      weatherIcon: WEATHERS[dominant].icon,
      inventory: this.player.inventory.map((s) => ({ ...s })),
      selected: this.player.selected,
      techTier: this.techTier,
      alive: this.alive,
      paused: this.bridge.pauseOpen,
      dark: this.dark,
      placement: this.placement,
      toasts: [...this.toasts],
      nearbyFire: this.nearbyFire,
      enemies: this.world.enemies.length,
    }
    this.bridge.snapshot = snapshot
  }

  save(silent = false): void {
    try {
      const worldSave = this.world.serialize()
      const data: SaveData = {
        version: 1,
        seed: worldSave.seed,
        day: this.day,
        clock: this.clock,
        techTier: this.techTier,
        player: {
          x: Number(this.player.group.position.x.toFixed(2)),
          z: Number(this.player.group.position.z.toFixed(2)),
          stats: { ...this.player.stats },
          inventory: this.player.inventory.map((s) => ({ ...s })),
          selected: this.player.selected,
          warmth: Number(this.warmth.toFixed(1)),
          torchEquipped: this.player.torchEquipped,
        },
        resources: worldSave.resources,
        structures: worldSave.structures,
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(data))
      if (!silent) this.toast('游戏已保存。', 'good')
    } catch {
      if (!silent) this.toast('保存失败：浏览器存储不可用。', 'bad')
    }
  }

  load(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      if (!raw) return
      const data = JSON.parse(raw) as SaveData
      if (data.version !== 1) return
      this.world.regenerate(data.seed)
      this.world.applyResourceStates(data.resources ?? [])
      this.world.applyStructures(data.structures ?? [])
      this.day = data.day || 1
      this.clock = clamp(data.clock ?? 0.25, 0, 0.99)
      this.techTier = data.techTier ?? 0
      const p = data.player
      if (p) {
        this.player.group.position.set(
          clamp(p.x ?? 0, -WORLD_SIZE * 0.47, WORLD_SIZE * 0.47),
          0,
          clamp(p.z ?? 0, -WORLD_SIZE * 0.47, WORLD_SIZE * 0.47),
        )
        Object.assign(this.player.stats, p.stats)
        if (Array.isArray(p.inventory)) {
          p.inventory.slice(0, this.player.inventory.length).forEach((slot, i) => {
            this.player.inventory[i] = { item: slot.item, count: slot.count, age: slot.age ?? 0 }
          })
        }
        this.player.selected = clamp(p.selected ?? 0, 0, this.player.inventory.length - 1)
        this.player.normalizeInventory()
        this.player.torchEquipped = p.torchEquipped ?? false
        this.warmth = clamp(p.warmth ?? 100, 0, 100)
      }
      this.world.setWinter(this.getSeason().name === '冬')
      this.toast('已读取上次的生存记录。', 'good')
    } catch {
      this.toast('存档损坏，已开始新游戏。', 'bad')
    }
  }

  reset(): void {
    localStorage.removeItem(SAVE_KEY)
    this.world.regenerate()
    this.scene.remove(this.player.group)
    this.player = new Player(0, 0)
    this.scene.add(this.player.group)
    this.day = 1
    this.clock = 0.25
    this.elapsed = 0
    this.techTier = 0
    this.alive = true
    this.dark = false
    this.warmth = 100
    this.weather = 'clear'
    this.weatherNext = this.pickWeather()
    this.weatherBlend = 1
    this.weatherTimer = 55
    this.world.setWinter(false)
    this.pending = null
    this.moveTarget = null
    this.cancelPlacement()
    this.bridge.pauseOpen = false
    this.bridge.craftOpen = false
    this.bridge.inventoryOpen = false
    this.toasts = []
    this.toast('新的世界，新的开始。', 'good')
    this.save(true)
  }

  private render(dt: number): void {
    const target = this.player.group.position
    const desired = new THREE.Vector3(target.x, target.y + 27, target.z + 27)
    this.camera.position.lerp(desired, 1 - Math.pow(0.002, dt))
    this.camera.lookAt(target.x, target.y + 0.6, target.z)
    this.renderer.render(this.scene, this.camera)
  }

  private resize = (): void => {
    const width = this.container.clientWidth || window.innerWidth
    const height = this.container.clientHeight || window.innerHeight
    const aspect = width / Math.max(1, height)
    this.camera.left = (-this.viewSize * aspect) / 2
    this.camera.right = (this.viewSize * aspect) / 2
    this.camera.top = this.viewSize / 2
    this.camera.bottom = -this.viewSize / 2
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.resize)
    this.input.dispose()
    this.weatherFX.dispose()
    this.audio.dispose()
    if (this.alive) this.save(true)
    this.world.clear()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
