<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { InlineCompletion as InlineCompletionPrimitive } from '@hamur/ui-vue/inline-completion'
import { inlineCompletionAcceptClassName } from '../../styles/inline-completion.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <InlineCompletionPrimitive.Accept
    data-slot="inline-completion-accept"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        inlineCompletionAcceptClassName,
        props.class,
      )
    "
    ><slot
  /></InlineCompletionPrimitive.Accept>
</template>
