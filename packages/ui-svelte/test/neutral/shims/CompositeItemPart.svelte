<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useCompositeItem } from '../../../src/internals/composite.svelte'
  import Element from '../../../src/internals/Element.svelte'
  import { ATTRS } from '../../../src/internals/render'

  // Upstream's `CompositeItem`: an item of the composite root above it. `props` are merged into the
  // element, as a `render` function passes them on (they come as the props a part's `render`
  // snippet receives, under Svelte's names).
  let {
    tag = 'div',
    props = [],
    children,
    ...rest
  }: {
    tag?: string
    props?: Record<string, any>[] | undefined
    children?: Snippet | undefined
    [key: string]: unknown
  } = $props()

  const item = useCompositeItem()
  // `Object.assign` keeps the symbol-keyed attachment that carries the part's ref.
  const attrs = $derived(Object.assign({}, ...props, rest))
</script>

<Element
  {tag}
  {attrs}
  refs={[item.ref]}
  props={[item.props, ATTRS]}
  {children}
/>
