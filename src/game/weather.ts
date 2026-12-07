import * as THREE from 'three'
import { WEATHERS } from './data'
import type { WeatherType } from './types'
import { clamp, lerpColor } from './utils'

type ParticleKind = 'rain' | 'snow' | 'hail' | 'fireflies'

interface Layer {
  mesh: THREE.InstancedMesh
  material: THREE.MeshBasicMaterial
  count: number
  x: Float32Array
  y: Float32Array
  z: Float32Array
  speed: Float32Array
  phase: Float32Array
}

const COUNTS: Record<ParticleKind, number> = {
  rain: 260,
  snow: 220,
  hail: 100,
  fireflies: 70,
}

const WEATHER_TYPES = Object.keys(WEATHERS) as WeatherType[]

export class WeatherFX {
  private scene: THREE.Scene
  private layers = {} as Record<ParticleKind, Layer>
  private rippleMesh: THREE.InstancedMesh
  private rippleLife: Float32Array
  private rippleX = new Float32Array(36)
  private rippleZ = new Float32Array(36)
  private rippleTimer = 0
  private dummy = new THREE.Object3D()
  private snowCover = 0
  private time = 0
  private flash = 0
  private baseGround: number
  private basePatches: number[]
  private groundMat: THREE.MeshLambertMaterial
  private patchMats: THREE.MeshBasicMaterial[]

  constructor(
    scene: THREE.Scene,
    groundMat: THREE.MeshLambertMaterial,
    patchMats: THREE.MeshBasicMaterial[],
    baseColors: { ground: number; patches: number[] },
  ) {
    this.scene = scene
    this.groundMat = groundMat
    this.patchMats = patchMats
    this.baseGround = baseColors.ground
    this.basePatches = [...baseColors.patches]

    this.layers.rain = this.createLayer('rain', new THREE.BoxGeometry(0.025, 0.9, 0.025), 0xaaccff, 0.62)
    this.layers.snow = this.createLayer('snow', new THREE.SphereGeometry(0.06, 4, 3), 0xf2f8ff, 0.85)
    this.layers.hail = this.createLayer('hail', new THREE.DodecahedronGeometry(0.08, 0), 0xdfefff, 0.9)
    this.layers.fireflies = this.createLayer('fireflies', new THREE.SphereGeometry(0.07, 6, 4), 0xffe27a, 0.95)

    const rippleMat = new THREE.MeshBasicMaterial({ color: 0xcfe0ea, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    this.rippleMesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.28, 0.38, 14), rippleMat, 36)
    this.rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.rippleMesh.frustumCulled = false
    this.rippleLife = new Float32Array(36)
    this.scene.add(this.rippleMesh)
  }

  private createLayer(kind: ParticleKind, geometry: THREE.BufferGeometry, color: number, opacity: number): Layer {
    const count = COUNTS[kind]
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.visible = false
    const x = new Float32Array(count)
    const y = new Float32Array(count)
    const z = new Float32Array(count)
    const speed = new Float32Array(count)
    const phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      x[i] = (Math.random() - 0.5) * 46
      y[i] = kind === 'fireflies' ? 0.6 + Math.random() * 2 : Math.random() * 15
      z[i] = (Math.random() - 0.5) * 46
      speed[i] = kind === 'snow' ? 0.8 + Math.random() * 0.9 : kind === 'hail' ? 6 + Math.random() * 3 : 12 + Math.random() * 6
      phase[i] = Math.random() * Math.PI * 2
    }
    this.scene.add(mesh)
    return { mesh, material, count, x, y, z, speed, phase }
  }

  private intensityOf(kind: ParticleKind, weights: Record<WeatherType, number>): number {
    let total = 0
    for (const type of WEATHER_TYPES) {
      if (WEATHERS[type].particle !== kind) continue
      total += WEATHERS[type].intensity * (weights[type] ?? 0)
    }
    return total
  }

  private updateLayer(layer: Layer, kind: ParticleKind, intensity: number, dt: number, playerPos: THREE.Vector3): void {
    layer.mesh.visible = intensity > 0.01
    layer.material.opacity = clamp(intensity, 0, 1) * (kind === 'fireflies' ? 0.95 : 0.8)
    if (!layer.mesh.visible) return

    const wind = kind === 'snow' ? 0.6 : kind === 'hail' ? 2.4 : 1.6
    for (let i = 0; i < layer.count; i++) {
      if (kind === 'fireflies') {
        layer.phase[i]! += dt * (0.6 + (i % 5) * 0.1)
        layer.x[i]! += Math.sin(layer.phase[i]! * 0.7) * dt * 0.5
        layer.z[i]! += Math.cos(layer.phase[i]! * 0.5) * dt * 0.5
        layer.y[i] = 0.5 + (Math.sin(this.time * 1.6 + layer.phase[i]!) + 1) * 0.75
      } else {
        layer.y[i]! -= layer.speed[i]! * dt * clamp(intensity, 0.5, 1.6)
        layer.x[i]! += wind * dt
        if (layer.y[i]! < 0 || Math.abs(layer.x[i]! - playerPos.x) > 28 || Math.abs(layer.z[i]! - playerPos.z) > 28) {
          layer.x[i] = playerPos.x + (Math.random() - 0.5) * 48
          layer.z[i] = playerPos.z + (Math.random() - 0.5) * 48
          layer.y[i] = 12 + Math.random() * 4
        }
      }
      this.dummy.position.set(layer.x[i]!, layer.y[i]!, layer.z[i]!)
      if (kind === 'rain') {
        this.dummy.rotation.set(0, 0, 0.12)
        this.dummy.scale.setScalar(1)
      } else if (kind === 'fireflies') {
        const blink = 0.6 + Math.sin(this.time * 4 + layer.phase[i]!) * 0.4
        this.dummy.rotation.set(0, 0, 0)
        this.dummy.scale.setScalar(blink)
      } else {
        this.dummy.rotation.set(this.time, layer.phase[i]!, 0)
        this.dummy.scale.setScalar(1)
      }
      this.dummy.updateMatrix()
      layer.mesh.setMatrixAt(i, this.dummy.matrix)
    }
    layer.mesh.instanceMatrix.needsUpdate = true
  }

  private updateRipples(rainIntensity: number, dt: number, playerPos: THREE.Vector3): void {
    const mat = this.rippleMesh.material as THREE.MeshBasicMaterial
    mat.opacity = clamp(rainIntensity, 0, 1) * 0.4
    if (rainIntensity > 0.15) {
      this.rippleTimer -= dt
      if (this.rippleTimer <= 0) {
        const index = this.rippleLife.findIndex((life) => life <= 0)
        if (index >= 0) {
          this.rippleLife[index] = 0.8
          this.rippleX[index] = playerPos.x + (Math.random() - 0.5) * 32
          this.rippleZ[index] = playerPos.z + (Math.random() - 0.5) * 32
          this.dummy.position.set(this.rippleX[index]!, 0.025, this.rippleZ[index]!)
          this.dummy.rotation.set(-Math.PI / 2, 0, 0)
          this.dummy.scale.setScalar(0.2)
          this.dummy.updateMatrix()
          this.rippleMesh.setMatrixAt(index, this.dummy.matrix)
        }
        this.rippleTimer = 0.22 / rainIntensity
      }
    }
    for (let i = 0; i < this.rippleLife.length; i++) {
      if (this.rippleLife[i]! <= 0) continue
      this.rippleLife[i] = Math.max(0, this.rippleLife[i]! - dt)
      const progress = 1 - this.rippleLife[i]! / 0.8
      this.dummy.position.set(this.rippleX[i]!, 0.025, this.rippleZ[i]!)
      this.dummy.rotation.set(-Math.PI / 2, 0, 0)
      this.dummy.scale.setScalar(0.2 + progress * 1.3)
      this.dummy.updateMatrix()
      this.rippleMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true
  }

  skyTint(weights: Record<WeatherType, number>): { color: number; amount: number } {
    let r = 0
    let g = 0
    let b = 0
    let amount = 0
    for (const type of WEATHER_TYPES) {
      const w = (weights[type] ?? 0) * WEATHERS[type].tint
      if (w <= 0) continue
      const c = WEATHERS[type].sky
      r += ((c >> 16) & 255) * w
      g += ((c >> 8) & 255) * w
      b += (c & 255) * w
      amount += w
    }
    if (amount <= 0) return { color: 0xffffff, amount: 0 }
    return {
      color: (Math.round(r / amount) << 16) | (Math.round(g / amount) << 8) | Math.round(b / amount),
      amount: clamp(amount, 0, 1) * 0.85,
    }
  }

  update(dt: number, playerPos: THREE.Vector3, weights: Record<WeatherType, number>): number {
    this.time += dt
    const rain = this.intensityOf('rain', weights)
    const snow = this.intensityOf('snow', weights)
    const hail = this.intensityOf('hail', weights)
    const fireflies = this.intensityOf('fireflies', weights)
    this.updateLayer(this.layers.rain, 'rain', rain, dt, playerPos)
    this.updateLayer(this.layers.snow, 'snow', snow, dt, playerPos)
    this.updateLayer(this.layers.hail, 'hail', hail, dt, playerPos)
    this.updateLayer(this.layers.fireflies, 'fireflies', fireflies, dt, playerPos)
    this.updateRipples(rain, dt, playerPos)

    this.snowCover = snow > 0.05 ? clamp(this.snowCover + snow * dt * 0.05, 0, 1) : clamp(this.snowCover - dt * 0.04, 0, 1)

    let r = 0
    let g = 0
    let b = 0
    let tintAmount = 0
    for (const type of WEATHER_TYPES) {
      const w = (weights[type] ?? 0) * WEATHERS[type].tint
      if (w <= 0) continue
      const c = WEATHERS[type].ground
      r += ((c >> 16) & 255) * w
      g += ((c >> 8) & 255) * w
      b += (c & 255) * w
      tintAmount += w
    }
    let ground = this.baseGround
    if (tintAmount > 0) {
      const weatherGround = (Math.round(r / tintAmount) << 16) | (Math.round(g / tintAmount) << 8) | Math.round(b / tintAmount)
      ground = lerpColor(ground, weatherGround, clamp(tintAmount * 0.6, 0, 0.8))
    }
    if (this.snowCover > 0) ground = lerpColor(ground, 0xe6eeeb, this.snowCover * 0.8)
    if (rain > 0) ground = lerpColor(ground, 0x3a4a35, clamp(rain * 0.18, 0, 0.25))
    this.groundMat.color.setHex(ground)

    this.patchMats.forEach((mat, i) => {
      let patch = lerpColor(this.basePatches[i] ?? 0x6d8047, ground, 0.45)
      if (snow > 0) patch = lerpColor(patch, 0xf2f6f4, clamp(snow * 0.5, 0, 0.8))
      mat.color.setHex(patch)
    })

    const storm = weights.thunderstorm ?? 0
    if (storm > 0.2 && Math.random() < dt * 0.16 * storm) this.flash = 1
    this.flash = Math.max(0, this.flash - dt * 2.4)
    return this.flash
  }

  setBaseColors(colors: { ground: number; patches: number[] }): void {
    this.baseGround = colors.ground
    this.basePatches = [...colors.patches]
  }

  dispose(): void {
    for (const layer of Object.values(this.layers)) {
      this.scene.remove(layer.mesh)
      layer.mesh.geometry.dispose()
      layer.material.dispose()
    }
    this.scene.remove(this.rippleMesh)
    this.rippleMesh.geometry.dispose()
    ;(this.rippleMesh.material as THREE.Material).dispose()
  }
}
