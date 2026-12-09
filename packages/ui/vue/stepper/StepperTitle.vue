<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperTitleClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.Title data-slot="stepper-title" :class="cn(stepperTitleClassName, props.class)">
    <slot />
  </StepperPrimitive.Title>
</template>
