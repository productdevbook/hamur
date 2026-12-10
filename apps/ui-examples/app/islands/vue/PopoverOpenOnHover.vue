<script setup lang="ts">
import { Popover } from '@hamur/ui-vue/popover'
</script>

<template>
  <Popover.Root>
    <Popover.Trigger open-on-hover class="button">Notifications</Popover.Trigger>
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
