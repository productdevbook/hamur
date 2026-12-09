<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarItemClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuItem } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    variant = 'default',
    ...restProps
  }: ComponentProps<typeof DropdownMenuItem> = $props()
</script>

<DropdownMenuItem
  bind:ref
  data-slot="menubar-item"
  data-inset={inset}
  data-variant={variant}
  class={cn(menubarItemClassName, className)}
  {...restProps}
/>
