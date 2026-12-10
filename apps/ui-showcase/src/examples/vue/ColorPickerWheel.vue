<script setup lang="ts">
import { ColorPicker } from '@hamur/ui-vue/color-picker'
</script>

<template>
  <ColorPicker.Root class="color-picker" aria-label="Highlight" default-value="#6699cc">
    <ColorPicker.Wheel class="color-picker-wheel">
      <ColorPicker.WheelThumb class="color-picker-thumb color-picker-wheel-thumb" />
    </ColorPicker.Wheel>
    <div class="color-picker-row">
      <ColorPicker.Swatch class="color-swatch" />
      <ColorPicker.Value class="color-picker-value" />
    </div>
  </ColorPicker.Root>
</template>
