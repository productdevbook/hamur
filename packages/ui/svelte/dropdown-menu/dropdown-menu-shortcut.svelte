<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { dropdownMenuShortcutClassName } from '../../styles/dropdown-menu.ts'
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
  data-slot="dropdown-menu-shortcut"
  class={cn(dropdownMenuShortcutClassName, className)}
  {...restProps}
>
  {@render children?.()}
</span>
