<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuItemProps } from '@hamur/ui-svelte/menu'
  import { dropdownMenuItemClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    variant = 'default',
    ...restProps
  }: MenuItemProps & {
    class?: ClassValue
    inset?: boolean
    variant?: 'default' | 'destructive'
  } = $props()
</script>

<MenuPrimitive.Item
  bind:ref
  data-slot="dropdown-menu-item"
  data-inset={inset}
  data-variant={variant}
  class={cn(dropdownMenuItemClassName, className)}
  {...restProps}
/>
