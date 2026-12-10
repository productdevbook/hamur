<script setup lang="ts">
import { useId, useTemplateRef } from 'vue'
import { Dialog } from '@hamur/ui-vue/dialog'

const initialFocus = useTemplateRef<HTMLInputElement>('initialFocus')
const finalFocus = useTemplateRef<HTMLButtonElement>('finalFocus')
const nameId = useId()
const feedbackId = useId()
</script>

<template>
  <div class="button-row">
    <Dialog.Root>
      <Dialog.Trigger class="button">Open feedback</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop class="backdrop" />
        <Dialog.Popup
          class="dialog"
          :initial-focus="() => initialFocus"
          :final-focus="() => finalFocus"
        >
          <div class="dialog-intro">
            <Dialog.Title class="dialog-title">Feedback form</Dialog.Title>
            <Dialog.Description class="muted">Your feedback means a lot to us.</Dialog.Description>
          </div>
          <div class="dialog-fields">
            <div class="field">
              <label :for="nameId">Full name</label>
              <input :id="nameId" placeholder="Enter your name" class="input" />
            </div>
            <div class="field">
              <label :for="feedbackId">Feedback</label>
              <input
                :id="feedbackId"
                ref="initialFocus"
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
    <button ref="finalFocus" type="button" class="button">Final focus</button>
  </div>
</template>
