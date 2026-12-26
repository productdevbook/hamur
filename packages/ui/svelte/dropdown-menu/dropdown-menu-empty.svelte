<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Menu as MenuPrimitive } from '@hamur/ui-svelte/menu'
  import { dropdownMenuEmptyClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof MenuPrimitive.Empty> = $props()
</script>

<MenuPrimitive.Empty
  bind:ref
  data-slot="dropdown-menu-empty"
  class={cn(dropdownMenuEmptyClassName, className)}
  {...restProps}
/>
