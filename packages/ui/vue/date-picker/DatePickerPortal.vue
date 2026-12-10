<script setup lang="ts">
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
</script>

<template>
  <DatePickerPrimitive.Portal>
    <slot />
  </DatePickerPrimitive.Portal>
</template>
