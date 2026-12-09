<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearRangePickerControlClassName } from '../../styles/year-range-picker.ts'
import { yearPickerControlClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearRangePickerPrimitive.Control
    data-slot="year-range-picker-control"
    :class="cn(yearPickerControlClassName, yearRangePickerControlClassName, props.class)"
  >
    <slot />
  </YearRangePickerPrimitive.Control>
</template>
