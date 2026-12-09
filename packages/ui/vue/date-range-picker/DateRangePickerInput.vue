<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { dateRangePickerInputClassName } from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import DateRangePickerSegment from './DateRangePickerSegment.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateRangePickerPrimitive.Input
    v-slot="{ segments }"
    data-slot="date-range-picker-input"
    :class="cn(dateRangePickerInputClassName, props.class)"
  >
    <slot :segments="segments">
      <DateRangePickerSegment v-for="segment in segments" :key="segment.index" :segment="segment" />
    </slot>
  </DateRangePickerPrimitive.Input>
</template>
