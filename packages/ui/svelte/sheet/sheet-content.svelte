<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Dialog as SheetPrimitive, type DialogPopupProps } from '@hamur/ui-svelte/dialog'
  import {
    sheetCloseLabelClassName,
    sheetContentClassName,
    sheetContentCloseClassName,
    sheetOverlayClassName,
  } from '../../styles/sheet.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // React's `SheetPortal` and `SheetOverlay` are not exported, so they are written here.
  let {
    ref = $bindable(null),
    class: className,
    side = 'right',
    showCloseButton = true,
    children,
    ...restProps
  }: DialogPopupProps & {
    class?: ClassValue
    side?: 'top' | 'right' | 'bottom' | 'left'
    showCloseButton?: boolean
  } = $props()
</script>

<SheetPrimitive.Portal data-slot="sheet-portal">
  <SheetPrimitive.Backdrop data-slot="sheet-overlay" class={sheetOverlayClassName} />
  <SheetPrimitive.Popup
    bind:ref
    data-slot="sheet-content"
    data-side={side}
    class={cn(sheetContentClassName, className)}
    {...restProps}
  >
    {@render children?.()}
    {#if showCloseButton}
      <SheetPrimitive.Close data-slot="sheet-close">
        {#snippet render(props)}
          <Button {...props} variant="ghost" class={sheetContentCloseClassName} size="icon-sm" />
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
        <span class={sheetCloseLabelClassName}>Close</span>
      </SheetPrimitive.Close>
    {/if}
  </SheetPrimitive.Popup>
</SheetPrimitive.Portal>
