<script lang="ts" module>
  import { AlertDialog } from '@hamur/ui-svelte/alert-dialog'
  import type { AlertDialogChangeEventDetails } from '@hamur/ui-svelte/alert-dialog'

  type AlertPayload = { message: string }

  const demoAlertDialog = AlertDialog.createHandle<AlertPayload>()
</script>

<script lang="ts">
  let open = $state(false)
  let triggerId = $state<string | null>(null)

  function handleOpenChange(isOpen: boolean, eventDetails: AlertDialogChangeEventDetails) {
    open = isOpen
    triggerId = eventDetails.trigger?.id ?? null
  }
</script>

<div class="button-row">
  <AlertDialog.Trigger
    class="button danger"
    handle={demoAlertDialog}
    id="alert-trigger-1"
    payload={{ message: 'Discard draft?' }}
  >
    Discard
  </AlertDialog.Trigger>
  <AlertDialog.Trigger
    class="button danger"
    handle={demoAlertDialog}
    id="alert-trigger-2"
    payload={{ message: 'Delete project?' }}
  >
    Delete
  </AlertDialog.Trigger>
  <AlertDialog.Trigger
    class="button"
    handle={demoAlertDialog}
    id="alert-trigger-3"
    payload={{ message: 'Sign out?' }}
  >
    Sign out
  </AlertDialog.Trigger>
  <button
    class="button"
    type="button"
    onclick={() => {
      triggerId = 'alert-trigger-2'
      open = true
    }}
  >
    Open programmatically
  </button>
</div>

<AlertDialog.Root handle={demoAlertDialog} {open} onOpenChange={handleOpenChange} {triggerId}>
  {#snippet children({ payload }: { payload: AlertPayload | undefined })}
    <AlertDialog.Portal>
      <AlertDialog.Backdrop class="backdrop" />
      <AlertDialog.Popup class="dialog">
        <div class="dialog-intro">
          <AlertDialog.Title class="dialog-title">{payload?.message ?? 'Are you sure?'}</AlertDialog.Title>
          <AlertDialog.Description class="muted">This action cannot be undone.</AlertDialog.Description>
        </div>
        <div class="actions">
          <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
          <AlertDialog.Close class="button danger">Confirm</AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  {/snippet}
</AlertDialog.Root>
