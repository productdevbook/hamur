<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import {
  stepperIndicatorCheckClassName,
  stepperIndicatorClassName,
  stepperIndicatorErrorClassName,
  stepperIndicatorNumberClassName,
} from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.Indicator
    data-slot="stepper-indicator"
    :class="cn(stepperIndicatorClassName, props.class)"
  >
    <template #default="state">
      <slot v-bind="state">
        <span :class="stepperIndicatorNumberClassName" />
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          :class="stepperIndicatorCheckClassName"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          :class="stepperIndicatorErrorClassName"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </slot>
    </template>
  </StepperPrimitive.Indicator>
</template>
