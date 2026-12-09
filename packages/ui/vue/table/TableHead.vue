<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableHeadClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <th data-slot="table-head" :class="cn(tableHeadClassName, props.class)">
    <slot />
  </th>
</template>
