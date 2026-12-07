import { clamp, lerp } from './utils'

export type PlayerAction = 'none' | 'chop' | 'mine' | 'attack' | 'dig' | 'pluck'
type Action = Exclude<PlayerAction, 'none'>
type EaseName = 'linear' | 'smooth' | 'in' | 'out' | 'back'

export interface Pose {
  rightArmX: number
  rightArmZ: number
  leftArmX: number
  leftArmZ: number
  torsoX: number
  torsoY: number
  headX: number
  headY: number
  rootY: number
}

export const NEUTRAL_POSE: Pose = {
  rightArmX: 0,
  rightArmZ: 0,
  leftArmX: 0,
  leftArmZ: 0,
  torsoX: 0,
  torsoY: 0,
  headX: 0,
  headY: 0,
  rootY: 0,
}

export const POSE_KEYS: (keyof Pose)[] = [
  'rightArmX',
  'rightArmZ',
  'leftArmX',
  'leftArmZ',
  'torsoX',
  'torsoY',
  'headX',
  'headY',
  'rootY',
]

interface PoseFrame {
  t: number
  pose: Partial<Pose>
  ease?: EaseName
}

interface Clip {
  duration: number
  impactAt: number
  frames: readonly PoseFrame[]
}

const EASES: Record<EaseName, (t: number) => number> = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
}

function frame(t: number, pose: Partial<Pose>, ease: EaseName = 'smooth'): PoseFrame {
  return { t, pose, ease }
}

interface StrikeOptions {
  duration: number
  windupAt: number
  impactAt: number
  windupArmX: number
  impactArmX: number
  windupArmZ?: number
  impactArmZ?: number
}

function overheadStrike({
  duration,
  windupAt,
  impactAt,
  windupArmX,
  impactArmX,
  windupArmZ = 0,
  impactArmZ = 0,
}: StrikeOptions): Clip {
  return {
    duration,
    impactAt,
    frames: [
      frame(0, {}, 'out'),
      frame(windupAt, { rightArmX: windupArmX, rightArmZ: windupArmZ }, 'in'),
      frame(impactAt - 0.08, { rightArmX: impactArmX, rightArmZ: impactArmZ }, 'out'),
      frame(impactAt, { rightArmX: impactArmX, rightArmZ: impactArmZ }, 'smooth'),
      frame((impactAt + 1) / 2, { rightArmX: 0.22, rightArmZ: 0.04 }, 'smooth'),
      frame(1, {}),
    ],
  }
}

const CLIPS: Record<Action, Clip> = {
  chop: overheadStrike({
    duration: 0.52,
    windupAt: 0.24,
    impactAt: 0.62,
    windupArmX: 3,
    impactArmX: 0.35,
    windupArmZ: -0.12,
    impactArmZ: 0.1,
  }),
  mine: overheadStrike({
    duration: 0.48,
    windupAt: 0.23,
    impactAt: 0.62,
    windupArmX: 2.9,
    impactArmX: 0.42,
    windupArmZ: -0.06,
    impactArmZ: 0.05,
  }),
  attack: overheadStrike({
    duration: 0.42,
    windupAt: 0.22,
    impactAt: 0.62,
    windupArmX: 2.8,
    impactArmX: 0.4,
    windupArmZ: 0.34,
    impactArmZ: -0.32,
  }),
  dig: overheadStrike({
    duration: 0.54,
    windupAt: 0.26,
    impactAt: 0.64,
    windupArmX: 2.8,
    impactArmX: 0.3,
    windupArmZ: -0.08,
    impactArmZ: 0.04,
  }),
  pluck: overheadStrike({
    duration: 0.44,
    windupAt: 0.2,
    impactAt: 0.6,
    windupArmX: 2.5,
    impactArmX: 0.6,
    windupArmZ: 0.12,
    impactArmZ: 0.06,
  }),
}

export function getClip(action: Action): Clip {
  return CLIPS[action]
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0 || 1), 0, 1)
  return t * t * (3 - 2 * t)
}

export function actionWeight(progress: number, fadeIn = 0.16, fadeOut = 0.24): number {
  const p = clamp(progress, 0, 1)
  return smoothstep(0, fadeIn, p) * (1 - smoothstep(1 - fadeOut, 1, p))
}

export function damp(current: number, target: number, rate: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt)))
}

export function angleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

export function turnTowards(current: number, target: number, rate: number, dt: number): number {
  return current + angleDelta(current, target) * (1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt)))
}

export function blendPose(a: Pose, b: Pose, weight: number): Pose {
  const result = { ...NEUTRAL_POSE }
  const w = clamp(weight, 0, 1)
  for (const key of POSE_KEYS) result[key] = lerp(a[key], b[key], w)
  return result
}

export function sampleClip(action: Action, progress: number): Pose {
  const frames = CLIPS[action].frames
  const p = clamp(progress, 0, 1)
  let index = 0
  while (index < frames.length - 2 && p > frames[index + 1]!.t) index += 1
  const from = frames[index]!
  const to = frames[index + 1]!
  const span = to.t - from.t || 1
  const local = clamp((p - from.t) / span, 0, 1)
  const t = EASES[from.ease ?? 'smooth'](local)
  const pose = { ...NEUTRAL_POSE }
  for (const key of POSE_KEYS) pose[key] = lerp(from.pose[key] ?? 0, to.pose[key] ?? 0, t)
  return pose
}
