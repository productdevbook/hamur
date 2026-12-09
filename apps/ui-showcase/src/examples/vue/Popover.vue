<script setup lang="ts">
import { Popover } from '@hamur/ui-vue/popover'
import { play } from '../play'
</script>

<template>
  <Popover.Root v-bind="play('Root')">
    <Popover.Trigger class="button" v-bind="play('Trigger')">Notifications</Popover.Trigger>
    <Popover.Portal v-bind="play('Portal')">
      <Popover.Positioner :side-offset="8" v-bind="play('Positioner')">
        <Popover.Popup class="popover" v-bind="play('Popup')">
          <Popover.Arrow class="arrow" v-bind="play('Arrow')" />
          <Popover.Title class="popover-title" v-bind="play('Title')">Notifications</Popover.Title>
          <Popover.Description class="muted" v-bind="play('Description')"
            >You are all caught up.</Popover.Description
          >
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
</template>
