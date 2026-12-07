<script setup lang="ts">
import { computed } from 'vue'
import { ITEMS, RECIPES } from '../game/data'
import type { ItemId, Recipe } from '../game/types'
import { useGameStore } from '../stores/game'
import GameIcon from './GameIcon.vue'

const store = useGameStore()
const s = computed(() => store.snapshot)

function have(id: ItemId): number {
  return s.value.inventory.reduce((sum, slot) => sum + (slot.item === id ? slot.count : 0), 0)
}

function ingredients(recipe: Recipe) {
  return Object.entries(recipe.ingredients).map(([id, need]) => ({
    id: id as ItemId,
    need: need ?? 0,
    have: have(id as ItemId),
  }))
}

function canCraft(recipe: Recipe): boolean {
  return recipe.tier <= s.value.techTier && ingredients(recipe).every((i) => i.have >= i.need)
}
</script>

<template>
  <section class="panel craft-panel">
    <button class="icon-btn panel-close" title="关闭" @click="store.craftOpen = false">
      <GameIcon name="close" size="14px" />
    </button>
    <h2>制作 · 科技 {{ s.techTier }}</h2>
    <p class="panel-note">采集材料后制作工具与建筑；建造科学机器可解锁一级科技。</p>

    <div v-for="recipe in RECIPES" :key="recipe.id" class="recipe" :class="{ locked: recipe.tier > s.techTier }">
      <span class="recipe-icon"><GameIcon :name="recipe.icon" size="27px" /></span>
      <div class="recipe-body">
        <div class="recipe-name">{{ recipe.name }}</div>
        <div class="recipe-cost">
          <template v-for="item in ingredients(recipe)" :key="item.id">
            <span :class="{ lack: item.have < item.need }">{{ ITEMS[item.id].name }} {{ item.have }}/{{ item.need }}</span>&nbsp;
          </template>
        </div>
        <div class="recipe-desc">{{ recipe.tier > s.techTier ? '需要科学机器' : recipe.desc }}</div>
      </div>
      <button class="btn" :disabled="!canCraft(recipe)" @click="store.craft(recipe.id)">制作</button>
    </div>
  </section>
</template>
