<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Popover as PopoverPrimitive } from '@hamur/ui-svelte/popover'
  import { buttonVariants } from '../button'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof PopoverPrimitive.Close> = $props()
</script>

<PopoverPrimitive.Close
  bind:ref
  data-slot="popover-close"
  class={cn(buttonVariants(), className)}
  {...restProps}
/>
