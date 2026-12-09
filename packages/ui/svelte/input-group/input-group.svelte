<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { inputGroupClassName } from '../../styles/input-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div
  bind:this={ref}
  role="group"
  data-slot="input-group"
  class={cn(inputGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
