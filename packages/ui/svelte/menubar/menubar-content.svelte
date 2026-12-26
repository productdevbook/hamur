<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarContentClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuContent } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    alignOffset = -4,
    sideOffset = 8,
    positionerProps,
    ...restProps
  }: ComponentProps<typeof DropdownMenuContent> = $props()
</script>

<DropdownMenuContent
  bind:ref
  {positionerProps}
  data-slot="menubar-content"
  {align}
  {alignOffset}
  {sideOffset}
  class={cn(menubarContentClassName, className)}
  {...restProps}
/>
