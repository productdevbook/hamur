<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { itemSeparatorClassName } from '../../styles/item.ts'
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
  data-slot="item-separator"
  orientation="horizontal"
  class={cn(itemSeparatorClassName, className)}
  {...restProps}
/>
