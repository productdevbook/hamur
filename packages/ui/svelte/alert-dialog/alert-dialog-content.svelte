<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogPopupProps,
  } from '@hamur/ui-svelte/alert-dialog'
  import { alertDialogContentClassName } from '../../styles/alert-dialog.ts'
  import { cn } from '../../styles/utils.ts'
  import AlertDialogOverlay from './alert-dialog-overlay.svelte'
  import AlertDialogPortal from './alert-dialog-portal.svelte'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    ...restProps
  }: AlertDialogPopupProps & { class?: ClassValue; size?: 'default' | 'sm' } = $props()
</script>

<AlertDialogPortal>
  <AlertDialogOverlay />
  <AlertDialogPrimitive.Popup
    bind:ref
    data-slot="alert-dialog-content"
    data-size={size}
    class={cn(alertDialogContentClassName, className)}
    {...restProps}
  />
</AlertDialogPortal>
