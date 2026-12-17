<script setup lang="ts">
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <TimeRangePickerPrimitive.Root>
    <slot />
  </TimeRangePickerPrimitive.Root>
</template>
