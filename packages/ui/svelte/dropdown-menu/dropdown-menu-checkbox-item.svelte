<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuCheckboxItemProps } from '@hamur/ui-svelte/menu'
  import {
    dropdownMenuCheckboxItemClassName,
    dropdownMenuItemIndicatorClassName,
  } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    children,
    ...restProps
  }: MenuCheckboxItemProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<MenuPrimitive.CheckboxItem
  bind:ref
  data-slot="dropdown-menu-checkbox-item"
  data-inset={inset}
  class={cn(dropdownMenuCheckboxItemClassName, className)}
  {...restProps}
>
  <span
    class={dropdownMenuItemIndicatorClassName}
    data-slot="dropdown-menu-checkbox-item-indicator"
  >
    <MenuPrimitive.CheckboxItemIndicator>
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
    </MenuPrimitive.CheckboxItemIndicator>
  </span>{@render children?.()}
</MenuPrimitive.CheckboxItem>
