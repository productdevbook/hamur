<script lang="ts">
  import {
    ColorPicker,
    ColorPickerArea,
    ColorPickerAreaThumb,
    ColorPickerChannelSlider,
    ColorPickerChannelSliderThumb,
    ColorPickerInput,
    ColorPickerSwatch,
  } from '#lib/components/ui/color-picker/index.js'
</script>

<!-- shadcn has no ColorPicker; the content follows the headless ColorPicker's demo. -->
<ColorPicker aria-label="Background" defaultValue="#3366ff" class="w-64">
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
