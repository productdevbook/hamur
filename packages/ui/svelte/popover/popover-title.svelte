<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popover as PopoverPrimitive,
    type PopoverTitleProps,
  } from '@hamur/ui-svelte/popover'
  import { popoverTitleClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PopoverTitleProps & { class?: ClassValue } = $props()
</script>

<PopoverPrimitive.Title
  bind:ref
  data-slot="popover-title"
  class={cn(popoverTitleClassName, className)}
  {...restProps}
/>
