<script setup lang="ts">
import { ColorPicker } from '@hamur/ui-vue/color-picker'
</script>

<template>
  <ColorPicker.Root
    class="color-picker"
    aria-label="Brand green"
    color-space="oklch"
    gamut="display-p3"
    format="oklch"
    default-value="oklch(70% 0.15 150)"
  >
    <ColorPicker.Area class="color-picker-area">
      <ColorPicker.AreaThumb class="color-picker-thumb" />
    </ColorPicker.Area>
    <ColorPicker.ChannelSlider channel="hue" class="color-picker-slider">
      <ColorPicker.ChannelSliderThumb class="color-picker-thumb" />
    </ColorPicker.ChannelSlider>
    <dl class="color-picker-values">
      <dt>OKLCH</dt>
      <dd><ColorPicker.Value class="color-picker-value" /></dd>
      <dt>Display P3</dt>
      <dd><ColorPicker.Value class="color-picker-value" format="display-p3" /></dd>
    </dl>
  </ColorPicker.Root>
</template>
