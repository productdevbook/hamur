<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthPickerPopupClassName } from '../../styles/month-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthRangePickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="month-range-picker-popup"
    :class="cn(popoverContentClassName, monthPickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </MonthRangePickerPrimitive.Popup>
</template>
