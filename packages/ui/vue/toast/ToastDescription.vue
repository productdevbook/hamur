<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import { toastDescriptionClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToastPrimitive.Description
    data-slot="toast-description"
    :class="cn(toastDescriptionClassName, props.class)"
  >
    <slot />
  </ToastPrimitive.Description>
</template>
