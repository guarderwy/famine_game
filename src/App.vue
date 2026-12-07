<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Game } from './game/game'
import { useGameStore } from './stores/game'
import Hud from './components/Hud.vue'
import CraftPanel from './components/CraftPanel.vue'
import InventoryPanel from './components/InventoryPanel.vue'
import DeathOverlay from './components/DeathOverlay.vue'
import PauseMenu from './components/PauseMenu.vue'
import ToastStack from './components/ToastStack.vue'
import DarknessOverlay from './components/DarknessOverlay.vue'
import TouchControls from './components/TouchControls.vue'

const store = useGameStore()
const container = ref<HTMLDivElement | null>(null)
let game: Game | null = null

onMounted(() => {
  if (!container.value) return
  game = new Game(container.value, store)
  store.game = game
  game.load()
  game.start()
})

onBeforeUnmount(() => {
  game?.dispose()
  store.game = null
})
</script>

<template>
  <main>
    <div ref="container" class="game-root"></div>
    <div class="ui-layer">
      <Hud />
      <ToastStack />
      <DarknessOverlay />
      <TouchControls />
      <CraftPanel v-if="store.craftOpen" />
      <InventoryPanel v-if="store.inventoryOpen" />
      <PauseMenu v-if="store.pauseOpen" />
      <DeathOverlay v-if="!store.snapshot.alive" />
    </div>
  </main>
</template>
