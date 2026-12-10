<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { itemDescriptionClassName } from '../../styles/item.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLParagraphElement> & { ref?: HTMLElement | null } = $props()
</script>

<p
  bind:this={ref}
  data-slot="item-description"
  class={cn(itemDescriptionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</p>
