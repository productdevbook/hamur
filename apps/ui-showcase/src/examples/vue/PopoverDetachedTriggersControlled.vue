<script setup lang="ts">
import { ref } from 'vue'
import { Popover, type PopoverChangeEventDetails } from '@hamur/ui-vue/popover'

const demoPopover = Popover.createHandle()

const open = ref(false)
const triggerId = ref<string | null>(null)

const handleOpenChange = (isOpen: boolean, eventDetails: PopoverChangeEventDetails) => {
  open.value = isOpen
  triggerId.value = eventDetails.trigger?.id ?? null
}

function openProgrammatically() {
  triggerId.value = 'trigger-2'
  open.value = true
}
</script>

<template>
  <div class="row">
    <Popover.Trigger class="button" :handle="demoPopover" id="trigger-1">Trigger 1</Popover.Trigger>

    <Popover.Trigger class="button" :handle="demoPopover" id="trigger-2">Trigger 2</Popover.Trigger>

    <Popover.Trigger class="button" :handle="demoPopover" id="trigger-3">Trigger 3</Popover.Trigger>

    <button type="button" class="button" @click="openProgrammatically">
      Open programmatically
    </button>
  </div>

  <Popover.Root
    :handle="demoPopover"
    :open="open"
    :trigger-id="triggerId"
    @open-change="handleOpenChange"
  >
    <Popover.Portal>
      <Popover.Positioner :side-offset="8">
        <Popover.Popup class="popover">
          <Popover.Arrow class="arrow" />
          <Popover.Title class="popover-title">Notifications</Popover.Title>
          <Popover.Description class="muted">You are all caught up. Good job!</Popover.Description>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
</template>
