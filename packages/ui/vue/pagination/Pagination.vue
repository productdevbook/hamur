<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { paginationClassName } from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <nav
    role="navigation"
    aria-label="pagination"
    data-slot="pagination"
    :class="cn(paginationClassName, props.class)"
  >
    <slot />
  </nav>
</template>
