<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperNavigationClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'default' },
)
</script>

<template>
  <StepperPrimitive.Previous
    data-slot="stepper-previous"
    :class="cn(buttonVariants({ variant, size }), stepperNavigationClassName, props.class)"
  >
    <slot />
  </StepperPrimitive.Previous>
</template>
