<script lang="ts" module>
  import type { PartProps } from './Element.svelte'

  export interface ListboxSeparatorState {
    orientation: 'horizontal' | 'vertical'
  }

  export interface ListboxSeparatorProps extends PartProps<ListboxSeparatorState> {
    orientation?: 'horizontal' | 'vertical' | undefined
  }
</script>

<script lang="ts">
  import RenderElement from './Element.svelte'
  import { ATTRS } from './render'

  /** A visual separator between the items of a listbox (Select, Combobox). Renders a `<div>`. */
  let {
    orientation = 'horizontal',
    render,
    ref = $bindable(null),
    children,
    ...rest
  }: ListboxSeparatorProps = $props()

  const state = $derived<ListboxSeparatorState>({ orientation })
</script>

<RenderElement
  tag="div"
  {state}
  attrs={rest}
  {render}
  bind:ref
  props={[{ role: 'presentation' }, ATTRS]}
  {children}
/>
