<script setup lang="ts">
import { ref } from 'vue'
import { AlertDialog } from '@hamur/ui-vue/alert-dialog'
import type { AlertDialogChangeEventDetails } from '@hamur/ui-vue/alert-dialog'

type AlertPayload = { message: string }

const demoAlertDialog = AlertDialog.createHandle<AlertPayload>()

const open = ref(false)
const triggerId = ref<string | null>(null)

function handleOpenChange(isOpen: boolean, eventDetails: AlertDialogChangeEventDetails) {
  open.value = isOpen
  triggerId.value = eventDetails.trigger?.id ?? null
}

function openProgrammatically() {
  triggerId.value = 'alert-trigger-2'
  open.value = true
}
</script>

<template>
  <div class="button-row">
    <AlertDialog.Trigger
      class="button danger"
      :handle="demoAlertDialog"
      id="alert-trigger-1"
      :payload="{ message: 'Discard draft?' }"
    >
      Discard
    </AlertDialog.Trigger>
    <AlertDialog.Trigger
      class="button danger"
      :handle="demoAlertDialog"
      id="alert-trigger-2"
      :payload="{ message: 'Delete project?' }"
    >
      Delete
    </AlertDialog.Trigger>
    <AlertDialog.Trigger
      class="button"
      :handle="demoAlertDialog"
      id="alert-trigger-3"
      :payload="{ message: 'Sign out?' }"
    >
      Sign out
    </AlertDialog.Trigger>
    <button class="button" type="button" @click="openProgrammatically">
      Open programmatically
    </button>
  </div>

  <AlertDialog.Root
    v-slot="{ payload }"
    :handle="demoAlertDialog"
    :open="open"
    :trigger-id="triggerId"
    @open-change="handleOpenChange"
  >
    <AlertDialog.Portal>
      <AlertDialog.Backdrop class="backdrop" />
      <AlertDialog.Popup class="dialog">
        <div class="dialog-intro">
          <AlertDialog.Title class="dialog-title">
            {{ (payload as AlertPayload | undefined)?.message ?? 'Are you sure?' }}
          </AlertDialog.Title>
          <AlertDialog.Description class="muted">
            This action cannot be undone.
          </AlertDialog.Description>
        </div>
        <div class="actions">
          <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
          <AlertDialog.Close class="button danger">Confirm</AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
</template>
