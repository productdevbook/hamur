<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogDescriptionProps,
  } from '@hamur/ui-svelte/alert-dialog'
  import { alertDialogDescriptionClassName } from '../../styles/alert-dialog.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlertDialogDescriptionProps & { class?: ClassValue } = $props()
</script>

<AlertDialogPrimitive.Description
  bind:ref
  data-slot="alert-dialog-description"
  class={cn(alertDialogDescriptionClassName, className)}
  {...restProps}
/>
