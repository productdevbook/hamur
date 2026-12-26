<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Menu as MenuPrimitive } from '@hamur/ui-svelte/menu'
  import { dropdownMenuInputClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof MenuPrimitive.Input> = $props()
</script>

<MenuPrimitive.Input
  bind:ref
  data-slot="dropdown-menu-input"
  class={cn(dropdownMenuInputClassName, className)}
  {...restProps}
/>
