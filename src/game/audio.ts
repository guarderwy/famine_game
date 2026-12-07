type SoundName = 'chop' | 'mine' | 'hit' | 'hurt' | 'pickup' | 'eat' | 'craft' | 'place' | 'spider' | 'day' | 'thunder' | 'hailtick'

interface SoundSpec {
  freq: number
  endFreq?: number
  duration: number
  type: OscillatorType
  gain: number
}

const SOUNDS: Record<SoundName, SoundSpec> = {
  chop: { freq: 170, endFreq: 80, duration: 0.1, type: 'square', gain: 0.06 },
  mine: { freq: 260, endFreq: 120, duration: 0.12, type: 'square', gain: 0.055 },
  hit: { freq: 120, endFreq: 55, duration: 0.16, type: 'sawtooth', gain: 0.08 },
  hurt: { freq: 190, endFreq: 70, duration: 0.22, type: 'sawtooth', gain: 0.09 },
  pickup: { freq: 620, endFreq: 880, duration: 0.09, type: 'sine', gain: 0.05 },
  eat: { freq: 360, endFreq: 520, duration: 0.14, type: 'triangle', gain: 0.05 },
  craft: { freq: 440, endFreq: 780, duration: 0.2, type: 'triangle', gain: 0.06 },
  place: { freq: 210, endFreq: 150, duration: 0.14, type: 'triangle', gain: 0.06 },
  spider: { freq: 300, endFreq: 140, duration: 0.18, type: 'square', gain: 0.045 },
  day: { freq: 520, endFreq: 720, duration: 0.5, type: 'sine', gain: 0.05 },
  thunder: { freq: 80, endFreq: 28, duration: 0.9, type: 'sawtooth', gain: 0.11 },
  hailtick: { freq: 520, endFreq: 180, duration: 0.07, type: 'square', gain: 0.025 },
}

function clampLevel(level: number): number {
  return Math.max(0, Math.min(0.35, level))
}

export class AudioManager {
  muted = false
  private ctx: AudioContext | null = null
  private ambientOsc: OscillatorNode | null = null
  private ambientGain: GainNode | null = null
  private ambientTimer: number | null = null
  private ambientStarted = false
  private weatherGain: GainNode | null = null

  private ensureAmbient(ctx: AudioContext): void {
    if (this.ambientStarted) return
    this.ambientStarted = true
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 58
    gain.gain.value = this.muted ? 0 : 0.012
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    this.ambientOsc = osc
    this.ambientGain = gain

    const chirp = () => {
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        const now = this.ctx.currentTime
        const bird = this.ctx.createOscillator()
        const birdGain = this.ctx.createGain()
        bird.type = 'sine'
        bird.frequency.setValueAtTime(1100 + Math.random() * 300, now)
        bird.frequency.exponentialRampToValueAtTime(1700 + Math.random() * 300, now + 0.12)
        birdGain.gain.setValueAtTime(0.018, now)
        birdGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
        bird.connect(birdGain).connect(this.ctx.destination)
        bird.start(now)
        bird.stop(now + 0.2)
      }
      this.ambientTimer = window.setTimeout(chirp, 9000 + Math.random() * 12000)
    }
    this.ambientTimer = window.setTimeout(chirp, 6000)
  }

  private ensureWeather(ctx: AudioContext): void {
    if (this.weatherGain) return
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.45
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 850
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start()
    this.weatherGain = gain
  }

  setWeather(level: number): void {
    if (this.muted) return
    if (!this.ctx) this.ctx = new AudioContext()
    const ctx = this.ctx
    if (ctx.state === 'suspended') void ctx.resume()
    try {
      this.ensureWeather(ctx)
      this.weatherGain?.gain.setTargetAtTime(clampLevel(level), ctx.currentTime, 0.4)
    } catch {
      // 忽略音频降级
    }
  }

  play(name: SoundName): void {
    if (this.muted) return
    try {
      if (!this.ctx) this.ctx = new AudioContext()
      const ctx = this.ctx
      if (ctx.state === 'suspended') void ctx.resume()
      this.ensureAmbient(ctx)
      const spec = SOUNDS[name]
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = spec.type
      osc.frequency.setValueAtTime(spec.freq, now)
      if (spec.endFreq) osc.frequency.exponentialRampToValueAtTime(spec.endFreq, now + spec.duration)
      gain.gain.setValueAtTime(spec.gain, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now)
      osc.stop(now + spec.duration + 0.02)
    } catch {
      // 浏览器拒绝音频时静默降级
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(muted ? 0 : 0.012, this.ctx.currentTime, 0.1)
    }
    if (this.weatherGain && this.ctx) {
      this.weatherGain.gain.setTargetAtTime(muted ? 0 : 0.12, this.ctx.currentTime, 0.1)
    }
  }

  dispose(): void {
    if (this.ambientTimer !== null) window.clearTimeout(this.ambientTimer)
    try {
      this.ambientOsc?.stop()
      void this.ctx?.close()
    } catch {
      // 已关闭
    }
  }
}
