<script lang="ts">
  import ListboxSeparator from './ListboxSeparator.svelte'
  import type { ListboxSeparatorProps } from './ListboxSeparator.svelte'
  import Part from './Part.svelte'
  import { useInstance, usePart } from './primitive.svelte'

  // A list's Separator: the `separator` slot of the root named `name` it is in (keyed on a combobox), a plain element outside one.
  let {
    name,
    keyed = false,
    ref = $bindable(null),
    orientation,
    ...rest
  }: ListboxSeparatorProps & { name: string; keyed?: boolean } = $props()

  const uid = $props.id()
  const slot = () => ({ orientation, ...(keyed && { key: uid }) })
  const part = useInstance(name) && usePart(name, 'separator', slot, () => rest, { ref: (node) => (ref = node) })
</script>

{#if part}
  <Part {part} tag="div" />
{:else}
  <ListboxSeparator {orientation} {...rest} bind:ref />
{/if}
