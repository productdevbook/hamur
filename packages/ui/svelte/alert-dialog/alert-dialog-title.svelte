<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogTitleProps,
  } from '@hamur/ui-svelte/alert-dialog'
  import { alertDialogTitleClassName } from '../../styles/alert-dialog.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlertDialogTitleProps & { class?: ClassValue } = $props()
</script>

<AlertDialogPrimitive.Title
  bind:ref
  data-slot="alert-dialog-title"
  class={cn(alertDialogTitleClassName, className)}
  {...restProps}
/>
