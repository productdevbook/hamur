<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardTitleClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="card-title" :class="cn(cardTitleClassName, props.class)">
    <slot />
  </div>
</template>
