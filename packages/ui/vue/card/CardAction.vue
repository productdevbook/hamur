<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardActionClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="card-action" :class="cn(cardActionClassName, props.class)">
    <slot />
  </div>
</template>
