<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import { toastContentClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToastPrimitive.Content data-slot="toast-content" :class="cn(toastContentClassName, props.class)">
    <slot />
  </ToastPrimitive.Content>
</template>
