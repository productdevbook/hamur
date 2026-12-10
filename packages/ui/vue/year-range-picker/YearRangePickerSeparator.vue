<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearRangePickerSeparatorClassName } from '../../styles/year-range-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearRangePickerPrimitive.Separator
    data-slot="year-range-picker-separator"
    :class="cn(yearRangePickerSeparatorClassName, props.class)"
  >
    <slot>–</slot>
  </YearRangePickerPrimitive.Separator>
</template>
