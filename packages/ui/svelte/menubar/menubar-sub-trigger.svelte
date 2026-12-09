<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarSubTriggerClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuSubTrigger } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    ...restProps
  }: ComponentProps<typeof DropdownMenuSubTrigger> = $props()
</script>

<DropdownMenuSubTrigger
  bind:ref
  data-slot="menubar-sub-trigger"
  data-inset={inset}
  class={cn(menubarSubTriggerClassName, className)}
  {...restProps}
/>
