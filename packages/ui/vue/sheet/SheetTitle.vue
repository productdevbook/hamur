<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
import { sheetTitleClassName } from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SheetPrimitive.Title data-slot="sheet-title" :class="cn(sheetTitleClassName, props.class)">
    <slot />
  </SheetPrimitive.Title>
</template>
