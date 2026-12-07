import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { Game } from '../game/game'
import type { HudSnapshot, ItemId } from '../game/types'

function emptySnapshot(): HudSnapshot {
  return {
    stats: { health: 100, hunger: 100, sanity: 100 },
    day: 1,
    clock: 0.25,
    phase: '白昼',
    phaseIcon: 'sun',
    season: '春',
    seasonIcon: 'spring',
    seasonDay: 1,
    warmth: 100,
    weather: 'clear',
    weatherName: '晴天',
    weatherIcon: 'clear',
    inventory: Array.from({ length: 12 }, () => ({ item: null, count: 0 })),
    selected: 0,
    techTier: 0,
    alive: true,
    paused: false,
    dark: false,
    placement: null,
    toasts: [],
    nearbyFire: false,
    enemies: 0,
  }
}

export const useGameStore = defineStore('game', () => {
  const snapshot = ref<HudSnapshot>(emptySnapshot())
  const craftOpen = ref(false)
  const inventoryOpen = ref(false)
  const pauseOpen = ref(false)
  const muted = ref(false)
  const game = shallowRef<Game | null>(null)

  function craft(id: ItemId): void {
    game.value?.craft(id)
  }

  function selectSlot(index: number): void {
    game.value?.selectSlot(index)
  }

  function useSelected(): void {
    game.value?.useSelectedItem()
  }

  function addFuel(): void {
    game.value?.addFuel()
  }

  function attack(): void {
    game.value?.attackNearest()
  }

  function save(): void {
    game.value?.save()
  }

  function reset(): void {
    game.value?.reset()
  }

  function closePanels(): void {
    craftOpen.value = false
    inventoryOpen.value = false
  }

  return {
    snapshot,
    craftOpen,
    inventoryOpen,
    pauseOpen,
    muted,
    game,
    craft,
    selectSlot,
    useSelected,
    addFuel,
    attack,
    save,
    reset,
    closePanels,
  }
})
