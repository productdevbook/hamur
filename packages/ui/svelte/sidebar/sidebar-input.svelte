<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { sidebarInputClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Input } from '../input'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof Input> = $props()
</script>

<Input
  bind:ref
  data-slot="sidebar-input"
  data-sidebar="input"
  class={cn(sidebarInputClassName, className)}
  {...restProps}
/>
