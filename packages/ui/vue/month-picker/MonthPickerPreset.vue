<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
import { monthPickerPresetClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof MonthPickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <MonthPickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="month-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), monthPickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </MonthPickerPrimitive.Preset>
</template>
