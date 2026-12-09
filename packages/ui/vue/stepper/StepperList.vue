<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperListClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.List data-slot="stepper-list" :class="cn(stepperListClassName, props.class)">
    <slot />
  </StepperPrimitive.List>
</template>
