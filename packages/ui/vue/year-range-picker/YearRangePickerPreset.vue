<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearPickerPresetClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof YearRangePickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <YearRangePickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="year-range-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), yearPickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </YearRangePickerPrimitive.Preset>
</template>
