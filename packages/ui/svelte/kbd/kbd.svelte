<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { kbdClassName } from '../../styles/kbd.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLElement> & { ref?: HTMLElement | null } = $props()
</script>

<kbd
  bind:this={ref}
  data-slot="kbd"
  class={cn(kbdClassName, className)}
  {...restProps}
>
  {@render children?.()}
</kbd>
