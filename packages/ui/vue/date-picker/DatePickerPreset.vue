<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerPresetClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof DatePickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <DatePickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="date-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), datePickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </DatePickerPrimitive.Preset>
</template>
