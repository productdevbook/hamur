<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getSignaturePadPaths, getSignaturePadValue } from '@hamur/ui-dom/signature-pad'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children: _children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('signature-pad')!
  const revision = useSelect(instance, (state) => state.revision)
  const value = useSelect(instance, getSignaturePadValue)
  const minWidth = useSelect(instance, (_, options) => options.minStrokeWidth)
  const maxWidth = useSelect(instance, (_, options) => options.maxStrokeWidth)
  const strokes = $derived.by(() => {
    void [revision.value, value.value, minWidth.value, maxWidth.value]
    return getSignaturePadPaths(instance)
  })
</script>

{#each strokes.paths as d, index (index)}<path fill="currentColor" {d} />{/each}{#if strokes.drawing != null}<path fill="currentColor" d={strokes.drawing} data-drawing="" />{/if}
