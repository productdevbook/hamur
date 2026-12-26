<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import { contextMenuItemClassName } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof ContextMenuPrimitive.LinkItem> = $props()
</script>

<ContextMenuPrimitive.LinkItem
  bind:ref
  data-slot="context-menu-link-item"
  class={cn(contextMenuItemClassName, className)}
  {...restProps}
/>
