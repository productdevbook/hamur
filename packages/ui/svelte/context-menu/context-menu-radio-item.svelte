<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { MenuRadioItemProps } from '@hamur/ui-svelte/menu'
  import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-svelte/context-menu'
  import {
    contextMenuRadioItemClassName,
    contextMenuItemIndicatorClassName,
  } from '../../styles/context-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    children,
    ...restProps
  }: MenuRadioItemProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<ContextMenuPrimitive.RadioItem
  bind:ref
  data-slot="context-menu-radio-item"
  data-inset={inset}
  class={cn(contextMenuRadioItemClassName, className)}
  {...restProps}
>
  <span class={contextMenuItemIndicatorClassName}>
    <ContextMenuPrimitive.RadioItemIndicator>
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
    </ContextMenuPrimitive.RadioItemIndicator>
  </span>{@render children?.()}
</ContextMenuPrimitive.RadioItem>
