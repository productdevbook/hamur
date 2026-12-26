<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Menu as MenuPrimitive } from '@hamur/ui-svelte/menu'
  import { dropdownMenuListClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof MenuPrimitive.List> = $props()
</script>

<MenuPrimitive.List
  bind:ref
  data-slot="dropdown-menu-list"
  class={cn(dropdownMenuListClassName, className)}
  {...restProps}
/>
