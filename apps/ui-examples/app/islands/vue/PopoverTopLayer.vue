<script setup lang="ts">
import { Popover } from '@hamur/ui-vue/popover'
</script>

<template>
  <div :style="{ overflow: 'hidden', transform: 'translateZ(0)', padding: '8px' }">
    <Popover.Root>
      <Popover.Trigger class="button">Notifications</Popover.Trigger>
      <Popover.Positioner :side-offset="8">
        <Popover.Popup class="popover">
          <Popover.Arrow class="arrow" />
          <Popover.Title class="popover-title">Notifications</Popover.Title>
          <Popover.Description class="muted">
            Written without a Portal, so it stays here and opens in the top layer.
          </Popover.Description>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Root>
  </div>
</template>
