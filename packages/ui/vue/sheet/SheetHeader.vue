<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sheetHeaderClassName } from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="sheet-header" :class="cn(sheetHeaderClassName, props.class)">
    <slot />
  </div>
</template>
