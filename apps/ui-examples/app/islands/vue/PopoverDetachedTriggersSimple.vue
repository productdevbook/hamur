<script setup lang="ts">
import { Popover } from '@hamur/ui-vue/popover'

const demoPopover = Popover.createHandle()
</script>

<template>
  <Popover.Trigger class="button" :handle="demoPopover">Notifications</Popover.Trigger>

  <Popover.Root :handle="demoPopover">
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
