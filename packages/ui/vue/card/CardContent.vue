<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardContentClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="card-content" :class="cn(cardContentClassName, props.class)">
    <slot />
  </div>
</template>
