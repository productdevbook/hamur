<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardDescriptionClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="card-description" :class="cn(cardDescriptionClassName, props.class)">
    <slot />
  </div>
</template>
