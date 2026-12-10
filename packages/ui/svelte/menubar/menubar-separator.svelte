<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarSeparatorClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuSeparator } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof DropdownMenuSeparator> = $props()
</script>

<DropdownMenuSeparator
  bind:ref
  data-slot="menubar-separator"
  class={cn(menubarSeparatorClassName, className)}
  {...restProps}
/>
