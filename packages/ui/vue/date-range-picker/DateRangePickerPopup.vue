<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { datePickerPopupClassName } from '../../styles/date-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateRangePickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="date-range-picker-popup"
    :class="cn(popoverContentClassName, datePickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </DateRangePickerPrimitive.Popup>
</template>
