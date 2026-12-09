<script lang="ts">
  import type { Snippet } from 'svelte'
  import CompositeList from '../../../src/internals/CompositeList.svelte'
  import { useCompositeRoot } from '../../../src/internals/composite.svelte'
  import Element from '../../../src/internals/Element.svelte'
  import { ATTRS } from '../../../src/internals/render'

  // Upstream's `CompositeRoot`, which its Combobox tests render around a combobox input: the
  // roving focus and arrow key navigation of the items below it.
  let {
    orientation,
    tag = 'div',
    children,
    ...rest
  }: {
    orientation?: 'horizontal' | 'vertical' | 'both' | undefined
    tag?: string
    children?: Snippet | undefined
    [key: string]: unknown
  } = $props()

  const composite = useCompositeRoot(() => ({ orientation }))
</script>

<CompositeList
  elementsRef={composite.controller.elementsRef}
  onMapChange={(map) => composite.controller.onMapChange(map)}
>
  <Element
    {tag}
    attrs={rest}
    refs={[(element) => (composite.root.current = element)]}
    props={[composite.props, ATTRS]}
    {children}
  />
</CompositeList>
