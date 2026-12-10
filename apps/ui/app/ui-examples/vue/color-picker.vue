<script setup lang="ts">
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerInput,
  ColorPickerSwatch,
} from '@/components/ui/color-picker'
</script>

<!-- shadcn has no ColorPicker; the content follows the headless ColorPicker's demo. -->
<template>
  <ColorPicker aria-label="Background" default-value="#3366ff" class="w-64">
    <ColorPickerArea>
      <ColorPickerAreaThumb />
    </ColorPickerArea>
    <ColorPickerChannelSlider channel="hue">
      <ColorPickerChannelSliderThumb />
    </ColorPickerChannelSlider>
    <ColorPickerChannelSlider channel="alpha">
      <ColorPickerChannelSliderThumb />
    </ColorPickerChannelSlider>
    <div class="flex items-center gap-2">
      <ColorPickerSwatch />
      <ColorPickerInput />
    </div>
  </ColorPicker>
</template>
