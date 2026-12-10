<script setup lang="ts">
import { ref } from 'vue'
import { Popconfirm } from '@hamur/ui-vue/popconfirm'
import { play } from './_play'

const status = ref('Nothing deleted yet')

function remove() {
  return new Promise<void>((resolve) => {
    setTimeout(() => {
      status.value = 'Deleted'
      resolve()
    }, 1200)
  })
}
</script>

<template>
  <div class="stack">
    <Popconfirm.Root :on-confirm="remove" v-bind="play('Root')">
      <Popconfirm.Trigger class="button danger" v-bind="play('Trigger')">Delete</Popconfirm.Trigger>
      <Popconfirm.Portal v-bind="play('Portal')">
        <Popconfirm.Positioner :side-offset="8" v-bind="play('Positioner')">
          <Popconfirm.Popup class="popover" v-bind="play('Popup')">
            <Popconfirm.Arrow class="arrow" v-bind="play('Arrow')" />
            <Popconfirm.Title class="popover-title" v-bind="play('Title')"
              >Delete this item?</Popconfirm.Title
            >
            <Popconfirm.Description class="muted" v-bind="play('Description')"
              >Deleting takes a moment. You can still cancel.</Popconfirm.Description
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
    <p class="muted">{{ status }}</p>
  </div>
</template>
