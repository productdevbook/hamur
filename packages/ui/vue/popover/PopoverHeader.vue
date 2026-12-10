<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { popoverHeaderClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="popover-header" :class="cn(popoverHeaderClassName, props.class)">
    <slot />
  </div>
</template>
