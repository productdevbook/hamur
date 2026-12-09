<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
import {
  dialogCloseLabelClassName,
  dialogContentClassName,
  dialogContentCloseClassName,
} from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'
import DialogOverlay from './DialogOverlay.vue'
import DialogPortal from './DialogPortal.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; showCloseButton?: boolean }>(),
  { showCloseButton: true },
)

const closeButton = h(Button, {
  variant: 'ghost',
  class: dialogContentCloseClassName,
  size: 'icon-sm',
})
</script>

<template>
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Popup
      v-slot="slotProps"
      data-slot="dialog-content"
      v-bind="$attrs"
      :class="cn(dialogContentClassName, props.class)"
    >
      <slot v-bind="slotProps" />
      <DialogPrimitive.Close v-if="showCloseButton" data-slot="dialog-close" :render="closeButton">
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
        <span :class="dialogCloseLabelClassName">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Popup>
  </DialogPortal>
</template>
