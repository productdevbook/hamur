<script setup lang="ts">
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value`, `v-model:open` and every Root prop fall through.
</script>

<template>
  <DatePickerPrimitive.Root>
    <slot />
  </DatePickerPrimitive.Root>
</template>
