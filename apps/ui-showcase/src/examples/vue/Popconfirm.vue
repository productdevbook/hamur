<script setup lang="ts">
import { Popconfirm } from '@hamur/ui-vue/popconfirm'
import { play } from '../play'
</script>

<template>
  <Popconfirm.Root v-bind="play('Root')">
    <Popconfirm.Trigger class="button danger" v-bind="play('Trigger')">Delete</Popconfirm.Trigger>
    <Popconfirm.Portal v-bind="play('Portal')">
      <Popconfirm.Positioner :side-offset="8" v-bind="play('Positioner')">
        <Popconfirm.Popup class="popover" v-bind="play('Popup')">
          <Popconfirm.Arrow class="arrow" v-bind="play('Arrow')" />
          <Popconfirm.Title class="popover-title" v-bind="play('Title')"
            >Delete this item?</Popconfirm.Title
          >
          <Popconfirm.Description class="muted" v-bind="play('Description')"
            >This cannot be undone.</Popconfirm.Description
          >
          <div class="actions">
            <Popconfirm.Cancel class="button" v-bind="play('Cancel')">Cancel</Popconfirm.Cancel>
            <Popconfirm.Confirm class="button danger" v-bind="play('Confirm')"
              >Delete</Popconfirm.Confirm
            >
          </div>
        </Popconfirm.Popup>
      </Popconfirm.Positioner>
    </Popconfirm.Portal>
  </Popconfirm.Root>
</template>
