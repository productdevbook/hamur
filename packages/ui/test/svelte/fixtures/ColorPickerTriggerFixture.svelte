<script lang="ts">
  import {
    ColorPicker,
    ColorPickerClose,
    ColorPickerEyeDropper,
    ColorPickerPopup,
    ColorPickerPortal,
    ColorPickerPositioner,
    ColorPickerTrigger,
  } from '../../../svelte/color-picker'

  let { open }: { open?: boolean } = $props()
</script>

<ColorPicker aria-label="Background" defaultOpen={open} defaultValue="#3366ff">
  <ColorPickerTrigger />
  <ColorPickerPortal>
    <ColorPickerPositioner>
      <ColorPickerPopup>
        <ColorPickerEyeDropper />
        <ColorPickerClose />
      </ColorPickerPopup>
    </ColorPickerPositioner>
  </ColorPickerPortal>
</ColorPicker>
