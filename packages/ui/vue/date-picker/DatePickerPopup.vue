<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerPopupClassName } from '../../styles/date-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DatePickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="date-picker-popup"
    :class="cn(popoverContentClassName, datePickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </DatePickerPrimitive.Popup>
</template>
