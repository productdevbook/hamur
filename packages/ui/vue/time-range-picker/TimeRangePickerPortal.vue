<script setup lang="ts">
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
</script>

<template>
  <TimeRangePickerPrimitive.Portal>
    <slot />
  </TimeRangePickerPrimitive.Portal>
</template>
