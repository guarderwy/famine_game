import type { ItemDef, ItemId, Recipe, WeatherType } from './types'

export const DAY_LENGTH = 240
export const WORLD_SIZE = 112
export const HOTBAR_SIZE = 5
export const INVENTORY_SIZE = 12
export const SAVE_KEY = 'famine_game_save_v1'

export const ITEMS: Record<ItemId, ItemDef> = {
  twig: { id: 'twig', name: '树枝', icon: 'twig', color: 0x8a6a3f, desc: '制作工具的基础材料。', stackable: true },
  grass: { id: 'grass', name: '草', icon: 'grass', color: 0x9dbb52, desc: '纤维材料，也能当燃料。', stackable: true },
  rock: { id: 'rock', name: '岩石', icon: 'rock', color: 0x8d8b86, desc: '坚硬的石头。', stackable: true },
  flint: { id: 'flint', name: '燧石', icon: 'flint', color: 0x4c5a66, desc: '锋利的石片，制作工具必需。', stackable: true },
  gold: { id: 'gold', name: '金块', icon: 'gold', color: 0xd7ae3c, desc: '稀有的金属，可解锁高级科技。', stackable: true },
  log: { id: 'log', name: '木头', icon: 'log', color: 0x7a5230, desc: '燃料与建造材料。', stackable: true, fuel: 45 },
  berry: { id: 'berry', name: '浆果', icon: 'berry', color: 0x5a4b9c, desc: '生吃恢复少量饥饿。', stackable: true, shelfLife: 2, food: { hunger: 9, sanity: 1 } },
  berry_cooked: { id: 'berry_cooked', name: '烤浆果', icon: 'berry_cooked', color: 0xb4632c, desc: '在营火旁烹饪，恢复更多饥饿。', stackable: true, shelfLife: 3, food: { hunger: 22, health: 2, sanity: 3 } },
  monster_meat: { id: 'monster_meat', name: '怪物肉', icon: 'monster_meat', color: 0x9c4b56, desc: '能充饥，但会损失理智与生命。', stackable: true, shelfLife: 4, food: { hunger: 18, health: -3, sanity: -8 } },
  silk: { id: 'silk', name: '蛛丝', icon: 'silk', color: 0xd8d3c2, desc: '从蜘蛛身上获得的纤维。', stackable: true },
  axe: { id: 'axe', name: '斧头', icon: 'axe', color: 0xa98b5b, desc: '砍树效率更高。', stackable: false, tool: 'axe' },
  pickaxe: { id: 'pickaxe', name: '镐子', icon: 'pickaxe', color: 0x999a9c, desc: '挖矿效率更高。', stackable: false, tool: 'pickaxe' },
  torch: { id: 'torch', name: '火把', icon: 'torch', color: 0xc9903c, desc: '手持时照亮周围，减缓黑暗侵蚀。', stackable: false },
  campfire: { id: 'campfire', name: '营火', icon: 'campfire', color: 0xe07b39, desc: '放置后可取暖、烹饪、恢复理智。', stackable: false, placeable: true, fuel: 110 },
  firepit: { id: 'firepit', name: '石火坑', icon: 'firepit', color: 0xf0a64a, desc: '更持久的火源，需要科学机器解锁。', stackable: false, placeable: true, fuel: 260 },
  science_machine: { id: 'science_machine', name: '科学机器', icon: 'science_machine', color: 0x8a8f94, desc: '放置后解锁一级科技。', stackable: false, placeable: true },
  alchemy_engine: { id: 'alchemy_engine', name: '炼金引擎', icon: 'alchemy_engine', color: 0xb08b5a, desc: '解锁二级科技。', stackable: false, placeable: true },
  crockpot: { id: 'crockpot', name: '烹饪锅', icon: 'crockpot', color: 0xa5674a, desc: '可将浆果与怪物肉炖成炖肉。', stackable: false, placeable: true },
  icebox: { id: 'icebox', name: '冰箱', icon: 'icebox', color: 0x9fc4d8, desc: '靠近时食物不会腐坏。', stackable: false, placeable: true },
  shovel: { id: 'shovel', name: '铲子', icon: 'shovel', color: 0x9a8a6a, desc: '挖起浆果丛与草丛以便移植。', stackable: false, tool: 'shovel' },
  winter_coat: { id: 'winter_coat', name: '毛皮衣', icon: 'winter_coat', color: 0x8c5a3c, desc: '冬季保暖，减缓体温流失。', stackable: false },
  sapling: { id: 'sapling', name: '树苗', icon: 'sapling', color: 0x5f9a4a, desc: '可移植到地面长成浆果丛。', stackable: false, placeable: true },
  grass_tuft: { id: 'grass_tuft', name: '草根', icon: 'grass_tuft', color: 0x8fae4a, desc: '可移植到地面长成草丛。', stackable: false, placeable: true },
  stew: { id: 'stew', name: '炖肉', icon: 'stew', color: 0x8f4a3a, desc: '烹饪锅制作，恢复大量饥饿与生命。', stackable: true, shelfLife: 4, food: { hunger: 38, health: 8, sanity: 5 } },
  rot: { id: 'rot', name: '腐烂物', icon: 'rot', color: 0x5c5a3a, desc: '难以下咽，聊胜于无。', stackable: true, food: { hunger: 3, sanity: -6 } },
  pig_skin: { id: 'pig_skin', name: '猪皮', icon: 'pig_skin', color: 0xc79c7c, desc: '制作保暖衣的材料。', stackable: true },
  hound_tooth: { id: 'hound_tooth', name: '猎犬牙', icon: 'hound_tooth', color: 0xe2dcc8, desc: '危险的战利品。', stackable: true },
}

export const RECIPES: Recipe[] = [
  { id: 'axe', name: '斧头', icon: 'axe', desc: '砍树伤害 2 → 更高产出', ingredients: { twig: 1, flint: 1 }, tier: 0, placeable: false },
  { id: 'pickaxe', name: '镐子', icon: 'pickaxe', desc: '挖矿伤害 3', ingredients: { twig: 1, flint: 2, rock: 1 }, tier: 0, placeable: false },
  { id: 'torch', name: '火把', icon: 'torch', desc: '手持照明，驱散黑暗', ingredients: { twig: 1, grass: 2 }, tier: 0, placeable: false },
  { id: 'campfire', name: '营火', icon: 'campfire', desc: '燃料约 110 秒，可添柴', ingredients: { log: 3, grass: 2 }, tier: 0, placeable: true },
  { id: 'science_machine', name: '科学机器', icon: 'science_machine', desc: '解锁一级科技', ingredients: { log: 3, rock: 2, gold: 1 }, tier: 0, placeable: true },
  { id: 'firepit', name: '石火坑', icon: 'firepit', desc: '燃料约 260 秒，光照更强', ingredients: { rock: 3, log: 2, gold: 2 }, tier: 1, placeable: true },
  { id: 'shovel', name: '铲子', icon: 'shovel', desc: '挖起浆果丛与草丛', ingredients: { twig: 2, flint: 2, rock: 1 }, tier: 1, placeable: false },
  { id: 'winter_coat', name: '毛皮衣', icon: 'winter_coat', desc: '冬季手持保暖', ingredients: { pig_skin: 2, grass: 3 }, tier: 1, placeable: false },
  { id: 'crockpot', name: '烹饪锅', icon: 'crockpot', desc: '炖肉：浆果+怪物肉', ingredients: { rock: 4, log: 2, gold: 1 }, tier: 1, placeable: true },
  { id: 'alchemy_engine', name: '炼金引擎', icon: 'alchemy_engine', desc: '解锁二级科技', ingredients: { log: 4, rock: 4, gold: 3 }, tier: 1, placeable: true },
  { id: 'icebox', name: '冰箱', icon: 'icebox', desc: '延缓食物腐坏', ingredients: { rock: 4, gold: 2, silk: 2 }, tier: 2, placeable: true },
  { id: 'sapling', name: '种植树苗', icon: 'sapling', desc: '把树苗种成浆果丛', ingredients: { sapling: 1 }, tier: 0, placeable: true },
  { id: 'grass_tuft', name: '种植草根', icon: 'grass_tuft', desc: '把草根种成草丛', ingredients: { grass_tuft: 1 }, tier: 0, placeable: true },
]

export const PHASES = [
  { until: 0.2, name: '黎明', icon: 'dawn', sun: 0.45, ambient: 0.55, sky: 0xd9a06a },
  { until: 0.52, name: '白昼', icon: 'sun', sun: 1.05, ambient: 0.85, sky: 0x9fc4d8 },
  { until: 0.63, name: '黄昏', icon: 'dusk', sun: 0.5, ambient: 0.5, sky: 0xd07a4e },
  { until: 1.01, name: '夜晚', icon: 'moon', sun: 0.08, ambient: 0.18, sky: 0x101426 },
] as const

export const DAYS_PER_SEASON = 4

export const SEASONS = [
  { name: '春', icon: 'spring', color: 0x8fbf63 },
  { name: '夏', icon: 'summer', color: 0xd9b45a },
  { name: '秋', icon: 'autumn', color: 0xc07a45 },
  { name: '冬', icon: 'winter', color: 0x9fc4d8 },
] as const

export interface WeatherDef {
  name: string
  icon: string
  duration: [number, number]
  particle: 'rain' | 'snow' | 'hail' | 'fireflies' | null
  intensity: number
  sky: number
  ground: number
  tint: number
}

export const WEATHERS: Record<WeatherType, WeatherDef> = {
  clear: { name: '晴天', icon: 'clear', duration: [70, 140], particle: null, intensity: 0, sky: 0x9fc4d8, ground: 0, tint: 0 },
  rain_light: { name: '小雨', icon: 'rain_light', duration: [45, 95], particle: 'rain', intensity: 0.5, sky: 0x6f7b86, ground: 0x53663a, tint: 0.35 },
  rain_heavy: { name: '大雨', icon: 'rain_heavy', duration: [40, 80], particle: 'rain', intensity: 1, sky: 0x4a5865, ground: 0x425439, tint: 0.55 },
  thunderstorm: { name: '雷暴', icon: 'thunderstorm', duration: [35, 70], particle: 'rain', intensity: 1.3, sky: 0x2d3446, ground: 0x35443a, tint: 0.7 },
  hail: { name: '冰雹', icon: 'hail', duration: [25, 55], particle: 'hail', intensity: 1, sky: 0x707d86, ground: 0xb6c0b8, tint: 0.5 },
  snow_light: { name: '小雪', icon: 'snow_light', duration: [50, 110], particle: 'snow', intensity: 0.5, sky: 0xc3d1da, ground: 0xcbd7d3, tint: 0.5 },
  snow_heavy: { name: '大雪', icon: 'snow_heavy', duration: [40, 90], particle: 'snow', intensity: 1.2, sky: 0xdce7ec, ground: 0xe6eeeb, tint: 0.75 },
  fireflies: { name: '萤火虫', icon: 'fireflies', duration: [45, 90], particle: 'fireflies', intensity: 1, sky: 0x1c2340, ground: 0x4a5a3c, tint: 0.25 },
}

export const LIGHT_KEYFRAMES = [
  { t: 0.0, sun: 0.12, ambient: 0.2, sky: 0x14182c },
  { t: 0.2, sun: 0.45, ambient: 0.55, sky: 0xd9a06a },
  { t: 0.35, sun: 1.2, ambient: 1.0, sky: 0x9fc4d8 },
  { t: 0.52, sun: 1.15, ambient: 0.98, sky: 0xa7c8d9 },
  { t: 0.63, sun: 0.42, ambient: 0.45, sky: 0xd07a4e },
  { t: 0.75, sun: 0.1, ambient: 0.2, sky: 0x1a1d33 },
  { t: 1.0, sun: 0.12, ambient: 0.2, sky: 0x14182c },
] as const
