<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { alertDialogMediaClassName } from '../../styles/alert-dialog.ts'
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
  data-slot="alert-dialog-media"
  class={cn(alertDialogMediaClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
