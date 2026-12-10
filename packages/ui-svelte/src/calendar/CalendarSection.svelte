<script lang="ts">
  import Element from '../internals/Element.svelte'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart } from '../internals/primitive.svelte'
  import type { CalendarGridBodyProps } from './types'

  // GridHeader, GridBody and GridRow: the keyed slot of the calendar named `name` they are in, a plain element outside one.
  let {
    name,
    slotName,
    tag,
    render,
    ref = $bindable(null),
    children,
    ...attrs
  }: CalendarGridBodyProps & { name: string; slotName: string; tag: string } = $props()

  const uid = $props.id()
  const part =
    useInstance(name) &&
    usePart(
      name,
      slotName,
      () => ({ key: uid }),
      () => ({ ...attrs, render, children }),
      { ref: (node) => (ref = node as typeof ref) },
    )
</script>

{#if part}
  <Part {part} {tag} />
{:else}
  <Element {tag} {attrs} {render} bind:ref {children} />
{/if}
