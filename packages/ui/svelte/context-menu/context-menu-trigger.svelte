<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ContextMenu as ContextMenuPrimitive,
    type ContextMenuTriggerProps,
  } from '@hamur/ui-svelte/context-menu'
  import { contextMenuTriggerClassName } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ContextMenuTriggerProps & { class?: ClassValue } = $props()
</script>

<ContextMenuPrimitive.Trigger
  bind:ref
  data-slot="context-menu-trigger"
  class={cn(contextMenuTriggerClassName, className)}
  {...restProps}
/>
