<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCameraCaptureErrorText } from '@hamur/ui-dom/camera-capture'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('camera-capture')!, getCameraCaptureErrorText)
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
