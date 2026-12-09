<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/stepper.md, decision 42).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <StepperPrimitive.Root data-slot="stepper" :class="cn(stepperClassName, props.class)">
    <slot />
  </StepperPrimitive.Root>
</template>
