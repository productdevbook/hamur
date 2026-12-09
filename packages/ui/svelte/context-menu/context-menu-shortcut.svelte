<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { contextMenuShortcutClassName } from '../../styles/context-menu.ts'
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
  data-slot="context-menu-shortcut"
  class={cn(contextMenuShortcutClassName, className)}
  {...restProps}
>
  {@render children?.()}
</span>
