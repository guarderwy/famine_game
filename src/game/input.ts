import * as THREE from 'three'

export interface PointerSample {
  x: number
  y: number
}

const BLOCKED_KEYS = new Set([
  'Space',
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

export class Input {
  private keys = new Set<string>()
  private pressed = new Set<string>()
  private canvas: HTMLCanvasElement
  pointer = new THREE.Vector2()
  click: PointerSample | null = null
  rightClick = false
  wheel = 0

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('contextmenu', this.onContextMenu)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (BLOCKED_KEYS.has(e.code)) e.preventDefault()
    if (!e.repeat) {
      this.keys.add(e.code)
      this.pressed.add(e.code)
    }
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }

  private onBlur = () => {
    this.keys.clear()
    this.pressed.clear()
  }

  private updatePointer(e: PointerEvent | WheelEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    )
  }

  private onPointerMove = (e: PointerEvent) => this.updatePointer(e)

  private onPointerDown = (e: PointerEvent) => {
    this.updatePointer(e)
    if (e.button === 0) this.click = { x: this.pointer.x, y: this.pointer.y }
    if (e.button === 2) this.rightClick = true
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault()

  private onWheel = (e: WheelEvent) => {
    e.preventDefault()
    this.updatePointer(e)
    this.wheel += Math.sign(e.deltaY)
  }

  key(code: string): boolean {
    return this.keys.has(code)
  }

  consumePress(code: string): boolean {
    if (!this.pressed.has(code)) return false
    this.pressed.delete(code)
    return true
  }

  takeClick(): PointerSample | null {
    const c = this.click
    this.click = null
    return c
  }

  takeRightClick(): boolean {
    const r = this.rightClick
    this.rightClick = false
    return r
  }

  takeWheel(): number {
    const w = this.wheel
    this.wheel = 0
    return w
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('contextmenu', this.onContextMenu)
    this.canvas.removeEventListener('wheel', this.onWheel)
  }
}
