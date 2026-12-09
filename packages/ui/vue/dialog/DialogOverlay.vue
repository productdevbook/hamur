<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Dialog as DialogPrimitive } from '@hamur/ui-vue/dialog'
import { dialogOverlayClassName } from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DialogPrimitive.Backdrop
    data-slot="dialog-overlay"
    :class="cn(dialogOverlayClassName, props.class)"
  >
    <slot />
  </DialogPrimitive.Backdrop>
</template>
