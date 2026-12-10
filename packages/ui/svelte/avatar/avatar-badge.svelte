<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { avatarBadgeClassName } from '../../styles/avatar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLSpanElement> & { ref?: HTMLElement | null } = $props()
</script>

<span
  bind:this={ref}
  data-slot="avatar-badge"
  class={cn(avatarBadgeClassName, className)}
  {...restProps}
>
  {@render children?.()}
</span>
