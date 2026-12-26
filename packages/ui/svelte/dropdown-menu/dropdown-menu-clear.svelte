<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Menu as MenuPrimitive } from '@hamur/ui-svelte/menu'
  import { dropdownMenuClearClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof MenuPrimitive.Clear> = $props()
</script>

<MenuPrimitive.Clear
  bind:ref
  data-slot="dropdown-menu-clear"
  class={cn(dropdownMenuClearClassName, className)}
  {...restProps}
/>
