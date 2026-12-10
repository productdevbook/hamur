<script setup lang="ts">
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <MonthRangePickerPrimitive.Root>
    <slot />
  </MonthRangePickerPrimitive.Root>
</template>
