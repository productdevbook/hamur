<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperItemClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <StepperPrimitive.Item
    data-slot="stepper-item"
    :value="props.value"
    :class="cn(stepperItemClassName, props.class)"
  >
    <slot />
  </StepperPrimitive.Item>
</template>
