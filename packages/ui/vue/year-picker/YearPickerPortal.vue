<script setup lang="ts">
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
</script>

<template>
  <YearPickerPrimitive.Portal>
    <slot />
  </YearPickerPrimitive.Portal>
</template>
