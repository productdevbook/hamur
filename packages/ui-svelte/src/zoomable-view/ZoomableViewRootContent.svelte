<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getZoomableViewInstructionsText } from '@hamur/ui-dom/zoomable-view'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('zoomable-view')!, getZoomableViewInstructionsText)
  const instructions = usePart(
    'zoomable-view',
    'instructions',
    () => ({}),
    () => ({ children: instructionsText }),
    { presence: false },
  )
  const status = usePart(
    'zoomable-view',
    'status',
    () => ({}),
    () => ({}),
    { presence: false },
  )
</script>

{#snippet instructionsText()}{text.value}{/snippet}{@render children?.()}<Part
  part={instructions}
  tag="div"
/><Part part={status} tag="div" />
