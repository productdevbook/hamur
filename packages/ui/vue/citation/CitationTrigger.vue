<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationTriggerClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    sources: string | readonly string[]
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'secondary', size: 'xs' },
)
</script>

<template>
  <CitationPrimitive.Trigger
    :sources="props.sources"
    data-slot="citation-trigger"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        citationTriggerClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </CitationPrimitive.Trigger>
</template>
