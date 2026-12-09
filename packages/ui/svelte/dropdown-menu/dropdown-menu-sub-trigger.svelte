<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuSubmenuTriggerProps } from '@hamur/ui-svelte/menu'
  import {
    dropdownMenuSubTriggerClassName,
    dropdownMenuSubTriggerIconClassName,
  } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    children,
    ...restProps
  }: MenuSubmenuTriggerProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<MenuPrimitive.SubmenuTrigger
  bind:ref
  data-slot="dropdown-menu-sub-trigger"
  data-inset={inset}
  class={cn(dropdownMenuSubTriggerClassName, className)}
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
    class={dropdownMenuSubTriggerIconClassName}
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
</MenuPrimitive.SubmenuTrigger>
