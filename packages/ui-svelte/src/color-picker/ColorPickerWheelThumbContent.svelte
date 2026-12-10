<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useBaseUiId } from '../internals/internals.svelte'
  import ColorPickerWheelInput from './wheel/ColorPickerWheelInput.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const id = useBaseUiId()
</script>

{@render children?.()}<ColorPickerWheelInput id={id.value} />
