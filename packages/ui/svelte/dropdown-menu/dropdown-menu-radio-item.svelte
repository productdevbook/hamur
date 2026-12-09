<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuRadioItemProps } from '@hamur/ui-svelte/menu'
  import {
    dropdownMenuRadioItemClassName,
    dropdownMenuItemIndicatorClassName,
  } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    children,
    ...restProps
  }: MenuRadioItemProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<MenuPrimitive.RadioItem
  bind:ref
  data-slot="dropdown-menu-radio-item"
  data-inset={inset}
  class={cn(dropdownMenuRadioItemClassName, className)}
  {...restProps}
>
  <span
    class={dropdownMenuItemIndicatorClassName}
    data-slot="dropdown-menu-radio-item-indicator"
  >
    <MenuPrimitive.RadioItemIndicator>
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
    </MenuPrimitive.RadioItemIndicator>
  </span>{@render children?.()}
</MenuPrimitive.RadioItem>
