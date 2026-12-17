<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerListClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import TimeRangePickerOption from './TimeRangePickerOption.vue'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.List
    v-slot="slotProps"
    data-slot="time-range-picker-list"
    :class="cn(timePickerListClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <TimeRangePickerOption
        v-for="option in slotProps.options"
        :key="option.key"
        :option="option"
      />
    </slot>
  </TimeRangePickerPrimitive.List>
</template>
