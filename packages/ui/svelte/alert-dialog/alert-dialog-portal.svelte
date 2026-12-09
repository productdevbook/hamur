<script lang="ts">
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogPortalProps,
  } from '@hamur/ui-svelte/alert-dialog'

  let { ref = $bindable(null), ...restProps }: AlertDialogPortalProps = $props()
</script>

<AlertDialogPrimitive.Portal bind:ref data-slot="alert-dialog-portal" {...restProps} />
