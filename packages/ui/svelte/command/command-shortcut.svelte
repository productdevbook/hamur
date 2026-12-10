<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { commandShortcutClassName } from '../../styles/command.ts'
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
  data-slot="command-shortcut"
  class={cn(commandShortcutClassName, className)}
  {...restProps}
>
  {@render children?.()}
</span>
