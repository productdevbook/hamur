<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { avatarGroupClassName } from '../../styles/avatar.ts'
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
  data-slot="avatar-group"
  class={cn(avatarGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
