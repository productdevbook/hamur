<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import { toastArrowClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToastPrimitive.Arrow data-slot="toast-arrow" :class="cn(toastArrowClassName, props.class)"
  >
    <slot />
  </ToastPrimitive.Arrow>
</template>
