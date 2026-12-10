<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { Stepper as StepperPrimitive } from '@hamur/ui-vue/stepper'
import { stepperValueClassName } from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: without a default slot it writes "Step 2 of 4",
// with one it calls it with `{ index, count, value, title }`.
const element = () =>
  h(
    StepperPrimitive.Value,
    { 'data-slot': 'stepper-value', ...attrs, class: cn(stepperValueClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
