<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
import { popoverContentClassName } from '../../styles/popover.ts'
import { weekPickerPopupClassName } from '../../styles/week-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekPickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="week-picker-popup"
    :class="cn(popoverContentClassName, weekPickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </WeekPickerPrimitive.Popup>
</template>
