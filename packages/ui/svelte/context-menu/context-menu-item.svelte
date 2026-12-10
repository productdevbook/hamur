<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { MenuItemProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import { contextMenuItemClassName } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    variant = 'default',
    ...restProps
  }: MenuItemProps & {
    class?: ClassValue
    inset?: boolean
    variant?: 'default' | 'destructive'
  } = $props()
</script>

<ContextMenuPrimitive.Item
  bind:ref
  data-slot="context-menu-item"
  data-inset={inset}
  data-variant={variant}
  class={cn(contextMenuItemClassName, className)}
  {...restProps}
/>
