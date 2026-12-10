<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'default' | 'sm' }>(),
  { size: 'default' },
)
</script>

<template>
  <div data-slot="card" :data-size="size" :class="cn(cardClassName, props.class)">
    <slot />
  </div>
</template>
