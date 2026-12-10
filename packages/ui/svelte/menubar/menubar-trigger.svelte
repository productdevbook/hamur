<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarTriggerClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuTrigger } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof DropdownMenuTrigger> = $props()
</script>

<DropdownMenuTrigger
  bind:ref
  data-slot="menubar-trigger"
  class={cn(menubarTriggerClassName, className)}
  {...restProps}
/>
