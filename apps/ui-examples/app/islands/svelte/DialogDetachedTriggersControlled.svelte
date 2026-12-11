<script lang="ts" module>
  import { Dialog } from '@hamur/ui-svelte/dialog'
  import type { DialogChangeEventDetails } from '@hamur/ui-svelte/dialog'

  const demoDialog = Dialog.createHandle<number>()
</script>

<script lang="ts">
  let open = $state(false)
  let triggerId = $state<string | null>(null)

  function handleOpenChange(isOpen: boolean, eventDetails: DialogChangeEventDetails) {
    open = isOpen
    triggerId = eventDetails.trigger?.id ?? null
  }
</script>

<div class="button-row">
  <Dialog.Trigger class="button" handle={demoDialog} id="trigger-1" payload={1}>Open 1</Dialog.Trigger>
  <Dialog.Trigger class="button" handle={demoDialog} id="trigger-2" payload={2}>Open 2</Dialog.Trigger>
  <Dialog.Trigger class="button" handle={demoDialog} id="trigger-3" payload={3}>Open 3</Dialog.Trigger>
  <button
    class="button"
    type="button"
    onclick={() => {
      triggerId = 'trigger-2'
      open = true
    }}
  >
    Open programmatically
  </button>
</div>

<Dialog.Root handle={demoDialog} {open} onOpenChange={handleOpenChange} {triggerId}>
  {#snippet children({ payload })}
    <Dialog.Portal>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog">
        {#if payload !== undefined}
          <Dialog.Title class="dialog-title">Dialog {payload}</Dialog.Title>
        {/if}
        <div class="actions">
          <Dialog.Close class="button">Close</Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  {/snippet}
</Dialog.Root>
