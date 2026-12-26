<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationNextClassName } from '../../styles/citation.ts'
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
  <CitationPrimitive.Next
    data-slot="citation-next"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        citationNextClassName,
        props.class,
      )
    "
    ><slot
  /></CitationPrimitive.Next>
</template>
