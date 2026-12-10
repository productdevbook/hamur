<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import type { useRender } from '@hamur/ui-vue/use-render'
import { toastCloseClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  render?: useRender.RenderProp<unknown>
}>()

const button = h(Button, { variant: 'ghost', size: 'icon-sm' })
</script>

<template>
  <ToastPrimitive.Close
    data-slot="toast-close"
    aria-label="Close toast"
    :render="props.render ?? button"
    :class="cn(toastCloseClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </slot>
  </ToastPrimitive.Close>
</template>
