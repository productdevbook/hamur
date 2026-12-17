<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { datePickerPresetClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof TimePickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <TimePickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="time-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), datePickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </TimePickerPrimitive.Preset>
</template>
