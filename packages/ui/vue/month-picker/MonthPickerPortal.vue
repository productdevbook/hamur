<script setup lang="ts">
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
</script>

<template>
  <MonthPickerPrimitive.Portal>
    <slot />
  </MonthPickerPrimitive.Portal>
</template>
