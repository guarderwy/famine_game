export type WeatherType =
  | 'clear'
  | 'rain_light'
  | 'rain_heavy'
  | 'thunderstorm'
  | 'hail'
  | 'snow_light'
  | 'snow_heavy'
  | 'fireflies'

export type ItemId =
  | 'twig'
  | 'grass'
  | 'rock'
  | 'flint'
  | 'gold'
  | 'log'
  | 'berry'
  | 'berry_cooked'
  | 'monster_meat'
  | 'silk'
  | 'axe'
  | 'pickaxe'
  | 'torch'
  | 'campfire'
  | 'firepit'
  | 'science_machine'
  | 'alchemy_engine'
  | 'crockpot'
  | 'icebox'
  | 'shovel'
  | 'winter_coat'
  | 'sapling'
  | 'grass_tuft'
  | 'stew'
  | 'rot'
  | 'pig_skin'
  | 'hound_tooth'

export interface FoodEffect {
  hunger: number
  health?: number
  sanity?: number
}

export interface ItemDef {
  id: ItemId
  name: string
  icon: string
  color: number
  desc: string
  stackable: boolean
  shelfLife?: number
  food?: FoodEffect
  tool?: 'axe' | 'pickaxe' | 'shovel'
  placeable?: boolean
  fuel?: number
}

export interface Slot {
  item: ItemId | null
  count: number
  age?: number
}

export interface Recipe {
  id: ItemId
  name: string
  icon: string
  desc: string
  ingredients: Partial<Record<ItemId, number>>
  tier: number
  placeable: boolean
}

export interface Stats {
  health: number
  hunger: number
  sanity: number
}

export interface ToastMsg {
  id: number
  text: string
  kind: 'info' | 'good' | 'bad'
}

export interface HudSnapshot {
  stats: Stats
  day: number
  clock: number
  phase: string
  phaseIcon: string
  season: string
  seasonIcon: string
  seasonDay: number
  warmth: number
  weather: WeatherType
  weatherName: string
  weatherIcon: string
  inventory: Slot[]
  selected: number
  techTier: number
  alive: boolean
  paused: boolean
  dark: boolean
  placement: ItemId | null
  toasts: ToastMsg[]
  nearbyFire: boolean
  enemies: number
}

export interface GameBridge {
  snapshot: HudSnapshot
  craftOpen: boolean
  inventoryOpen: boolean
  pauseOpen: boolean
  muted: boolean
}

export interface ResourceState {
  alive: boolean
  hp: number
  respawn: number
}

export interface SaveData {
  version: number
  seed: number
  day: number
  clock: number
  player: {
    x: number
    z: number
    stats: Stats
    inventory: Slot[]
    selected: number
    warmth?: number
    torchEquipped?: boolean
  }
  resources: ResourceState[]
  structures: { type: ItemId; x: number; z: number; fuel: number }[]
  techTier: number
}
