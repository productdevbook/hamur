<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useNavigationMenuViewport } from './navigationMenuParts.svelte'
  import type { NavigationMenuViewportProps } from './types'

  /** The clipping viewport of the current content. Renders a `<div>` element. */
  let { id, ref = $bindable(null), children, ...rest }: NavigationMenuViewportProps = $props()
  const uid = $props.id()
  const viewport = useNavigationMenuViewport()
  const part = usePart(
    'navigation-menu',
    'viewport',
    () => ({}),
    () => ({ ...rest, id: id ?? `base-ui-${uid}`, children: content }),
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

{#snippet content()}{#if viewport.positioned}{@render children?.()}{:else}<div {@attach viewport.target}>{@render children?.()}</div>{/if}{/snippet}
<Part {part} tag="div" />
