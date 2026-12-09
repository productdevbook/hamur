<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
import { alertDialogContentClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'
import AlertDialogOverlay from './AlertDialogOverlay.vue'
import AlertDialogPortal from './AlertDialogPortal.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'default' | 'sm' }>(),
  { size: 'default' },
)
</script>

<template>
  <AlertDialogPortal>
    <AlertDialogOverlay />
    <AlertDialogPrimitive.Popup
      v-slot="slotProps"
      data-slot="alert-dialog-content"
      :data-size="size"
      v-bind="$attrs"
      :class="cn(alertDialogContentClassName, props.class)"
    >
      <slot v-bind="slotProps" />
    </AlertDialogPrimitive.Popup>
  </AlertDialogPortal>
</template>
