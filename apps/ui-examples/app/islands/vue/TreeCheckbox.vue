<script setup lang="ts">
import { ref } from 'vue'
import { Tree } from '@hamur/ui-vue/tree'
import { play } from './_play'

const toppings = [
  {
    value: 'cheese',
    label: 'Cheese',
    children: [
      { value: 'mozzarella', label: 'Mozzarella' },
      { value: 'parmesan', label: 'Parmesan' },
    ],
  },
  {
    value: 'vegetables',
    label: 'Vegetables',
    children: [
      { value: 'olives', label: 'Olives' },
      { value: 'peppers', label: 'Peppers' },
      { value: 'onions', label: 'Onions' },
    ],
  },
]
const value = ref<string[]>(['mozzarella'])
</script>

<template>
  <div class="stack">
    <Tree.Root
      v-model:value="value"
      class="tree"
      aria-label="Toppings"
      multiple
      cascade
      :default-expanded="['cheese', 'vegetables']"
      v-bind="play('Root')"
    >
      <Tree.Item
        v-for="group in toppings"
        :key="group.value"
        :value="group.value"
        class="tree-item"
        v-bind="play('Item')"
      >
        <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
          <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M6 4l4 4-4 4" />
            </svg>
          </Tree.ItemToggle>
          <Tree.ItemIndicator keep-mounted class="tree-check" v-bind="play('ItemIndicator')">
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
              <path class="tree-check-dash" d="M4 8h8" />
            </svg>
          </Tree.ItemIndicator>
          <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
            group.label
          }}</Tree.ItemText>
        </Tree.ItemContent>
        <Tree.Group class="tree-group" v-bind="play('Group')">
          <Tree.Item
            v-for="topping in group.children"
            :key="topping.value"
            :value="topping.value"
            class="tree-item"
            v-bind="play('Item')"
          >
            <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
              <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')" />
              <Tree.ItemIndicator keep-mounted class="tree-check" v-bind="play('ItemIndicator')">
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                  <path class="tree-check-dash" d="M4 8h8" />
                </svg>
              </Tree.ItemIndicator>
              <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
                topping.label
              }}</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
        </Tree.Group>
      </Tree.Item>
    </Tree.Root>
    <p class="muted">Checked: {{ value.join(', ') || 'none' }}</p>
  </div>
</template>
