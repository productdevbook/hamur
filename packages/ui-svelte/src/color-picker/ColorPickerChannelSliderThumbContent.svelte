<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useBaseUiId } from '../internals/internals.svelte'
  import ColorPickerChannelSliderInput from './channel-slider/ColorPickerChannelSliderInput.svelte'
  import { useColorPickerThumbContext } from './colorPickerParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const thumb = useColorPickerThumbContext()
  const id = useBaseUiId()
</script>

{@render children?.()}<ColorPickerChannelSliderInput id={id.value} getAriaValueText={thumb.getAriaValueText()} />
