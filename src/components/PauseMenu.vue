<script setup lang="ts">
import { ref } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()
const confirmReset = ref(false)
</script>

<template>
  <div class="center-overlay">
    <div class="dialog">
      <h1>暂停</h1>
      <p>世界已静止。进度会自动保存在浏览器本地。</p>
      <div class="dialog-actions">
        <button class="btn primary" @click="store.pauseOpen = false">继续游戏</button>
        <button class="btn" @click="store.save()">保存</button>
        <button class="btn" @click="store.muted = !store.muted">音效 {{ store.muted ? '关' : '开' }}</button>
      </div>
      <div class="dialog-actions" style="margin-top: 10px">
        <button class="btn danger" @click="confirmReset ? store.reset() : (confirmReset = true)">
          {{ confirmReset ? '确认删除存档并重新开始' : '重新开始' }}
        </button>
      </div>
    </div>
  </div>
</template>
