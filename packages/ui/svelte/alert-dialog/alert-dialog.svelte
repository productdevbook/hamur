<script lang="ts">
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogRootProps,
  } from '@hamur/ui-svelte/alert-dialog'

  let restProps: AlertDialogRootProps = $props()
</script>

<AlertDialogPrimitive.Root {...restProps} />
