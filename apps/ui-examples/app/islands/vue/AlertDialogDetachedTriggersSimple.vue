<script setup lang="ts">
import { AlertDialog } from '@hamur/ui-vue/alert-dialog'

const demoAlertDialog = AlertDialog.createHandle()
</script>

<template>
  <AlertDialog.Trigger class="button danger" :handle="demoAlertDialog">
    Discard draft
  </AlertDialog.Trigger>

  <AlertDialog.Root :handle="demoAlertDialog">
    <AlertDialog.Portal>
      <AlertDialog.Backdrop class="backdrop" />
      <AlertDialog.Popup class="dialog">
        <div class="dialog-intro">
          <AlertDialog.Title class="dialog-title">Discard draft?</AlertDialog.Title>
          <AlertDialog.Description class="muted">
            This action cannot be undone.
          </AlertDialog.Description>
        </div>
        <div class="actions">
          <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
          <AlertDialog.Close class="button danger">Discard</AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
</template>
