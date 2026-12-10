<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableCellClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <td data-slot="table-cell" :class="cn(tableCellClassName, props.class)">
    <slot />
  </td>
</template>
