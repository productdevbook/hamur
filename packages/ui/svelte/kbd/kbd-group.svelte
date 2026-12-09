<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { kbdGroupClassName } from '../../styles/kbd.ts'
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
  data-slot="kbd-group"
  class={cn(kbdGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</kbd>
