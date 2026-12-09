<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sheetFooterClassName } from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="sheet-footer" :class="cn(sheetFooterClassName, props.class)">
    <slot />
  </div>
</template>
