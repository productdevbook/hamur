<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuRadioItemProps } from '@hamur/ui-svelte/menu'
  import {
    menubarRadioItemClassName,
    menubarItemIndicatorClassName,
  } from '../../styles/menubar.ts'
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
  data-slot="menubar-radio-item"
  data-inset={inset}
  class={cn(menubarRadioItemClassName, className)}
  {...restProps}
>
  <span class={menubarItemIndicatorClassName}>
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
