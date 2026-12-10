<script setup lang="ts">
import { TreeSelect } from '@hamur/ui-vue/tree-select'
import { play } from './_play'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const folders: Node[] = [
  {
    value: 'documents',
    label: 'Documents',
    children: [
      {
        value: 'work',
        label: 'Work',
        children: [
          { value: 'reports', label: 'Reports' },
          { value: 'slides', label: 'Slides' },
        ],
      },
      { value: 'personal', label: 'Personal' },
    ],
  },
  { value: 'pictures', label: 'Pictures' },
  { value: 'music', label: 'Music' },
]
const labels = Object.fromEntries(
  folders
    .flatMap((node) => [
      node,
      ...(node.children ?? []).flatMap((child) => [child, ...(child.children ?? [])]),
    ])
    .map((node) => [node.value, node]),
)
// The whole tree as data, so the trigger can name the value while the popup is closed.
const getItemChildren = (value: string) => labels[value].children?.map((node: Node) => node.value)
const itemToStringLabel = (value: string) => labels[value].label
</script>

<template>
  <TreeSelect.Root
    :items="folders.map((node) => node.value)"
    :get-item-children="getItemChildren"
    :item-to-string-label="itemToStringLabel"
    :default-expanded="['documents']"
    v-bind="play('Root')"
  >
    <div class="field">
      <div id="tree-select-label" class="select-label">Folder</div>
      <TreeSelect.Trigger
        class="select"
        aria-labelledby="tree-select-label"
        v-bind="play('Trigger')"
      >
        <TreeSelect.Value
          class="select-value"
          placeholder="Choose a folder"
          v-bind="play('Value')"
        />
        <TreeSelect.Icon class="select-icon" v-bind="play('Icon')" />
      </TreeSelect.Trigger>
    </div>
    <TreeSelect.Portal v-bind="play('Portal')">
      <TreeSelect.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <TreeSelect.Popup class="select-popup tree-select-popup" v-bind="play('Popup')">
          <TreeSelect.Tree class="tree tree-select-tree" aria-label="Folders" v-bind="play('Tree')">
            <TreeSelect.Item
              v-for="node in folders"
              :key="node.value"
              :value="node.value"
              class="tree-item"
              v-bind="play('Item')"
            >
              <TreeSelect.ItemContent class="tree-row" v-bind="play('ItemContent')">
                <TreeSelect.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')">
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M6 4l4 4-4 4" />
                  </svg>
                </TreeSelect.ItemToggle>
                <TreeSelect.ItemText class="tree-text" v-bind="play('ItemText')">{{
                  node.label
                }}</TreeSelect.ItemText>
              </TreeSelect.ItemContent>
              <TreeSelect.Group v-if="node.children" class="tree-group" v-bind="play('Group')">
                <TreeSelect.Item
                  v-for="child in node.children"
                  :key="child.value"
                  :value="child.value"
                  class="tree-item"
                  v-bind="play('Item')"
                >
                  <TreeSelect.ItemContent class="tree-row" v-bind="play('ItemContent')">
                    <TreeSelect.ItemToggle
                      keep-mounted
                      class="tree-toggle"
                      v-bind="play('ItemToggle')"
                    >
                      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                        <path d="M6 4l4 4-4 4" />
                      </svg>
                    </TreeSelect.ItemToggle>
                    <TreeSelect.ItemText class="tree-text" v-bind="play('ItemText')">{{
                      child.label
                    }}</TreeSelect.ItemText>
                  </TreeSelect.ItemContent>
                  <TreeSelect.Group v-if="child.children" class="tree-group" v-bind="play('Group')">
                    <TreeSelect.Item
                      v-for="leaf in child.children"
                      :key="leaf.value"
                      :value="leaf.value"
                      class="tree-item"
                      v-bind="play('Item')"
                    >
                      <TreeSelect.ItemContent class="tree-row" v-bind="play('ItemContent')">
                        <TreeSelect.ItemToggle
                          keep-mounted
                          class="tree-toggle"
                          v-bind="play('ItemToggle')"
                        >
                          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                            <path d="M6 4l4 4-4 4" />
                          </svg>
                        </TreeSelect.ItemToggle>
                        <TreeSelect.ItemText class="tree-text" v-bind="play('ItemText')">{{
                          leaf.label
                        }}</TreeSelect.ItemText>
                      </TreeSelect.ItemContent>
                    </TreeSelect.Item>
                  </TreeSelect.Group>
                </TreeSelect.Item>
              </TreeSelect.Group>
            </TreeSelect.Item>
          </TreeSelect.Tree>
        </TreeSelect.Popup>
      </TreeSelect.Positioner>
    </TreeSelect.Portal>
  </TreeSelect.Root>
</template>
