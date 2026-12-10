<script lang="ts">
  import type { Snippet } from 'svelte'
  import { provideCompositeList } from './composite.svelte'
  import type { CompositeMetadata } from './composite.svelte'

  // Registers the items rendered below it and copies their elements and labels to the refs.
  let {
    elementsRef,
    labelsRef = undefined,
    onMapChange = undefined,
    children,
  }: {
    elementsRef: { current: Array<HTMLElement | null> }
    labelsRef?: { current: Array<string | null> } | undefined
    onMapChange?: ((map: Map<Element, CompositeMetadata<any>>) => void) | undefined
    children?: Snippet | undefined
  } = $props()

  provideCompositeList({
    getElementsRef: () => elementsRef,
    getLabelsRef: () => labelsRef,
    onMapChange: (map) => onMapChange?.(map),
  })
</script>

{@render children?.()}
