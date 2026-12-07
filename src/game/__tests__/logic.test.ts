import { describe, expect, it } from 'vitest'
import { Player } from '../entities'
import { RECIPES } from '../data'
import { clamp, distance2D, lerp, lerpColor, makeRng } from '../utils'

describe('工具函数', () => {
  it('clamp 限制范围', () => {
    expect(clamp(-5, 0, 100)).toBe(0)
    expect(clamp(150, 0, 100)).toBe(100)
    expect(clamp(42, 0, 100)).toBe(42)
  })

  it('lerp 与颜色插值', () => {
    expect(lerp(0, 10, 0.25)).toBe(2.5)
    expect(lerpColor(0x000000, 0xffffff, 0.5)).toBe(0x808080)
  })

  it('随机数种子可复现', () => {
    const a = makeRng(123)
    const b = makeRng(123)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('二维距离正确', () => {
    expect(distance2D(0, 0, 3, 4)).toBe(5)
  })
})

describe('背包与制作', () => {
  it('堆叠物品并正确消耗', () => {
    const p = new Player(0, 0)
    expect(p.addItem('twig', 25)).toBe(0)
    expect(p.countItem('twig')).toBe(25)
    p.consume({ twig: 3 })
    expect(p.countItem('twig')).toBe(22)
  })

  it('相同物品会合并到同一格', () => {
    const p = new Player(0, 0)
    p.inventory[0] = { item: 'grass', count: 7 }
    p.inventory[3] = { item: 'grass', count: 5 }
    p.inventory[6] = { item: 'grass', count: 2 }
    p.normalizeInventory()
    const grassSlots = p.inventory.filter((s) => s.item === 'grass')
    expect(grassSlots).toHaveLength(1)
    expect(grassSlots[0]!.count).toBe(14)
  })

  it('材料判断准确', () => {
    const p = new Player(0, 0)
    expect(p.hasItems({ twig: 1, flint: 1 })).toBe(false)
    p.addItem('twig', 1)
    p.addItem('flint', 1)
    expect(p.hasItems({ twig: 1, flint: 1 })).toBe(true)
  })

  it('火把配方存在且材料可达', () => {
    const torch = RECIPES.find((r) => r.id === 'torch')
    expect(torch).toBeDefined()
    expect(torch?.ingredients).toEqual({ twig: 1, grass: 2 })
    const p = new Player(0, 0)
    p.addItem('twig', 1)
    p.addItem('grass', 2)
    expect(p.hasItems(torch!.ingredients)).toBe(true)
  })

  it('火把装备后不依赖当前选中格', () => {
    const p = new Player(0, 0)
    expect(p.hasTorch()).toBe(false)
    p.addItem('torch', 1)
    p.equipTorch()
    p.inventory[1] = { item: 'log', count: 1 }
    p.selectSlot(1)
    expect(p.hasTorch()).toBe(true)
  })

  it('食物会腐坏，冰箱保护时跳过', () => {
    const p = new Player(0, 0)
    p.addItem('berry', 3)
    p.inventory[0]!.age = 1
    p.ageFood(false)
    expect(p.inventory[0]!.item).toBe('rot')

    const q = new Player(0, 0)
    q.addItem('berry', 3)
    q.inventory[0]!.age = 1
    q.ageFood(true)
    expect(q.inventory[0]!.item).toBe('berry')
    expect(q.inventory[0]!.age).toBe(1)
  })
})
