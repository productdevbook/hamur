<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import type { MenuPopupProps, MenuPositionerProps } from '@hamur/ui-svelte/menu'
  import {
    contextMenuContentClassName,
    contextMenuContentPositionerClassName,
  } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    alignOffset = 4,
    side = 'right',
    sideOffset = 0,
    ...restProps
  }: MenuPopupProps &
    Pick<MenuPositionerProps, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
      class?: ClassValue
    } = $props()
</script>

<ContextMenuPrimitive.Portal>
  <ContextMenuPrimitive.Positioner
    class={contextMenuContentPositionerClassName}
    {align}
    {alignOffset}
    {side}
    {sideOffset}
  >
    <ContextMenuPrimitive.Popup
      bind:ref
      data-slot="context-menu-content"
      class={cn(contextMenuContentClassName, className)}
      {...restProps}
    />
  </ContextMenuPrimitive.Positioner>
</ContextMenuPrimitive.Portal>
