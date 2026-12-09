<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { paginationContentClassName } from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ul data-slot="pagination-content" :class="cn(paginationContentClassName, props.class)">
    <slot />
  </ul>
</template>
