<script lang="ts">
  import { contextMenuPrimitive } from '@hamur/ui-dom/menu-base'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { requireContextMenu } from '../menu/menuParts.svelte'
  import type { ContextMenuTriggerProps } from './types'

  /** An area that opens the menu on right click or long press. Renders a `<div>` element. */
  let { ref = $bindable(null), ...rest }: ContextMenuTriggerProps = $props()
  requireContextMenu(contextMenuPrimitive)
  const part = usePart(
    'menu',
    'trigger',
    () => ({}),
    () => rest,
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

<Part {part} tag="div" />
