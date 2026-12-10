<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { MenuSubmenuTriggerProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import {
    contextMenuSubTriggerClassName,
    contextMenuSubTriggerIconClassName,
  } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    children,
    ...restProps
  }: MenuSubmenuTriggerProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<ContextMenuPrimitive.SubmenuTrigger
  bind:ref
  data-slot="context-menu-sub-trigger"
  data-inset={inset}
  class={cn(contextMenuSubTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={contextMenuSubTriggerIconClassName}
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
</ContextMenuPrimitive.SubmenuTrigger>
