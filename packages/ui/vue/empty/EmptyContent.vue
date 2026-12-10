<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { emptyContentClassName } from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="empty-content" :class="cn(emptyContentClassName, props.class)">
    <slot />
  </div>
</template>
