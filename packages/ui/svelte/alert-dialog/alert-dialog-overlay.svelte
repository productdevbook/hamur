<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogBackdropProps,
  } from '@hamur/ui-svelte/alert-dialog'
  import { alertDialogOverlayClassName } from '../../styles/alert-dialog.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlertDialogBackdropProps & { class?: ClassValue } = $props()
</script>

<AlertDialogPrimitive.Backdrop
  bind:ref
  data-slot="alert-dialog-overlay"
  class={cn(alertDialogOverlayClassName, className)}
  {...restProps}
/>
