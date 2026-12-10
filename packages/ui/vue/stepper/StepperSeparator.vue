<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperSeparatorClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.Separator
    data-slot="stepper-separator"
    :class="cn(stepperSeparatorClassName, props.class)"
  >
    <slot />
  </StepperPrimitive.Separator>
</template>
