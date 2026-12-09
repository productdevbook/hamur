<script lang="ts">
  import {
    ColorPicker as ColorPickerPrimitive,
    type ColorPickerPortalProps,
  } from '@hamur/ui-svelte/color-picker'

  let { ref = $bindable(null), ...restProps }: ColorPickerPortalProps = $props()
</script>

<ColorPickerPrimitive.Portal bind:ref data-slot="color-picker-portal" {...restProps} />
