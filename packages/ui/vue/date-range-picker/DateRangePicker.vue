<script setup lang="ts">
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <DateRangePickerPrimitive.Root>
    <slot />
  </DateRangePickerPrimitive.Root>
</template>
