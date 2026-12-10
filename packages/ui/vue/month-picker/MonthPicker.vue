<script setup lang="ts">
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <MonthPickerPrimitive.Root>
    <slot />
  </MonthPickerPrimitive.Root>
</template>
