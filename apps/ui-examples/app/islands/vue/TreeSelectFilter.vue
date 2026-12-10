<script setup lang="ts">
import { TreeSelect } from '@hamur/ui-vue/tree-select'
import { play } from './_play'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const places: Node[] = [
  {
    value: 'europe',
    label: 'Europe',
    children: [
      {
        value: 'france',
        label: 'France',
        children: [
          { value: 'paris', label: 'Paris' },
          { value: 'lyon', label: 'Lyon' },
        ],
      },
      {
        value: 'germany',
        label: 'Germany',
        children: [
          { value: 'berlin', label: 'Berlin' },
          { value: 'munich', label: 'Munich' },
        ],
      },
    ],
  },
  {
    value: 'asia',
    label: 'Asia',
    children: [
      {
        value: 'japan',
        label: 'Japan',
        children: [
          { value: 'tokyo', label: 'Tokyo' },
          { value: 'osaka', label: 'Osaka' },
        ],
      },
    ],
  },
]
const byValue = Object.fromEntries(
  places
    .flatMap((node) => [
      node,
      ...(node.children ?? []).flatMap((child) => [child, ...(child.children ?? [])]),
    ])
    .map((node) => [node.value, node]),
)
const getItemChildren = (value: string) => byValue[value].children?.map((node: Node) => node.value)
const itemToStringLabel = (value: string) => byValue[value].label
</script>

<template>
  <!-- Typing keeps the matching rows and their ancestors, and opens the branches that hold a match. -->
  <TreeSelect.Root
    :items="places.map((node) => node.value)"
    :get-item-children="getItemChildren"
    :item-to-string-label="itemToStringLabel"
    v-bind="play('Root')"
  >
    <div class="field">
      <div id="tree-select-filter-label" class="select-label">City</div>
      <TreeSelect.Trigger
        class="select"
        aria-labelledby="tree-select-filter-label"
        v-bind="play('Trigger')"
      >
        <TreeSelect.Value class="select-value" placeholder="Choose a city" v-bind="play('Value')" />
        <TreeSelect.Icon class="select-icon" v-bind="play('Icon')" />
      </TreeSelect.Trigger>
    </div>
    <TreeSelect.Portal v-bind="play('Portal')">
      <TreeSelect.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <TreeSelect.Popup class="select-popup tree-select-popup" v-bind="play('Popup')">
          <TreeSelect.Input
            class="input tree-select-input"
            placeholder="Search places"
            aria-label="Search places"
            v-bind="play('Input')"
          />
          <TreeSelect.Tree class="tree tree-select-tree" aria-label="Places" v-bind="play('Tree')">
            <TreeSelect.Item
              v-for="node in places"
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
          <TreeSelect.Empty class="tree-select-empty" v-bind="play('Empty')"
            >No places found</TreeSelect.Empty
          >
          <TreeSelect.Status class="tree-select-status" v-bind="play('Status')" />
        </TreeSelect.Popup>
      </TreeSelect.Positioner>
    </TreeSelect.Portal>
  </TreeSelect.Root>
</template>
