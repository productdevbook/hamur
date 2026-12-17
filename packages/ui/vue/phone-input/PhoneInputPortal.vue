<script setup lang="ts">
import { PhoneInput as PhoneInputPrimitive } from '@hamur/ui-vue/phone-input'
</script>

<template>
  <PhoneInputPrimitive.Portal data-slot="phone-input-portal">
    <slot />
  </PhoneInputPrimitive.Portal>
</template>
