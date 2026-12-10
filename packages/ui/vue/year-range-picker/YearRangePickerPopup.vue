<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearPickerPopupClassName } from '../../styles/year-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearRangePickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="year-range-picker-popup"
    :class="cn(popoverContentClassName, yearPickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </YearRangePickerPrimitive.Popup>
</template>
