<script setup lang="ts">
import { ref } from 'vue'
import { Spotlight } from '@hamur/ui-vue/spotlight'
import { getHotkeyKeys } from '@hamur/ui-vue/hotkeys'
import { play } from './_play'

interface Command {
  id: string
  label: string
}

interface CommandGroup {
  value: string
  items: Command[]
}

const commands: CommandGroup[] = [
  {
    value: 'Navigation',
    items: [
      { id: 'go-dashboard', label: 'Go to Dashboard' },
      { id: 'go-projects', label: 'Go to Projects' },
      { id: 'go-settings', label: 'Go to Settings' },
    ],
  },
  {
    value: 'Actions',
    items: [
      { id: 'create-project', label: 'Create project' },
      { id: 'invite', label: 'Invite teammate' },
      { id: 'toggle-theme', label: 'Toggle theme' },
      { id: 'copy-link', label: 'Copy link' },
    ],
  },
]

const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
const keys = getHotkeyKeys('Mod+K')[0]
const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

const query = ref('')
const lastCommand = ref<Command | null>(null)
</script>

<template>
  <Spotlight.Root
    :items="commands"
    hotkey="Mod+K"
    :value="query"
    @value-change="(next: string) => (query = next)"
    v-bind="play('Root')"
  >
    <div class="stack">
      <div class="row">
        <Spotlight.Trigger class="button" v-bind="play('Trigger')">
          Open command palette <kbd aria-hidden="true">{{ shortcut }}</kbd>
        </Spotlight.Trigger>
      </div>
      <p class="muted">Last command: {{ lastCommand ? lastCommand.label : 'none' }}</p>
    </div>

    <Spotlight.Portal v-bind="play('Portal')">
      <Spotlight.Backdrop class="backdrop" v-bind="play('Backdrop')" />
      <Spotlight.Popup class="dialog" v-bind="play('Popup')">
        <Spotlight.Title class="dialog-title" v-bind="play('Title')"
          >Command palette</Spotlight.Title
        >
        <Spotlight.Description class="muted" v-bind="play('Description')">
          Type to filter. Up and Down move through the commands, Enter runs one, Escape closes.
        </Spotlight.Description>
        <label class="field">
          <span class="select-label">Search commands</span>
          <Spotlight.Input class="input" placeholder="Type a command" v-bind="play('Input')" />
        </label>
        <Spotlight.Empty v-bind="play('Empty')">
          <div class="combobox-empty">No commands match "{{ query }}".</div>
        </Spotlight.Empty>
        <Spotlight.List class="select-list" v-bind="play('List')">
          <Spotlight.Collection v-slot="group: CommandGroup" v-bind="play('Collection')">
            <Spotlight.Group
              :key="group.value"
              :items="group.items"
              class="select-group"
              v-bind="play('Group')"
            >
              <Spotlight.GroupLabel class="select-group-label" v-bind="play('GroupLabel')">{{
                group.value
              }}</Spotlight.GroupLabel>
              <Spotlight.Collection v-slot="command: Command" v-bind="play('Collection')">
                <Spotlight.Item
                  :key="command.id"
                  :value="command"
                  class="select-item plain"
                  v-bind="play('Item')"
                  @click="lastCommand = command"
                >
                  {{ command.label }}
                </Spotlight.Item>
              </Spotlight.Collection>
            </Spotlight.Group>
          </Spotlight.Collection>
        </Spotlight.List>
        <Spotlight.Status v-slot="{ count }" v-bind="play('Status')">
          <div class="combobox-status">{{ count === 1 ? '1 result' : `${count} results` }}</div>
        </Spotlight.Status>
        <div class="actions">
          <Spotlight.Close class="button" v-bind="play('Close')">Close</Spotlight.Close>
        </div>
      </Spotlight.Popup>
    </Spotlight.Portal>
  </Spotlight.Root>
</template>
