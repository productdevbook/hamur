<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearRangePickerInputClassName } from '../../styles/year-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import YearRangePickerSegment from './YearRangePickerSegment.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearRangePickerPrimitive.Input
    v-slot="{ segments }"
    data-slot="year-range-picker-input"
    :class="cn(yearRangePickerInputClassName, props.class)"
  >
    <slot :segments="segments">
      <YearRangePickerSegment v-for="segment in segments" :key="segment.index" :segment="segment" />
    </slot>
  </YearRangePickerPrimitive.Input>
</template>
