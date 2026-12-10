<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cardFooterClassName } from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="card-footer" :class="cn(cardFooterClassName, props.class)">
    <slot />
  </div>
</template>
