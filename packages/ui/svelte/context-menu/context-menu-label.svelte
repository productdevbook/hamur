<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { MenuGroupLabelProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import { contextMenuLabelClassName } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    ...restProps
  }: MenuGroupLabelProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<ContextMenuPrimitive.GroupLabel
  bind:ref
  data-slot="context-menu-label"
  data-inset={inset}
  class={cn(contextMenuLabelClassName, className)}
  {...restProps}
/>
