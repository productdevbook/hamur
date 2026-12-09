<script setup lang="ts">
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
</script>

<template>
  <WeekPickerPrimitive.Portal>
    <slot />
  </WeekPickerPrimitive.Portal>
</template>
