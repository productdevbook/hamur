<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { dropdownMenuSubContentClassName } from '../../styles/dropdown-menu.ts'
  import { cn } from '../../styles/utils.ts'
  import DropdownMenuContent from './dropdown-menu-content.svelte'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    alignOffset = -3,
    side = 'right',
    sideOffset = 0,
    ...restProps
  }: ComponentProps<typeof DropdownMenuContent> = $props()
</script>

<DropdownMenuContent
  bind:ref
  data-slot="dropdown-menu-sub-content"
  class={cn(dropdownMenuSubContentClassName, className)}
  {align}
  {alignOffset}
  {side}
  {sideOffset}
  {...restProps}
/>
