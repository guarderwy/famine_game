<script setup lang="ts">
import { ref } from 'vue'
import { useGameStore } from '../stores/game'
import GameIcon from './GameIcon.vue'

const store = useGameStore()
const pad = ref<HTMLElement | null>(null)
const knob = ref({ x: 0, y: 0 })
const active = ref(false)

function move(e: PointerEvent): void {
  if (!active.value || !pad.value) return
  const rect = pad.value.getBoundingClientRect()
  const max = rect.width * 0.36
  let dx = e.clientX - (rect.left + rect.width / 2)
  let dy = e.clientY - (rect.top + rect.height / 2)
  const len = Math.hypot(dx, dy)
  if (len > max) {
    dx = (dx / len) * max
    dy = (dy / len) * max
  }
  knob.value = { x: dx, y: dy }
  store.game?.setVirtualMove(dx / max, dy / max)
}

function start(e: PointerEvent): void {
  active.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  move(e)
}

function end(): void {
  active.value = false
  knob.value = { x: 0, y: 0 }
  store.game?.setVirtualMove(0, 0)
}
</script>

<template>
  <div class="touch-controls">
    <div
      ref="pad"
      class="touch-pad"
      @pointerdown.prevent="start"
      @pointermove.prevent="move"
      @pointerup.prevent="end"
      @pointercancel.prevent="end"
    >
      <div class="touch-knob" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }"></div>
    </div>
    <div class="touch-buttons">
      <button title="攻击/采集" @click="store.attack()"><GameIcon name="axe" size="22px" /></button>
      <button title="食用" @click="store.useSelected()"><GameIcon name="berry" size="22px" /></button>
      <button title="添柴" @click="store.addFuel()"><GameIcon name="campfire" size="22px" /></button>
      <button title="烹饪" @click="store.game?.cook()"><GameIcon name="crockpot" size="22px" /></button>
      <button title="制作" @click="store.craftOpen = !store.craftOpen"><GameIcon name="craft" size="22px" /></button>
      <button title="背包" @click="store.inventoryOpen = !store.inventoryOpen"><GameIcon name="inventory" size="22px" /></button>
    </div>
  </div>
</template>
