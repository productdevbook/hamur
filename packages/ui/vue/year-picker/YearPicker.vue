<script setup lang="ts">
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <YearPickerPrimitive.Root>
    <slot />
  </YearPickerPrimitive.Root>
</template>
