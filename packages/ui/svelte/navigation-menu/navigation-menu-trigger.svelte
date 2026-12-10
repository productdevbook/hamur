<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NavigationMenu as NavigationMenuPrimitive,
    type NavigationMenuTriggerProps,
  } from '@hamur/ui-svelte/navigation-menu'
  import {
    navigationMenuTriggerClassName,
    navigationMenuTriggerIconClassName,
    navigationMenuTriggerStyle,
  } from '../../styles/navigation-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: NavigationMenuTriggerProps & { class?: ClassValue } = $props()
</script>

<NavigationMenuPrimitive.Trigger
  bind:ref
  data-slot="navigation-menu-trigger"
  class={cn(navigationMenuTriggerStyle(), navigationMenuTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()} <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={navigationMenuTriggerIconClassName}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
</NavigationMenuPrimitive.Trigger>
