<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableFooterClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <tfoot data-slot="table-footer" :class="cn(tableFooterClassName, props.class)">
    <slot />
  </tfoot>
</template>
