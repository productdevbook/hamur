<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableHeaderClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <thead data-slot="table-header" :class="cn(tableHeaderClassName, props.class)">
    <slot />
  </thead>
</template>
