<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import { toastViewportClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToastPrimitive.Viewport
    data-slot="toast-viewport"
    :class="cn(toastViewportClassName, props.class)"
  >
    <slot />
  </ToastPrimitive.Viewport>
</template>
