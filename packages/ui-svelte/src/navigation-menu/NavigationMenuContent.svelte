<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useNavigationMenuContent } from './navigationMenuParts.svelte'
  import type { NavigationMenuContentProps } from './types'

  /** The content of an item, moved into the popup while the item is active. Renders a `<div>` element. */
  let { keepMounted, ref = $bindable(null), ...rest }: NavigationMenuContentProps = $props()
  const content = useNavigationMenuContent(
    () => keepMounted,
    () => rest,
    (node) => (ref = node as typeof ref),
  )
</script>

{#if content.shown}<Part part={content.part} tag="div" />{/if}
