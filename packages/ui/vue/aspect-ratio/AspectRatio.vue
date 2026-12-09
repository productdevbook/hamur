<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; ratio: number }>()
</script>

<template>
  <div
    data-slot="aspect-ratio"
    :style="{ '--ratio': ratio }"
    :class="cn(aspectRatioClassName, props.class)"
  >
    <slot />
  </div>
</template>
