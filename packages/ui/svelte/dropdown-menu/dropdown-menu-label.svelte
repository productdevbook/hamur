<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menu as MenuPrimitive, type MenuGroupLabelProps } from '@hamur/ui-svelte/menu'
  import { dropdownMenuLabelClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    ...restProps
  }: MenuGroupLabelProps & { class?: ClassValue; inset?: boolean } = $props()
</script>

<MenuPrimitive.GroupLabel
  bind:ref
  data-slot="dropdown-menu-label"
  data-inset={inset}
  class={cn(dropdownMenuLabelClassName, className)}
  {...restProps}
/>
