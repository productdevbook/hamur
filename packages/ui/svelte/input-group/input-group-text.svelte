<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { inputGroupTextClassName } from '../../styles/input-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLSpanElement> & { ref?: HTMLElement | null } = $props()
</script>

<span bind:this={ref} class={cn(inputGroupTextClassName, className)} {...restProps}>
  {@render children?.()}
</span>
