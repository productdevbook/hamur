<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperTriggerClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.Trigger
    data-slot="stepper-trigger"
    :class="cn(stepperTriggerClassName, props.class)"
  >
    <slot />
  </StepperPrimitive.Trigger>
</template>
