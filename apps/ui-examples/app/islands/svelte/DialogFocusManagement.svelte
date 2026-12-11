<script lang="ts">
  import { Dialog } from '@hamur/ui-svelte/dialog'

  let initialFocus = $state<HTMLInputElement | null>(null)
  let finalFocus = $state<HTMLButtonElement | null>(null)
  const id = $props.id()
  const nameId = `${id}-name`
  const feedbackId = `${id}-feedback`
</script>

<div class="button-row">
  <Dialog.Root>
    <Dialog.Trigger class="button">Open feedback</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog" initialFocus={() => initialFocus} finalFocus={() => finalFocus}>
        <div class="dialog-intro">
          <Dialog.Title class="dialog-title">Feedback form</Dialog.Title>
          <Dialog.Description class="muted">Your feedback means a lot to us.</Dialog.Description>
        </div>
        <div class="dialog-fields">
          <div class="field">
            <label for={nameId}>Full name</label>
            <input id={nameId} placeholder="Enter your name" class="input" />
          </div>
          <div class="field">
            <label for={feedbackId}>Feedback</label>
            <input
              id={feedbackId}
              bind:this={initialFocus}
              required
              placeholder="Enter your feedback"
              class="input"
            />
          </div>
        </div>
        <div class="actions">
          <Dialog.Close class="button">Close</Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
  <button bind:this={finalFocus} type="button" class="button">Final focus</button>
</div>
