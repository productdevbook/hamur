<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popover as PopoverPrimitive,
    type PopoverDescriptionProps,
  } from '@hamur/ui-svelte/popover'
  import { popoverDescriptionClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PopoverDescriptionProps & { class?: ClassValue } = $props()
</script>

<PopoverPrimitive.Description
  bind:ref
  data-slot="popover-description"
  class={cn(popoverDescriptionClassName, className)}
  {...restProps}
/>
