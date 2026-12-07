<script setup lang="ts">
import { useGameStore } from '../stores/game'

const store = useGameStore()
</script>

<template>
  <div class="toast-stack">
    <div v-for="toast in store.snapshot.toasts" :key="toast.id" class="toast" :class="toast.kind">
      {{ toast.text }}
    </div>
  </div>
</template>
