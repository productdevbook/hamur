<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import { toastTitleClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToastPrimitive.Title data-slot="toast-title" :class="cn(toastTitleClassName, props.class)">
    <slot />
  </ToastPrimitive.Title>
</template>
