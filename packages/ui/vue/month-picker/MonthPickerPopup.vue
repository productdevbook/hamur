<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
import { monthPickerPopupClassName } from '../../styles/month-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthPickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="month-picker-popup"
    :class="cn(popoverContentClassName, monthPickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </MonthPickerPrimitive.Popup>
</template>
