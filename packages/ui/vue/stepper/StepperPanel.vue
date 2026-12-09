<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperPanelClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <StepperPrimitive.Panel
    data-slot="stepper-panel"
    :value="props.value"
    :class="cn(stepperPanelClassName, props.class)"
  >
    <slot />
  </StepperPrimitive.Panel>
</template>
