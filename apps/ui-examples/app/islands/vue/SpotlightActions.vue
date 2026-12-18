<script setup lang="ts">
import { ref } from 'vue'
import { Spotlight } from '@hamur/ui-vue/spotlight'
import { play } from './_play'

interface Command {
  id: string
  label: string
  keepOpen?: boolean
}

const commands: Command[] = [
  { id: 'larger', label: 'Increase font size', keepOpen: true },
  { id: 'smaller', label: 'Decrease font size', keepOpen: true },
  { id: 'reset', label: 'Reset font size' },
  { id: 'copy', label: 'Copy link' },
]

const nextSize = (size: number, command: Command) => {
  if (command.id === 'larger') return Math.min(24, size + 2)
  if (command.id === 'smaller') return Math.max(12, size - 2)
  if (command.id === 'reset') return 16
  return size
}

const size = ref(16)
const lastCommand = ref<Command | null>(null)

function run(command: Command) {
  lastCommand.value = command
  size.value = nextSize(size.value, command)
}
</script>

<template>
  <Spotlight.Root :items="commands" v-bind="play('Root')">
    <div class="stack">
      <div class="row">
        <Spotlight.Trigger class="button" v-bind="play('Trigger')">Open actions</Spotlight.Trigger>
      </div>
      <p class="muted">Font size: {{ size }} px</p>
      <p class="muted">Last command: {{ lastCommand ? lastCommand.label : 'none' }}</p>
    </div>

    <Spotlight.Portal v-bind="play('Portal')">
      <Spotlight.Backdrop class="backdrop" v-bind="play('Backdrop')" />
      <Spotlight.Popup class="dialog" v-bind="play('Popup')">
        <Spotlight.Title class="dialog-title" v-bind="play('Title')">Actions</Spotlight.Title>
        <Spotlight.Description class="muted" v-bind="play('Description')">
          Increase and Decrease keep the palette open; the other actions close it.
        </Spotlight.Description>
        <label class="field">
          <span class="select-label">Search actions</span>
          <Spotlight.Input class="input" placeholder="Type an action" v-bind="play('Input')" />
        </label>
        <Spotlight.List class="select-list" v-bind="play('List')">
          <Spotlight.Collection v-slot="command: Command" v-bind="play('Collection')">
            <Spotlight.Item
              :key="command.id"
              :value="command"
              :close-on-click="!command.keepOpen"
              class="select-item plain"
              v-bind="play('Item')"
              @click="run(command)"
            >
              {{ command.label }}
            </Spotlight.Item>
          </Spotlight.Collection>
        </Spotlight.List>
        <div class="actions">
          <Spotlight.Close class="button" v-bind="play('Close')">Close</Spotlight.Close>
        </div>
      </Spotlight.Popup>
    </Spotlight.Portal>
  </Spotlight.Root>
</template>
