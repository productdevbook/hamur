<script setup lang="ts">
import { Tree } from '@hamur/ui-vue/tree'
import { play } from './_play'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const files: Node[] = [
  {
    value: 'src',
    label: 'src',
    children: [
      {
        value: 'components',
        label: 'components',
        children: [
          { value: 'button', label: 'Button.tsx' },
          { value: 'dialog', label: 'Dialog.tsx' },
        ],
      },
      { value: 'index', label: 'index.ts' },
    ],
  },
  { value: 'public', label: 'public', children: [{ value: 'favicon', label: 'favicon.svg' }] },
  { value: 'package', label: 'package.json' },
  { value: 'readme', label: 'README.md' },
]
</script>

<template>
  <!-- Each level written out: a Group sits inside the Item it belongs to. -->
  <Tree.Root
    class="tree"
    aria-label="Files"
    :default-expanded="['src']"
    default-value="index"
    v-bind="play('Root')"
  >
    <Tree.Item
      v-for="node in files"
      :key="node.value"
      :value="node.value"
      class="tree-item"
      v-bind="play('Item')"
    >
      <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
        <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </Tree.ItemToggle>
        <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{ node.label }}</Tree.ItemText>
      </Tree.ItemContent>
      <Tree.Group v-if="node.children" class="tree-group" v-bind="play('Group')">
        <Tree.Item
          v-for="child in node.children"
          :key="child.value"
          :value="child.value"
          class="tree-item"
          v-bind="play('Item')"
        >
          <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
            <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </Tree.ItemToggle>
            <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
              child.label
            }}</Tree.ItemText>
          </Tree.ItemContent>
          <Tree.Group v-if="child.children" class="tree-group" v-bind="play('Group')">
            <Tree.Item
              v-for="leaf in child.children"
              :key="leaf.value"
              :value="leaf.value"
              class="tree-item"
              v-bind="play('Item')"
            >
              <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
                <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')" />
                <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
                  leaf.label
                }}</Tree.ItemText>
              </Tree.ItemContent>
            </Tree.Item>
          </Tree.Group>
        </Tree.Item>
      </Tree.Group>
    </Tree.Item>
  </Tree.Root>
</template>
