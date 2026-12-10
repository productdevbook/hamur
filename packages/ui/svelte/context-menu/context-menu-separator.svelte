<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { MenuSeparatorProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import { contextMenuSeparatorClassName } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MenuSeparatorProps & { class?: ClassValue } = $props()
</script>

<ContextMenuPrimitive.Separator
  bind:ref
  data-slot="context-menu-separator"
  class={cn(contextMenuSeparatorClassName, className)}
  {...restProps}
/>
