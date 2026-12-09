<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
import { yearPickerControlClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearPickerPrimitive.Control
    data-slot="year-picker-control"
    :class="cn(yearPickerControlClassName, props.class)"
  >
    <slot />
  </YearPickerPrimitive.Control>
</template>
