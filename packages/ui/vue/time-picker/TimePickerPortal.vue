<script setup lang="ts">
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
</script>

<template>
  <TimePickerPrimitive.Portal>
    <slot />
  </TimePickerPrimitive.Portal>
</template>
