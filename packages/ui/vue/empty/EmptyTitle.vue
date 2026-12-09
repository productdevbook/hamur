<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { emptyTitleClassName } from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="empty-title" :class="cn(emptyTitleClassName, props.class)">
    <slot />
  </div>
</template>
