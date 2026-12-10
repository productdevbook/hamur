<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import type { useRender } from '@hamur/ui-vue/use-render'
import { toastActionClassName } from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

// Without a slot, the Base UI part shows the toast's `actionProps.children`, and renders nothing
// when the toast has no action.
const props = defineProps<{
  class?: HTMLAttributes['class']
  render?: useRender.RenderProp<unknown>
}>()

const button = h(Button, { variant: 'outline', size: 'sm' })
</script>

<template>
  <ToastPrimitive.Action
    data-slot="toast-action"
    :render="props.render ?? button"
    :class="cn(toastActionClassName, props.class)"
  >
    <slot />
  </ToastPrimitive.Action>
</template>
