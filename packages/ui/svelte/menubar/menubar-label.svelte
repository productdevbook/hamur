<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarLabelClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuLabel } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    inset,
    ...restProps
  }: ComponentProps<typeof DropdownMenuLabel> = $props()
</script>

<DropdownMenuLabel
  bind:ref
  data-slot="menubar-label"
  data-inset={inset}
  class={cn(menubarLabelClassName, className)}
  {...restProps}
/>
