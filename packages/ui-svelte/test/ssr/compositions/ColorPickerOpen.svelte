<script lang="ts">
  import { ColorPicker } from '../../../src/color-picker'
</script>

<ColorPicker.Root defaultOpen defaultValue="#6699cc" aria-label="Background">
  <ColorPicker.Trigger>
    <ColorPicker.Swatch />
  </ColorPicker.Trigger>
  <ColorPicker.Portal>
    <ColorPicker.Positioner>
      <ColorPicker.Popup>
        <ColorPicker.Area>
          <ColorPicker.AreaThumb />
        </ColorPicker.Area>
        <ColorPicker.ChannelSlider channel="hue">
          <ColorPicker.ChannelSliderThumb />
        </ColorPicker.ChannelSlider>
        <ColorPicker.Input />
        <ColorPicker.Close>Done</ColorPicker.Close>
      </ColorPicker.Popup>
    </ColorPicker.Positioner>
  </ColorPicker.Portal>
</ColorPicker.Root>
