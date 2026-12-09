<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperDescriptionClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.Description
    data-slot="stepper-description"
    :class="cn(stepperDescriptionClassName, props.class)"
  >
    <slot />
  </StepperPrimitive.Description>
</template>
