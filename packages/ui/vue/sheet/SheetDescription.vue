<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
import { sheetDescriptionClassName } from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SheetPrimitive.Description
    data-slot="sheet-description"
    :class="cn(sheetDescriptionClassName, props.class)"
  >
    <slot />
  </SheetPrimitive.Description>
</template>
