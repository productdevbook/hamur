<script setup lang="ts">
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
</script>

<template>
  <DateRangePickerPrimitive.Portal>
    <slot />
  </DateRangePickerPrimitive.Portal>
</template>
