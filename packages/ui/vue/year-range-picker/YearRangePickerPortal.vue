<script setup lang="ts">
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
</script>

<template>
  <YearRangePickerPrimitive.Portal>
    <slot />
  </YearRangePickerPrimitive.Portal>
</template>
