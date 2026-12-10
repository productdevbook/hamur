<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthRangePickerInputClassName } from '../../styles/month-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import MonthRangePickerSegment from './MonthRangePickerSegment.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthRangePickerPrimitive.Input
    v-slot="{ segments }"
    data-slot="month-range-picker-input"
    :class="cn(monthRangePickerInputClassName, props.class)"
  >
    <slot :segments="segments">
      <MonthRangePickerSegment
        v-for="segment in segments"
        :key="segment.index"
        :segment="segment"
      />
    </slot>
  </MonthRangePickerPrimitive.Input>
</template>
