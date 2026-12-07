<script setup lang="ts">
import { computed } from 'vue'
import { ITEMS } from '../game/data'
import { useGameStore } from '../stores/game'
import GameIcon from './GameIcon.vue'

const store = useGameStore()
const s = computed(() => store.snapshot)
const selected = computed(() => s.value.inventory[s.value.selected])
const detail = computed(() => (selected.value?.item ? ITEMS[selected.value.item] : null))
const detailIcon = computed(() => detail.value?.icon ?? 'blank')
</script>

<template>
  <section class="panel inventory-panel">
    <button class="icon-btn panel-close" title="关闭" @click="store.inventoryOpen = false">
      <GameIcon name="close" size="14px" />
    </button>
    <h2>背包</h2>
    <p class="panel-note">点击格子选中；数字键 1–5 对应下方快捷栏。</p>
    <div class="inv-grid">
      <div
        v-for="(slot, i) in s.inventory"
        :key="i"
        class="slot"
        :class="{ selected: s.selected === i }"
        @click="store.selectSlot(i)"
      >
        <span class="slot-key">{{ i + 1 }}</span>
        <GameIcon v-if="slot.item" :name="slot.item" size="26px" />
        <span v-if="slot.count > 1" class="slot-count">{{ slot.count }}</span>
      </div>
    </div>
    <div class="inv-detail">
      <template v-if="detail">
        <b><GameIcon :name="detailIcon" size="16px" class="inline-icon" />{{ detail.name }}</b> ×{{ selected?.count ?? 0 }}<br />
        {{ detail.desc }}
        <template v-if="detail.food"> · 饥饿 +{{ detail.food.hunger }}</template>
      </template>
      <template v-else>空格子：去采集一些资源吧。</template>
    </div>
    <div class="dialog-actions">
      <button class="btn primary" :disabled="!detail" @click="store.useSelected()">食用 / 使用</button>
      <button class="btn" @click="store.game?.cook()">靠近火堆烹饪浆果</button>
    </div>
  </section>
</template>
