<script lang="ts">
  import Element from '../internals/Element.svelte'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart } from '../internals/primitive.svelte'
  import { ATTRS } from '../internals/render'
  import type { CascaderStatusProps } from './types'

  /**
   * A polite status region for what the cascader loads and finds, such as the number of results.
   * Outside a Root it is a plain region. Renders a `<div>`.
   */
  let { render, ref = $bindable(null), children, ...rest }: CascaderStatusProps = $props()

  const part = useInstance('cascader')
    ? usePart('cascader', 'status', () => ({}), () => ({ ...rest, render, children }), {
        ref: (node) => (ref = node as typeof ref),
      })
    : undefined
</script>

{#if part}
  <Part {part} tag="div" />
{:else}
  <Element
    tag="div"
    attrs={rest}
    {render}
    bind:ref
    props={[{ role: 'status', 'aria-live': 'polite', 'aria-atomic': true }, ATTRS]}
    {children}
  />
{/if}
