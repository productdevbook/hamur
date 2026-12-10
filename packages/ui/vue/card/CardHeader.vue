<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardHeaderClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="card-header" :class="cn(cardHeaderClassName, props.class)">
    <slot />
  </div>
</template>
