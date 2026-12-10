<script setup lang="ts">
import { AlertDialog } from '@hamur/ui-vue/alert-dialog'
import { play } from '../play'
</script>

<template>
  <AlertDialog.Root v-bind="play('Root')">
    <AlertDialog.Trigger class="button danger" v-bind="play('Trigger')"
      >Delete project</AlertDialog.Trigger
    >
    <AlertDialog.Portal v-bind="play('Portal')">
      <AlertDialog.Backdrop class="backdrop" v-bind="play('Backdrop')" />
      <AlertDialog.Popup class="dialog" v-bind="play('Popup')">
        <AlertDialog.Title class="dialog-title" v-bind="play('Title')"
          >Delete this project?</AlertDialog.Title
        >
        <AlertDialog.Description class="muted" v-bind="play('Description')">
          All of its files and settings will be removed for everyone.
        </AlertDialog.Description>
        <div class="actions">
          <AlertDialog.Close class="button" v-bind="play('Close')">Cancel</AlertDialog.Close>
          <AlertDialog.Close class="button danger" v-bind="play('Close')">Delete</AlertDialog.Close>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
</template>
