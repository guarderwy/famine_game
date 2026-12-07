<script setup lang="ts">
import { computed } from 'vue'
import { ITEMS } from '../game/data'
import { useGameStore } from '../stores/game'
import GameIcon from './GameIcon.vue'

const store = useGameStore()
const s = computed(() => store.snapshot)

const stats = computed(() => {
  const rows = [
    { key: 'health', icon: 'health', name: '生命', value: s.value.stats.health },
    { key: 'hunger', icon: 'hunger', name: '饥饿', value: s.value.stats.hunger },
    { key: 'sanity', icon: 'sanity', name: '理智', value: s.value.stats.sanity },
  ]
  if (s.value.season === '冬') rows.push({ key: 'warmth', icon: 'warmth', name: '保暖', value: s.value.warmth })
  return rows
})

const timeLabel = computed(() => {
  const total = Math.floor(s.value.clock * 24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
})

const hotbar = computed(() => s.value.inventory.slice(0, 5))

function itemName(item: string | null): string {
  return item ? ITEMS[item as keyof typeof ITEMS].name : ''
}
</script>

<template>
  <div class="hud-top">
    <div class="clock">
      <span class="clock-day">第 {{ s.day }} 天 · {{ s.season }}季 {{ s.seasonDay }} · {{ timeLabel }}</span>
      <span class="clock-phase"><GameIcon :name="s.seasonIcon" size="14px" /> <GameIcon :name="s.phaseIcon" size="15px" /> {{ s.phase }}</span>
      <span class="clock-weather"><GameIcon :name="s.weatherIcon" size="13px" /> {{ s.weatherName }}</span>
    </div>

    <div class="stat-group">
      <div v-for="stat in stats" :key="stat.key" class="stat-row">
        <span class="stat-icon"><GameIcon :name="stat.icon" size="15px" /></span>
        <div class="stat-track">
          <div class="stat-fill" :class="stat.key" :style="{ width: `${Math.max(0, stat.value)}%` }"></div>
        </div>
        <span class="stat-num">{{ Math.round(stat.value) }}</span>
      </div>
    </div>

    <div class="top-actions">
      <button class="icon-btn" :class="{ active: store.craftOpen }" title="制作 (C)" @click="store.craftOpen = !store.craftOpen; store.inventoryOpen = false">
        <GameIcon name="craft" size="17px" />
      </button>
      <button class="icon-btn" :class="{ active: store.inventoryOpen }" title="背包 (Tab)" @click="store.inventoryOpen = !store.inventoryOpen; store.craftOpen = false">
        <GameIcon name="inventory" size="17px" />
      </button>
      <button class="icon-btn" title="暂停 (Esc)" @click="store.pauseOpen = true">
        <GameIcon name="pause" size="15px" />
      </button>
    </div>
  </div>

  <div v-if="s.placement" class="placement-bar">
    正在放置 <b>{{ ITEMS[s.placement].name }}</b> · 左键放置 · 右键取消
  </div>

  <div class="hud-bottom">
    <div class="hint">WASD 移动 · 点击采集/战斗 · 空格攻击 · E 食用 · R 添柴 · F 烹饪 · C 制作 · Tab 背包 · 滚轮缩放</div>
    <div class="hotbar">
      <div
        v-for="(slot, i) in hotbar"
        :key="i"
        class="slot"
        :class="{ selected: s.selected === i }"
        :title="itemName(slot.item)"
        @click="store.selectSlot(i)"
      >
        <span class="slot-key">{{ i + 1 }}</span>
        <GameIcon v-if="slot.item" :name="slot.item" size="30px" />
        <span v-if="slot.count > 1" class="slot-count">{{ slot.count }}</span>
        <span v-if="slot.item && s.selected === i" class="slot-name">{{ itemName(slot.item) }}</span>
      </div>
    </div>
  </div>
</template>
