<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationCloseClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'sm' },
)
</script>

<template>
  <CitationPrimitive.Close
    data-slot="citation-close"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        citationCloseClassName,
        props.class,
      )
    "
    ><slot
  /></CitationPrimitive.Close>
</template>
