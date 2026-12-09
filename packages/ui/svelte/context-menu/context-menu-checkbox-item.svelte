<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { MenuCheckboxItemProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import {
    contextMenuCheckboxItemClassName,
    contextMenuItemIndicatorClassName,
  } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    children,
    ...restProps
  }: MenuCheckboxItemProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<ContextMenuPrimitive.CheckboxItem
  bind:ref
  data-slot="context-menu-checkbox-item"
  data-inset={inset}
  class={cn(contextMenuCheckboxItemClassName, className)}
  {...restProps}
>
  <span class={contextMenuItemIndicatorClassName}>
    <ContextMenuPrimitive.CheckboxItemIndicator>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </ContextMenuPrimitive.CheckboxItemIndicator>
  </span>{@render children?.()}
</ContextMenuPrimitive.CheckboxItem>
