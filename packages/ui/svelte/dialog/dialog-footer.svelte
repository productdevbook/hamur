<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { Dialog as DialogPrimitive } from '@hamur/ui-svelte/dialog'
  import { dialogFooterClassName } from '../../styles/dialog.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    showCloseButton = false,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null; showCloseButton?: boolean } =
    $props()
</script>

<div
  bind:this={ref}
  data-slot="dialog-footer"
  class={cn(dialogFooterClassName, className)}
  {...restProps}
>
  {@render children?.()}
  {#if showCloseButton}
    <DialogPrimitive.Close data-slot="button">
      {#snippet render(props)}
        <Button {...props} variant="outline" />
      {/snippet}
      Close
    </DialogPrimitive.Close>
  {/if}
</div>
