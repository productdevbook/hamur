<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useBaseUiId } from '../internals/internals.svelte'
  import ColorPickerAreaInputX from './area/ColorPickerAreaInputX.svelte'
  import ColorPickerAreaInputY from './area/ColorPickerAreaInputY.svelte'
  import { useColorPickerThumbContext } from './colorPickerParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const thumb = useColorPickerThumbContext()
  const xId = useBaseUiId()
  const yId = useBaseUiId()
</script>

{@render children?.()}<ColorPickerAreaInputX id={xId.value} getAriaValueText={thumb.getAriaValueText()} /><ColorPickerAreaInputY id={yId.value} getAriaValueText={thumb.getAriaValueText()} />
