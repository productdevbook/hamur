<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-vue/reasoning-disclosure'
import { reasoningDisclosureTriggerClassName } from '../../styles/reasoning-disclosure.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'default' },
)
</script>

<template>
  <ReasoningDisclosurePrimitive.Trigger
    data-slot="reasoning-disclosure-trigger"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        reasoningDisclosureTriggerClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ReasoningDisclosurePrimitive.Trigger>
</template>
