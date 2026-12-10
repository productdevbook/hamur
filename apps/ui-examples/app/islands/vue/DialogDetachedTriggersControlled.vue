<script setup lang="ts">
import { ref } from 'vue'
import { Dialog } from '@hamur/ui-vue/dialog'
import type { DialogChangeEventDetails } from '@hamur/ui-vue/dialog'

const demoDialog = Dialog.createHandle<number>()

const open = ref(false)
const triggerId = ref<string | null>(null)

function handleOpenChange(isOpen: boolean, eventDetails: DialogChangeEventDetails) {
  open.value = isOpen
  triggerId.value = eventDetails.trigger?.id ?? null
}

function openProgrammatically() {
  triggerId.value = 'trigger-2'
  open.value = true
}
</script>

<template>
  <div class="button-row">
    <Dialog.Trigger class="button" :handle="demoDialog" id="trigger-1" :payload="1">
      Open 1
    </Dialog.Trigger>
    <Dialog.Trigger class="button" :handle="demoDialog" id="trigger-2" :payload="2">
      Open 2
    </Dialog.Trigger>
    <Dialog.Trigger class="button" :handle="demoDialog" id="trigger-3" :payload="3">
      Open 3
    </Dialog.Trigger>
    <button class="button" type="button" @click="openProgrammatically">
      Open programmatically
    </button>
  </div>

  <Dialog.Root
    v-slot="{ payload }"
    :handle="demoDialog"
    :open="open"
    :trigger-id="triggerId"
    @open-change="handleOpenChange"
  >
    <Dialog.Portal>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog">
        <Dialog.Title v-if="payload !== undefined" class="dialog-title">
          Dialog {{ payload }}
        </Dialog.Title>
        <div class="actions">
          <Dialog.Close class="button">Close</Dialog.Close>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
