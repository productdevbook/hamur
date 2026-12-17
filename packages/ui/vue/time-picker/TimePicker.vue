<script setup lang="ts">
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <TimePickerPrimitive.Root>
    <slot />
  </TimePickerPrimitive.Root>
</template>
