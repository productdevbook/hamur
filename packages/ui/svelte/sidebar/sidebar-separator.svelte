<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { sidebarSeparatorClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Separator } from '../separator'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof Separator> = $props()
</script>

<Separator
  bind:ref
  data-slot="sidebar-separator"
  data-sidebar="separator"
  class={cn(sidebarSeparatorClassName, className)}
  {...restProps}
/>
