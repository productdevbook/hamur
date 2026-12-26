<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadJumpToEndClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'default', size: 'sm' },
)
</script>

<template>
  <MessageThreadPrimitive.JumpToEnd
    data-slot="message-thread-jump-to-end"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        messageThreadJumpToEndClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.JumpToEnd>
</template>
