<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useTransferListItem } from './transferListParts.svelte'
  import type { TransferListItemProps } from './types'

  /**
   * An option of a List: a Listbox item whose value is one of the Root's `items`.
   * Renders a `<div>` element.
   */
  let { ref = $bindable(null), value, index, ...rest }: TransferListItemProps & { ref?: HTMLElement | null } = $props()
  const uid = $props.id()
  const hooked = useTransferListItem(() => ({ value, index }), () => rest, uid)
  const part = usePart('transfer-list-list', 'item', hooked.slot, hooked.rest, {
    ref: (node) => (ref = node),
  })
</script>

<Part {part} tag="div" />
