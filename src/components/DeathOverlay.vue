<script setup lang="ts">
import { useGameStore } from '../stores/game'

const store = useGameStore()
</script>

<template>
  <div class="center-overlay">
    <div class="dialog">
      <h1>你死去了</h1>
      <p>
        荒野无情。你坚持了 <b>{{ store.snapshot.day }}</b> 天。<br />
        记住这次教训，下次记得在天黑前点燃营火。
      </p>
      <div class="dialog-actions">
        <button class="btn primary" @click="store.reset()">重新开始</button>
      </div>
    </div>
  </div>
</template>
