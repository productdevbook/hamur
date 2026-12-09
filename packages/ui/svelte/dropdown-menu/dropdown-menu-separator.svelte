<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuSeparatorProps } from '@hamur/ui-svelte/menu'
  import { dropdownMenuSeparatorClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MenuSeparatorProps & { class?: ClassValue } = $props()
</script>

<MenuPrimitive.Separator
  bind:ref
  data-slot="dropdown-menu-separator"
  class={cn(dropdownMenuSeparatorClassName, className)}
  {...restProps}
/>
