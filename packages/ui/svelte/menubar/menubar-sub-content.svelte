<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarSubContentClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuSubContent } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof DropdownMenuSubContent> = $props()
</script>

<DropdownMenuSubContent
  bind:ref
  data-slot="menubar-sub-content"
  class={cn(menubarSubContentClassName, className)}
  {...restProps}
/>
