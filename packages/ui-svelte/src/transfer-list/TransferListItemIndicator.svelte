<script lang="ts">
  import IndicatorContent from '../internals/IndicatorContent.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useTransferListItemIndicator } from './transferListParts.svelte'
  import type { TransferListItemIndicatorProps } from './types'

  /**
   * Indicates whether the item is selected.
   * Renders a `<span>` element.
   */
  let {
    ref = $bindable(null),
    keepMounted,
    children,
    ...rest
  }: TransferListItemIndicatorProps & { ref?: HTMLElement | null } = $props()
  const uid = $props.id()
  const hooked = useTransferListItemIndicator(() => ({ keepMounted }), () => rest, uid)
  const part = usePart('transfer-list-list', 'itemIndicator', hooked.slot, () => ({ ...hooked.rest(), children: content }), {
    ref: (node) => (ref = node),
  })
</script>

{#snippet content()}<IndicatorContent {children} />{/snippet}<Part {part} tag="span" />
