<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { emptyHeaderClassName } from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="empty-header" :class="cn(emptyHeaderClassName, props.class)">
    <slot />
  </div>
</template>
