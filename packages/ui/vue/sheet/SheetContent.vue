<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
import {
  sheetCloseLabelClassName,
  sheetContentClassName,
  sheetContentCloseClassName,
  sheetOverlayClassName,
} from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    side?: 'top' | 'right' | 'bottom' | 'left'
    showCloseButton?: boolean
  }>(),
  { side: 'right', showCloseButton: true },
)

const closeButton = h(Button, {
  variant: 'ghost',
  class: sheetContentCloseClassName,
  size: 'icon-sm',
})
</script>

<template>
  <!-- React's SheetPortal and SheetOverlay, which base-vega does not export. -->
  <SheetPrimitive.Portal data-slot="sheet-portal">
    <SheetPrimitive.Backdrop data-slot="sheet-overlay" :class="cn(sheetOverlayClassName)" />
    <SheetPrimitive.Popup
      v-slot="slotProps"
      data-slot="sheet-content"
      :data-side="side"
      v-bind="$attrs"
      :class="cn(sheetContentClassName, props.class)"
    >
      <slot v-bind="slotProps" />
      <SheetPrimitive.Close v-if="showCloseButton" data-slot="sheet-close" :render="closeButton">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
        <span :class="sheetCloseLabelClassName">Close</span>
      </SheetPrimitive.Close>
    </SheetPrimitive.Popup>
  </SheetPrimitive.Portal>
</template>
