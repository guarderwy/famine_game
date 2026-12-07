<script setup lang="ts">
import { computed } from 'vue'

interface Shape {
  d: string
  fill?: string
  stroke?: string
  sw?: number
}

const SHAPES: Record<string, Shape[]> = {
  twig: [
    { d: 'M5 20 L18 5', stroke: '#8a6a3f', sw: 2.4 },
    { d: 'M10 15 L7 10 M14 10 L18 8', stroke: '#8a6a3f', sw: 1.6 },
    { d: 'M7 10 C4 9 3 6 5 4 C8 5 9 7 7 10 Z', fill: '#7aa34a' },
    { d: 'M18 8 C19 5 22 4 22 7 C20 9 19 9 18 8 Z', fill: '#7aa34a' },
  ],
  grass: [
    { d: 'M12 21 C10 14 7 9 5 6 C11 8 13 14 12 21 Z', fill: '#7fae4a' },
    { d: 'M12 21 C12 13 13 7 16 4 C17 10 15 16 12 21 Z', fill: '#6f9d3e' },
    { d: 'M12 21 C14 15 17 11 20 9 C19 15 16 19 12 21 Z', fill: '#8fbe55' },
  ],
  rock: [
    { d: 'M4 16 L6 8 L13 5 L20 9 L19 17 L11 20 Z', fill: '#8d8b86', stroke: '#5f5d59', sw: 1.2 },
    { d: 'M6 8 L13 5 L15 10 L9 12 Z', fill: '#aaa8a2' },
  ],
  flint: [
    { d: 'M12 3 L19 10 L14 21 L7 15 Z', fill: '#5c6b78', stroke: '#39444e', sw: 1.2 },
    { d: 'M12 3 L14 12 L7 15 Z', fill: '#7d8c99' },
  ],
  gold: [
    { d: 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 Z', fill: '#d7ae3c', stroke: '#a8841f', sw: 1.4 },
    { d: 'M8 8 L11 6 L13 8 L10 10 Z', fill: '#ffe08a' },
  ],
  log: [
    { d: 'M4 8 L18 5 L20 15 L6 18 Z', fill: '#7a5230', stroke: '#53371f', sw: 1.2 },
    { d: 'M18 5 L21 7 L21 15 L20 15 L18 13 Z', fill: '#a06f42' },
    { d: 'M6 10 L7 16 M19 8 L19 13', stroke: '#5a3a21', sw: 1.2 },
  ],
  berry: [
    { d: 'M12 8 C10 3 6 3 6 6 C9 8 11 8 12 8 Z', fill: '#5f9a4a' },
    { d: 'M12 8 L9 12 M12 8 L16 11', stroke: '#4b7a3c', sw: 1.4 },
    { d: 'M8 12 A4 4 0 1 0 8 20 A4 4 0 1 0 8 12 Z', fill: '#5a4b9c' },
    { d: 'M16 11 A4 4 0 1 0 16 19 A4 4 0 1 0 16 11 Z', fill: '#7159b5' },
  ],
  berry_cooked: [
    { d: 'M4 16 Q12 11 20 16 Q19 21 12 21 Q5 21 4 16 Z', fill: '#d9b27a', stroke: '#8a673c', sw: 1.2 },
    { d: 'M8 12 A3 3 0 1 0 8 18 A3 3 0 1 0 8 12 Z', fill: '#8b4a86' },
    { d: 'M15 12 A3 3 0 1 0 15 18 A3 3 0 1 0 15 12 Z', fill: '#b4632c' },
    { d: 'M9 7 C8 5 10 4 9 2 M15 7 C14 5 16 4 15 2', stroke: '#d9d2c2', sw: 1.3 },
  ],
  monster_meat: [
    { d: 'M7 8 C10 4 17 5 19 10 C21 15 16 20 11 18 C6 16 5 12 7 8 Z', fill: '#9c4b56', stroke: '#6e3038', sw: 1.2 },
    { d: 'M6 8 L3 5 M3 5 L2 8 M3 5 L6 6', stroke: '#e8dfcf', sw: 2 },
  ],
  silk: [
    { d: 'M12 12 L12 3 M12 12 L21 7 M12 12 L21 17 M12 12 L12 21 M12 12 L3 17 M12 12 L3 7', stroke: '#d8d3c2', sw: 1.3 },
    { d: 'M8 8 Q12 6 16 8 Q18 12 16 16 Q12 18 8 16 Q6 12 8 8 Z', fill: 'none', stroke: '#b9b2a0', sw: 1.2 },
    { d: 'M12 10 A2 2 0 1 0 12 14 A2 2 0 1 0 12 10 Z', fill: '#d8d3c2' },
  ],
  axe: [
    { d: 'M7 20 L15 7', stroke: '#8a6a3f', sw: 2.6 },
    { d: 'M14 4 L20 5 L19 10 L13 9 Z', fill: '#999a9c', stroke: '#5f6266', sw: 1.2 },
    { d: 'M19 5 L19 10', stroke: '#c9ccd0', sw: 1.2 },
  ],
  pickaxe: [
    { d: 'M10 21 L15 7', stroke: '#8a6a3f', sw: 2.5 },
    { d: 'M5 6 Q12 3 19 6 L18 9 Q12 6 6 9 Z', fill: '#999a9c', stroke: '#5f6266', sw: 1.2 },
  ],
  torch: [
    { d: 'M10 21 L14 10', stroke: '#8a6a3f', sw: 2.6 },
    { d: 'M14 10 C10 7 12 3 15 2 C15 6 19 7 16 11 Z', fill: '#e07b39' },
    { d: 'M14 9 C13 7 14 5 15 4 C16 6 16 8 15 9 Z', fill: '#ffe082' },
  ],
  campfire: [
    { d: 'M4 18 L19 14 M5 14 L20 18', stroke: '#7a5230', sw: 3 },
    { d: 'M12 15 C8 12 10 7 13 5 C13 9 17 10 14 15 Z', fill: '#e07b39' },
    { d: 'M12 14 C11 11 12 9 13 8 C14 10 14 12 13 14 Z', fill: '#ffe082' },
  ],
  firepit: [
    { d: 'M4 19 Q6 16 8 19 Q10 16 12 19 Q14 16 16 19 Q18 16 20 19 Z', fill: '#8d8b86', stroke: '#5f5d59', sw: 1 },
    { d: 'M5 16 L19 13 M5 13 L19 16', stroke: '#7a5230', sw: 2.4 },
    { d: 'M12 16 C8 12 10 6 13 4 C13 9 18 10 14 16 Z', fill: '#f0a64a' },
    { d: 'M12 15 C11 12 12 9 13 8 C14 11 14 13 13 15 Z', fill: '#ffe7a1' },
  ],
  science_machine: [
    { d: 'M4 19 L20 19 L18 15 L6 15 Z', fill: '#7a5230' },
    { d: 'M11 15 L13 15 L13 9 L11 9 Z', fill: '#8d9298' },
    { d: 'M12 4 A3 3 0 1 0 12 10 A3 3 0 1 0 12 4 Z', fill: 'none', stroke: '#8d9298', sw: 2 },
    { d: 'M12 2 L12 4 M12 10 L12 12 M7 7 L9 7 M15 7 L17 7 M16 8 L19 4', stroke: '#8d9298', sw: 1.4 },
  ],
  health: [
    { d: 'M12 20 C5 15 3 10 6 6 C9 3 12 6 12 8 C12 6 15 3 18 6 C21 10 19 15 12 20 Z', fill: '#d9534f' },
  ],
  hunger: [
    { d: 'M6 5 C6 3 8 2 10 3 M14 4 C16 3 18 4 18 6', stroke: '#d9d2c2', sw: 1.3 },
    { d: 'M4 11 Q12 19 20 11 Z', fill: '#d99b3c', stroke: '#a86b21', sw: 1.2 },
    { d: 'M4 11 L20 11', stroke: '#f0c477', sw: 1.4 },
  ],
  sanity: [
    { d: 'M12 12 A1 1 0 1 0 14 12 A3 3 0 1 0 8 12 A6 6 0 1 0 20 12 A9 9 0 1 0 2 12', fill: 'none', stroke: '#a493e8', sw: 1.8 },
  ],
  craft: [
    { d: 'M10 20 L15 11', stroke: '#8a6a3f', sw: 2.5 },
    { d: 'M12 8 L18 5 L20 9 L14 12 Z', fill: '#999a9c', stroke: '#5f6266', sw: 1.2 },
  ],
  inventory: [
    { d: 'M6 9 L18 9 L20 20 L4 20 Z', fill: '#6a5844', stroke: '#3e3427', sw: 1.2 },
    { d: 'M7 9 Q12 4 17 9 Z', fill: '#7d6a50' },
    { d: 'M10 20 L10 14 L14 14 L14 20', fill: 'none', stroke: '#3e3427', sw: 1.2 },
  ],
  pause: [
    { d: 'M7 5 L11 5 L11 19 L7 19 Z', fill: 'currentColor' },
    { d: 'M14 5 L18 5 L18 19 L14 19 Z', fill: 'currentColor' },
  ],
  close: [
    { d: 'M6 6 L18 18 M18 6 L6 18', stroke: 'currentColor', sw: 2.2 },
  ],
  dawn: [
    { d: 'M3 18 L21 18', stroke: '#d9a06a', sw: 1.5 },
    { d: 'M12 17 A5 5 0 0 1 12 7 A5 5 0 0 1 12 17 Z', fill: '#d9a06a' },
    { d: 'M12 2 L12 4 M4 6 L6 8 M20 6 L18 8', stroke: '#d9a06a', sw: 1.3 },
  ],
  sun: [
    { d: 'M12 6 A6 6 0 1 0 12 18 A6 6 0 1 0 12 6 Z', fill: '#f0c477' },
    { d: 'M12 1 L12 4 M12 20 L12 23 M1 12 L4 12 M20 12 L23 12 M4 4 L6 6 M18 18 L20 20 M20 4 L18 6 M6 18 L4 20', stroke: '#f0c477', sw: 1.4 },
  ],
  dusk: [
    { d: 'M3 15 L21 15', stroke: '#d07a4e', sw: 1.5 },
    { d: 'M12 13 A5 5 0 0 0 12 23 A5 5 0 0 0 12 13 Z', fill: '#d07a4e' },
    { d: 'M12 2 L12 4 M4 6 L6 8 M20 6 L18 8', stroke: '#d07a4e', sw: 1.3 },
  ],
  moon: [
    { d: 'M17 3 A9 9 0 1 0 21 18 A8 8 0 0 1 17 3 Z', fill: '#cfd6e8' },
    { d: 'M6 6 L6.5 8 L8.5 8.5 L6.5 9 L6 11 L5.5 9 L3.5 8.5 L5.5 8 Z', fill: '#f4f6ff' },
  ],
  alchemy_engine: [
    { d: 'M4 19 L20 19 L18 15 L6 15 Z', fill: '#7a5230' },
    { d: 'M12 15 L12 8 M8 8 L16 8', stroke: '#b08b5a', sw: 2 },
    { d: 'M9 6 A3 3 0 1 0 15 6 A3 3 0 1 0 9 6 Z', fill: '#c9a25c', stroke: '#8a6a35', sw: 1.2 },
    { d: 'M12 3 L12 1 M18 5 L20 3', stroke: '#e2c275', sw: 1.3 },
  ],
  crockpot: [
    { d: 'M5 11 L19 11 L17 19 L7 19 Z', fill: '#a5674a', stroke: '#6e4230', sw: 1.2 },
    { d: 'M8 8 Q12 5 16 8', fill: 'none', stroke: '#d99b6a', sw: 1.6 },
    { d: 'M4 11 L20 11', stroke: '#c9a06f', sw: 2 },
    { d: 'M10 6 C9 4 11 3 10 1 M14 6 C13 4 15 3 14 1', stroke: '#d9d2c2', sw: 1.2 },
  ],
  icebox: [
    { d: 'M5 5 L19 5 L19 19 L5 19 Z', fill: '#9fc4d8', stroke: '#5f7f92', sw: 1.2 },
    { d: 'M5 11 L19 11', stroke: '#5f7f92', sw: 1.4 },
    { d: 'M9 8 L9 10 M15 8 L15 10', stroke: '#5f7f92', sw: 1.6 },
    { d: 'M11 14 L13 14 L13 17 L11 17 Z', fill: '#e8f4ff' },
  ],
  shovel: [
    { d: 'M10 3 L14 3 L13 16 L11 16 Z', fill: '#9a8a6a', stroke: '#6a5c46', sw: 1.2 },
    { d: 'M9 16 L15 16 L15 20 Q12 22 9 20 Z', fill: '#999a9c', stroke: '#5f6266', sw: 1.2 },
  ],
  winter_coat: [
    { d: 'M8 5 L12 8 L16 5 L20 9 L17 20 L7 20 L4 9 Z', fill: '#8c5a3c', stroke: '#5d3a27', sw: 1.2 },
    { d: 'M12 8 L12 20', stroke: '#5d3a27', sw: 1.2 },
    { d: 'M7 11 L10 13 M17 11 L14 13', stroke: '#c99a72', sw: 1.4 },
  ],
  sapling: [
    { d: 'M12 21 L12 10', stroke: '#6f4a2c', sw: 2 },
    { d: 'M12 12 C8 12 6 9 7 6 C11 7 12 9 12 12 Z', fill: '#5f9a4a' },
    { d: 'M12 15 C16 15 18 12 17 9 C13 10 12 12 12 15 Z', fill: '#7fbb5f' },
  ],
  grass_tuft: [
    { d: 'M12 21 C10 14 7 9 5 6 C11 8 13 14 12 21 Z', fill: '#7fae4a' },
    { d: 'M12 21 C13 14 16 10 19 8 C18 14 15 19 12 21 Z', fill: '#8fbe55' },
    { d: 'M10 21 L14 21', stroke: '#6f4a2c', sw: 2 },
  ],
  stew: [
    { d: 'M4 12 Q12 7 20 12 Q19 20 12 20 Q5 20 4 12 Z', fill: '#8f4a3a', stroke: '#5f3026', sw: 1.2 },
    { d: 'M6 12 Q12 9 18 12', fill: 'none', stroke: '#d99b6a', sw: 1.4 },
    { d: 'M9 6 C8 4 10 3 9 1 M15 6 C14 4 16 3 15 1', stroke: '#d9d2c2', sw: 1.2 },
  ],
  rot: [
    { d: 'M5 9 Q12 6 19 9 Q18 20 12 20 Q6 20 5 9 Z', fill: '#5c5a3a', stroke: '#3f3e28', sw: 1.2 },
    { d: 'M9 12 L10 13 M14 11 L15 12 M11 16 L12 17', stroke: '#9a9a6a', sw: 1.4 },
  ],
  pig_skin: [
    { d: 'M5 10 Q12 5 19 10 L17 19 L7 19 Z', fill: '#c79c7c', stroke: '#8a6a52', sw: 1.2 },
    { d: 'M9 14 L10 15 M14 14 L15 15', stroke: '#7a5a44', sw: 1.4 },
  ],
  hound_tooth: [
    { d: 'M12 3 L17 18 L12 21 L7 18 Z', fill: '#e2dcc8', stroke: '#a9a08a', sw: 1.2 },
    { d: 'M12 3 L12 21', stroke: '#b8af9a', sw: 1 },
  ],
  spring: [
    { d: 'M12 20 L12 10', stroke: '#6f9d3e', sw: 1.6 },
    { d: 'M12 12 C8 12 6 9 7 6 C11 7 12 9 12 12 Z', fill: '#8fbf63' },
    { d: 'M12 15 C16 15 18 12 17 9 C13 10 12 12 12 15 Z', fill: '#a9d07a' },
  ],
  summer: [
    { d: 'M12 7 A5 5 0 1 0 12 17 A5 5 0 1 0 12 7 Z', fill: '#e8bd57' },
    { d: 'M12 2 L12 4 M12 20 L12 22 M2 12 L4 12 M20 12 L22 12 M5 5 L7 7 M17 17 L19 19 M19 5 L17 7 M7 17 L5 19', stroke: '#e8bd57', sw: 1.4 },
  ],
  autumn: [
    { d: 'M12 21 L12 12', stroke: '#8a5a34', sw: 1.6 },
    { d: 'M12 13 C7 13 5 9 6 5 C11 6 12 9 12 13 Z', fill: '#c07a45' },
    { d: 'M6 18 L7 15 M17 18 L18 15 M12 19 L12 16', stroke: '#c07a45', sw: 1.3 },
  ],
  winter: [
    { d: 'M12 3 L12 21 M4 7 L20 17 M20 7 L4 17', stroke: '#a9d8f0', sw: 1.8 },
    { d: 'M12 6 L10 8 M12 6 L14 8 M12 18 L10 16 M12 18 L14 16 M6 10 L5 13 M6 10 L9 10 M18 14 L19 11 M18 14 L15 14', stroke: '#d8f0ff', sw: 1.2 },
  ],
  warmth: [
    { d: 'M10 4 A2 2 0 1 0 14 4 L14 15 A4 4 0 1 1 10 15 Z', fill: 'none', stroke: '#e8a45a', sw: 1.5 },
    { d: 'M12 8 A1.5 1.5 0 1 0 12 17 A1.5 1.5 0 1 0 12 8 Z', fill: '#d9534f' },
  ],
  clear: [
    { d: 'M12 6 A6 6 0 1 0 12 18 A6 6 0 1 0 12 6 Z', fill: '#f0c477' },
    { d: 'M12 1 L12 4 M12 20 L12 23 M1 12 L4 12 M20 12 L23 12 M4 4 L6 6 M18 18 L20 20 M20 4 L18 6 M6 18 L4 20', stroke: '#f0c477', sw: 1.4 },
  ],
  rain_light: [
    { d: 'M6 13 A4 4 0 0 1 6 5 A6 6 0 0 1 18 7 A3 3 0 0 1 18 13 Z', fill: '#aebdca', stroke: '#7d8b98', sw: 1 },
    { d: 'M8 16 L7 19 M13 16 L12 20 M18 16 L17 19', stroke: '#6fa8d0', sw: 1.6 },
  ],
  rain_heavy: [
    { d: 'M6 12 A4 4 0 0 1 6 4 A6 6 0 0 1 18 6 A3 3 0 0 1 18 12 Z', fill: '#7f8f9e', stroke: '#5e6b78', sw: 1 },
    { d: 'M7 15 L5 21 M12 15 L10 22 M17 15 L15 21 M21 15 L19 20', stroke: '#5b9bd0', sw: 2 },
  ],
  thunderstorm: [
    { d: 'M6 11 A4 4 0 0 1 6 3 A6 6 0 0 1 18 5 A3 3 0 0 1 18 11 Z', fill: '#5d6675', stroke: '#3f4652', sw: 1 },
    { d: 'M13 12 L9 17 L13 17 L10 22 L17 15 L13 15 Z', fill: '#e2c275' },
  ],
  hail: [
    { d: 'M6 11 A4 4 0 0 1 6 3 A6 6 0 0 1 18 5 A3 3 0 0 1 18 11 Z', fill: '#8e9ba5', stroke: '#636f78', sw: 1 },
    { d: 'M8 16 A1.5 1.5 0 1 0 8 19 A1.5 1.5 0 1 0 8 16 Z', fill: '#e8f4ff' },
    { d: 'M14 17 A1.5 1.5 0 1 0 14 20 A1.5 1.5 0 1 0 14 17 Z', fill: '#e8f4ff' },
    { d: 'M19 15 A1.5 1.5 0 1 0 19 18 A1.5 1.5 0 1 0 19 15 Z', fill: '#e8f4ff' },
  ],
  snow_light: [
    { d: 'M6 11 A4 4 0 0 1 6 3 A6 6 0 0 1 18 5 A3 3 0 0 1 18 11 Z', fill: '#c6d2dc', stroke: '#96a3ae', sw: 1 },
    { d: 'M8 17 L8 19 M13 17 L13 19 M18 17 L18 19', stroke: '#e8f4ff', sw: 2 },
  ],
  snow_heavy: [
    { d: 'M6 11 A4 4 0 0 1 6 3 A6 6 0 0 1 18 5 A3 3 0 0 1 18 11 Z', fill: '#b6c4d0', stroke: '#84929e', sw: 1 },
    { d: 'M7 16 L7 18 M12 15 L12 17 M17 16 L17 18 M20 18 L20 20 M10 19 L10 21 M15 19 L15 21', stroke: '#f0f8ff', sw: 2 },
  ],
  fireflies: [
    { d: 'M8 12 A2 2 0 1 0 8 16 A2 2 0 1 0 8 12 Z', fill: '#e8d86a' },
    { d: 'M16 7 A2 2 0 1 0 16 11 A2 2 0 1 0 16 7 Z', fill: '#f4e58a' },
    { d: 'M17 17 A2 2 0 1 0 17 21 A2 2 0 1 0 17 17 Z', fill: '#d8c85a' },
    { d: 'M5 7 L6 6 M19 4 L20 3 M4 18 L5 17', stroke: '#8a8a5a', sw: 1 },
  ],
  blank: [
    { d: 'M12 4 A8 8 0 1 0 12 20 A8 8 0 1 0 12 4 Z', fill: 'none', stroke: '#b9aa8d', sw: 1.5 },
    { d: 'M10 9 L14 9 M12 9 L12 16', stroke: '#b9aa8d', sw: 1.5 },
  ],
}

const props = withDefaults(defineProps<{ name: string; size?: string }>(), { size: '1em' })
const shapes = computed(() => SHAPES[props.name] ?? SHAPES.blank!)
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style="display: block; flex: none"
  >
    <path
      v-for="(shape, i) in shapes"
      :key="i"
      :d="shape.d"
      :fill="shape.fill ?? 'none'"
      :stroke="shape.stroke ?? 'none'"
      :stroke-width="shape.sw ?? 1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
