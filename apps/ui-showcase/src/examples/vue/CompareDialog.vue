<script setup lang="ts">
import { Dialog } from '@hamur/ui-vue/dialog'
import type { DialogChangeEventDetails } from '@hamur/ui-vue/dialog'

// Controlled: the compare page owns `open` and hears every change with its reason.
defineProps<{ open: boolean; container: HTMLElement }>()
const emit = defineEmits<{ openChange: [open: boolean, details: DialogChangeEventDetails] }>()
</script>

<template>
  <Dialog.Root
    :open="open"
    :modal="false"
    disable-pointer-dismissal
    @open-change="(next, details) => emit('openChange', next, details)"
  >
    <Dialog.Trigger class="button">Open dialog</Dialog.Trigger>
    <Dialog.Portal :container="container" keep-mounted>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog">
        <Dialog.Title class="dialog-title">Discard draft?</Dialog.Title>
        <Dialog.Description class="muted">
          Your changes will be lost. This cannot be undone.
        </Dialog.Description>
        <div class="actions">
          <Dialog.Close class="button">Keep editing</Dialog.Close>
          <Dialog.Close class="button danger">Discard</Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
