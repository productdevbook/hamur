<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableRowClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <tr data-slot="table-row" :class="cn(tableRowClassName, props.class)">
    <slot />
  </tr>
</template>
