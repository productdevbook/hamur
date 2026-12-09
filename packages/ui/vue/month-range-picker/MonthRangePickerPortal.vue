<script setup lang="ts">
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
</script>

<template>
  <MonthRangePickerPrimitive.Portal>
    <slot />
  </MonthRangePickerPrimitive.Portal>
</template>
