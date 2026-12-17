<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerPopupClassName } from '../../styles/time-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimePickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="time-picker-popup"
    :class="cn(popoverContentClassName, timePickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </TimePickerPrimitive.Popup>
</template>
