import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { actionWeight, angleDelta, damp, getClip, sampleClip, turnTowards } from '../animation'
import { Player } from '../entities'

const ACTIONS = ['chop', 'mine', 'attack', 'dig', 'pluck'] as const

describe('动作时间轴', () => {
  it('每个动作都有有效时长与命中点', () => {
    for (const action of ACTIONS) {
      const clip = getClip(action)
      expect(clip.duration).toBeGreaterThan(0)
      expect(clip.impactAt).toBeGreaterThan(0)
      expect(clip.impactAt).toBeLessThan(1)
      expect(clip.frames[0]!.t).toBe(0)
      expect(clip.frames.at(-1)!.t).toBe(1)
    }
  })

  it('所有动作都从过顶预备向下劈砍且发力一致', () => {
    for (const action of ACTIONS) {
      const clip = getClip(action)
      const windup = sampleClip(action, clip.impactAt * 0.5).rightArmX
      const impact = sampleClip(action, clip.impactAt).rightArmX
      expect(windup).toBeGreaterThan(Math.PI / 2)
      expect(impact).toBeLessThan(Math.PI / 2)
      expect(impact).toBeLessThan(windup)
      expect(Math.cos(windup)).toBeLessThan(0)
      expect(Math.cos(impact)).toBeGreaterThan(0)
      expect(Math.sin(impact)).toBeGreaterThan(0)
    }
  })

  it('动作只驱动持斧的右臂，其余部位不参与', () => {
    for (const action of ACTIONS) {
      const clip = getClip(action)
      for (let step = 0; step <= 10; step += 1) {
        const pose = sampleClip(action, step / 10)
        expect(pose.leftArmX).toBe(0)
        expect(pose.leftArmZ).toBe(0)
        expect(pose.torsoX).toBe(0)
        expect(pose.torsoY).toBe(0)
        expect(pose.headX).toBe(0)
        expect(pose.headY).toBe(0)
        expect(pose.rootY).toBe(0)
      }
    }
  })

  it('下劈段长于抬手段，命中点落在低位', () => {
    for (const action of ACTIONS) {
      const clip = getClip(action)
      const windupAt = clip.frames[1]!.t
      expect(clip.impactAt - windupAt).toBeGreaterThan(windupAt)
      expect(sampleClip(action, clip.impactAt).rightArmX).toBeLessThan(0.7)
    }
  })

  it('实际播放时手臂先过顶再向下命中', () => {
    const player = new Player(0, 0)
    const clip = getClip('chop')
    const dt = 1 / 120
    const steps = Math.round(clip.duration / dt)
    const impactStep = Math.round(clip.impactAt * steps)
    let peak = -Infinity
    let peakStep = 0
    let impactArm = 0
    let leftPeak = 0
    player.playAction('chop')
    for (let step = 1; step <= steps; step += 1) {
      player.update(dt, false)
      const { rightArm, leftArm } = player as unknown as {
        rightArm: { rotation: { x: number } }
        leftArm: { rotation: { x: number } }
      }
      const arm = rightArm.rotation.x
      if (arm > peak) {
        peak = arm
        peakStep = step
      }
      leftPeak = Math.max(leftPeak, Math.abs(leftArm.rotation.x))
      if (step === impactStep) impactArm = arm
    }
    expect(peak).toBeGreaterThan(Math.PI / 2)
    expect(peakStep).toBeLessThan(impactStep)
    expect(impactArm).toBeLessThan(peak)
    expect(leftPeak).toBeLessThan(0.05)
  })

  it('动作首末帧回到中性姿态', () => {
    for (const action of ACTIONS) {
      const start = sampleClip(action, 0)
      const end = sampleClip(action, 1)
      expect(Math.abs(start.rightArmX)).toBeLessThan(0.01)
      expect(Math.abs(end.rightArmX)).toBeLessThan(0.01)
      expect(Math.abs(end.rootY)).toBeLessThan(0.01)
    }
  })

  it('动作混合权重两端为 0、中段为 1', () => {
    expect(actionWeight(0)).toBe(0)
    expect(actionWeight(1)).toBe(0)
    expect(actionWeight(0.5)).toBe(1)
  })

  it('playAction 使用传入的动作时长', () => {
    const player = new Player(0, 0)
    player.playAction('attack', 0.5)
    expect(player.actionTimer).toBe(0.5)
    player.update(0.1, false)
    expect(player.actionTimer).toBeCloseTo(0.4, 5)
  })

  it('空手时默认显示一把斧子', () => {
    const player = new Player(0, 0)
    expect(player.equippedTool).toBeNull()
    expect(player.heldTool).toBe('axe')
  })

  it('切换工具或火把时不再显示默认斧子', () => {
    const player = new Player(0, 0)
    player.inventory[0] = { item: 'pickaxe', count: 1 }
    player.selectSlot(0)
    expect(player.heldTool).toBe('pickaxe')
    player.inventory[0] = { item: 'torch', count: 1 }
    player.selectSlot(0)
    expect(player.heldTool).toBe('torch')
  })
})

describe('双手握斧', () => {
  function gripDistance(player: Player): number {
    const { group, leftHand, leftGripAnchor } = player as unknown as {
      group: THREE.Group
      leftHand: THREE.Mesh
      leftGripAnchor: THREE.Object3D
    }
    group.updateMatrixWorld(true)
    return leftHand.getWorldPosition(new THREE.Vector3()).distanceTo(leftGripAnchor.getWorldPosition(new THREE.Vector3()))
  }

  it('砍树和攻击时左手贴合斧柄，动作结束后回到单手姿态', () => {
    for (const action of ['chop', 'attack'] as const) {
      const player = new Player(0, 0)
      const clip = getClip(action)
      const dt = 1 / 120
      player.playAction(action)
      for (let step = 0; step < Math.round((clip.duration * 0.5) / dt); step += 1) player.update(dt, false)
      expect(gripDistance(player)).toBeLessThan(0.05)
      for (let step = 0; step < 80; step += 1) player.update(dt, false)
      expect(gripDistance(player)).toBeGreaterThan(0.2)
    }
  })

  it('挖矿、挖掘、采集时左手不握斧柄', () => {
    for (const action of ['mine', 'dig', 'pluck'] as const) {
      const player = new Player(0, 0)
      player.playAction(action)
      for (let step = 0; step < 40; step += 1) player.update(1 / 120, false)
      expect(gripDistance(player)).toBeGreaterThan(0.2)
    }
  })
})

describe('帧率无关阻尼', () => {
  function simulate(fps: number, seconds: number, rate: number): number {
    let value = 0
    const dt = 1 / fps
    for (let i = 0; i < Math.round(seconds * fps); i += 1) value = damp(value, 1, rate, dt)
    return value
  }

  it('60fps 与 144fps 收敛一致', () => {
    expect(Math.abs(simulate(60, 0.5, 18) - simulate(144, 0.5, 18))).toBeLessThan(0.01)
  })

  it('转身走最短角差', () => {
    expect(angleDelta((170 * Math.PI) / 180, (-170 * Math.PI) / 180)).toBeCloseTo((20 * Math.PI) / 180, 5)
    expect(turnTowards(0, Math.PI * 1.99, 10, 10)).toBeLessThan(0)
  })
})
