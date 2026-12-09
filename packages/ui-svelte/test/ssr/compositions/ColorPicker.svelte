<script lang="ts">
  import { ColorPicker } from '../../../src/color-picker'
  import { ColorSwatchPicker } from '../../../src/color-swatch-picker'
  import { Field } from '../../../src/field'
</script>

<!-- Inline: every editor part, in a Field. The Trigger of the second picker is named on mount. -->
<Field.Root name="background">
  <Field.Label>Background</Field.Label>
  <ColorPicker.Root defaultValue="#6699cc80" required>
    <ColorPicker.Area>
      <ColorPicker.AreaThumb />
    </ColorPicker.Area>
    <ColorPicker.ChannelSlider channel="hue">
      <ColorPicker.ChannelSliderThumb />
    </ColorPicker.ChannelSlider>
    <ColorPicker.ChannelSlider channel="alpha" orientation="vertical">
      <ColorPicker.ChannelSliderThumb />
    </ColorPicker.ChannelSlider>
    <ColorPicker.Wheel>
      <ColorPicker.WheelThumb />
    </ColorPicker.Wheel>
    <ColorPicker.Input />
    <ColorPicker.ChannelInput channel="red" />
    <ColorPicker.Swatch />
    <ColorPicker.Value />
    <ColorPicker.EyeDropper />
    <ColorSwatchPicker.Root aria-label="Presets">
      <ColorSwatchPicker.Item value="#ff0000" />
      <ColorSwatchPicker.Item value="#6699cc80" />
    </ColorSwatchPicker.Root>
  </ColorPicker.Root>
  <Field.Description>Any color</Field.Description>
</Field.Root>
<ColorPicker.Root aria-label="Text">
  <ColorPicker.Trigger>Pick</ColorPicker.Trigger>
</ColorPicker.Root>
<p>after</p>
