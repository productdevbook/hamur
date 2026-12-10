<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useTransferListItemText } from './transferListParts.svelte'
  import type { TransferListItemTextProps } from './types'

  /**
   * The text of an item.
   * Renders a `<div>` element.
   */
  let { ref = $bindable(null), ...rest }: TransferListItemTextProps & { ref?: HTMLElement | null } = $props()
  const uid = $props.id()
  const hooked = useTransferListItemText(() => ({}), () => rest, uid)
  const part = usePart('transfer-list-list', 'itemText', hooked.slot, hooked.rest, {
    ref: (node) => (ref = node),
  })
</script>

<Part {part} tag="div" />
