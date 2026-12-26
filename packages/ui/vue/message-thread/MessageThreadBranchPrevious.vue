<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadBranchPreviousClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'xs' },
)
</script>

<template>
  <MessageThreadPrimitive.BranchPrevious
    data-slot="message-thread-branch-previous"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        messageThreadBranchPreviousClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.BranchPrevious>
</template>
