<script setup lang="ts">
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <YearRangePickerPrimitive.Root>
    <slot />
  </YearRangePickerPrimitive.Root>
</template>
