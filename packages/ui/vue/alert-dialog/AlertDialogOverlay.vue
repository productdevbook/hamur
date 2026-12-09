<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-vue/alert-dialog'
import { alertDialogOverlayClassName } from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AlertDialogPrimitive.Backdrop
    data-slot="alert-dialog-overlay"
    :class="cn(alertDialogOverlayClassName, props.class)"
  >
    <slot />
  </AlertDialogPrimitive.Backdrop>
</template>
