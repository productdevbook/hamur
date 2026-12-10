<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import type { ToastObject } from '@hamur/ui-vue/toast'
import { toastClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

// `toast` (an object of `useToastManager().toasts`) is declared, as Base UI requires it and Vue's
// types reject a required prop left to the attributes, and passed on; `swipeDirection` falls
// through to the Base UI root.
const props = defineProps<{ class?: HTMLAttributes['class']; toast: ToastObject }>()
</script>

<template>
  <ToastPrimitive.Root
    data-slot="toast"
    :toast="props.toast"
    :class="cn(toastClassName, props.class)"
  >
    <slot />
  </ToastPrimitive.Root>
</template>
