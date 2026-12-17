<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerPopupClassName } from '../../styles/time-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="time-range-picker-popup"
    :class="cn(popoverContentClassName, timePickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </TimeRangePickerPrimitive.Popup>
</template>
