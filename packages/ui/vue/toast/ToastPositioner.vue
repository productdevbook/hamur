<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ToastObject } from '@hamur/ui-vue/toast'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import { toastPositionerClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; toast: ToastObject }>()
</script>

<template>
  <ToastPrimitive.Positioner
    :toast="props.toast"
    data-slot="toast-positioner"
    :class="cn(toastPositionerClassName, props.class)"
  >
    <slot />
  </ToastPrimitive.Positioner>
</template>
