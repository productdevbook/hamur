<script lang="ts">
  import {
    ColorPicker,
    ColorPickerArea,
    ColorPickerAreaThumb,
    ColorPickerChannelSlider,
    ColorPickerChannelSliderThumb,
    ColorPickerWheel,
    ColorPickerWheelThumb,
  } from '../../../svelte/color-picker'
</script>

<ColorPicker aria-label="Background" defaultValue="#3366ff">
  <ColorPickerArea>
    <ColorPickerAreaThumb />
  </ColorPickerArea>
  <ColorPickerChannelSlider channel="hue">
    <ColorPickerChannelSliderThumb />
  </ColorPickerChannelSlider>
  <ColorPickerWheel>
    <ColorPickerWheelThumb />
  </ColorPickerWheel>
</ColorPicker>
