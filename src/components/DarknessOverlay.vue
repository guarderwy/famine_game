<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()
const opacity = computed(() => 0.42 + (100 - store.snapshot.stats.sanity) / 170)
</script>

<template>
  <div v-if="store.snapshot.dark && store.snapshot.alive" class="vignette" :style="{ opacity }"></div>
</template>
