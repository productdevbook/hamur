<script setup lang="ts">
import { Dialog } from '@hamur/ui-vue/dialog'
import { play } from '../play'
</script>

<template>
  <Dialog.Root v-bind="play('Root')">
    <Dialog.Trigger class="button" v-bind="play('Trigger')">Open dialog</Dialog.Trigger>
    <Dialog.Portal v-bind="play('Portal')">
      <Dialog.Backdrop class="backdrop" v-bind="play('Backdrop')" />
      <Dialog.Popup class="dialog" v-bind="play('Popup')">
        <Dialog.Title class="dialog-title" v-bind="play('Title')">Discard draft?</Dialog.Title>
        <Dialog.Description class="muted" v-bind="play('Description')">
          Your changes will be lost. This cannot be undone.
        </Dialog.Description>
        <div class="actions">
          <Dialog.Close class="button" v-bind="play('Close')">Keep editing</Dialog.Close>
          <Dialog.Close class="button danger" v-bind="play('Close')">Discard</Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
