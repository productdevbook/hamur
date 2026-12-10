<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableBodyClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <tbody data-slot="table-body" :class="cn(tableBodyClassName, props.class)">
    <slot />
  </tbody>
</template>
