<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { datePickerPresetClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof DateRangePickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <DateRangePickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="date-range-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), datePickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </DateRangePickerPrimitive.Preset>
</template>
