<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
import { yearPickerPresetClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof YearPickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <YearPickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="year-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), yearPickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </YearPickerPrimitive.Preset>
</template>
