<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Dialog as DialogPrimitive, type DialogPopupProps } from '@hamur/ui-svelte/dialog'
  import {
    dialogCloseLabelClassName,
    dialogContentClassName,
    dialogContentCloseClassName,
  } from '../../styles/dialog.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'
  import DialogOverlay from './dialog-overlay.svelte'
  import DialogPortal from './dialog-portal.svelte'

  let {
    ref = $bindable(null),
    class: className,
    showCloseButton = true,
    children,
    ...restProps
  }: DialogPopupProps & { class?: ClassValue; showCloseButton?: boolean } = $props()
</script>

<DialogPortal>
  <DialogOverlay />
  <DialogPrimitive.Popup
    bind:ref
    data-slot="dialog-content"
    class={cn(dialogContentClassName, className)}
    {...restProps}
  >
    {@render children?.()}
    {#if showCloseButton}
      <DialogPrimitive.Close data-slot="dialog-close">
        {#snippet render(props)}
          <Button {...props} variant="ghost" class={dialogContentCloseClassName} size="icon-sm" />
        {/snippet}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
        <span class={dialogCloseLabelClassName}>Close</span>
      </DialogPrimitive.Close>
    {/if}
  </DialogPrimitive.Popup>
</DialogPortal>
