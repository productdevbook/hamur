<script setup lang="ts">
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
</script>

<template>
  <ColorPickerPrimitive.Portal data-slot="color-picker-portal">
    <slot />
  </ColorPickerPrimitive.Portal>
</template>
