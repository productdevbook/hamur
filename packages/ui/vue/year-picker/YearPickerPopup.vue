<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
import { yearPickerPopupClassName } from '../../styles/year-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearPickerPrimitive.Popup
    v-slot="slotProps"
    data-slot="year-picker-popup"
    :class="cn(popoverContentClassName, yearPickerPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </YearPickerPrimitive.Popup>
</template>
