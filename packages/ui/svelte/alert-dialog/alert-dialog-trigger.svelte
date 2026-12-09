<script lang="ts">
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogTriggerProps,
  } from '@hamur/ui-svelte/alert-dialog'

  let { ref = $bindable(null), ...restProps }: AlertDialogTriggerProps = $props()
</script>

<AlertDialogPrimitive.Trigger bind:ref data-slot="alert-dialog-trigger" {...restProps} />
