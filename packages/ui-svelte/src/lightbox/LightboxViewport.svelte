<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { LightboxItem } from '@hamur/ui-core'
  import { getLightboxRenderedItems, parseLightboxRenderedItems } from '@hamur/ui-dom/lightbox'
  import Part from '../internals/Part.svelte'
  import { usePart, useInstance, useSelect } from '../internals/primitive.svelte'
  import type { LightboxViewportProps } from './types'

  let {
    item,
    children,
    ref = $bindable(null),
    ...rest
  }: LightboxViewportProps & { ref?: HTMLDivElement | null | undefined } = $props()
  const instance = useInstance('dialog')!
  const window = useSelect(instance, getLightboxRenderedItems)
  const items = useSelect(
    instance,
    (_: unknown, options: { items: readonly LightboxItem[] }) => options.items,
  )
  const indexes = $derived(parseLightboxRenderedItems(window.value))
  const part = usePart(
    'dialog',
    'viewport',
    () => ({}),
    () => ({ ...rest, children: item ? each : children }),
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

{#snippet each()}{#each indexes as index (index)}{@render item?.(items.value[index], index)}{/each}{/snippet}<Part
  {part}
  tag="div"
/>
