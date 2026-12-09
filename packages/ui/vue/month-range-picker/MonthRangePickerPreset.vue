<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthPickerPresetClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof MonthRangePickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <MonthRangePickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="month-range-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), monthPickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </MonthRangePickerPrimitive.Preset>
</template>
