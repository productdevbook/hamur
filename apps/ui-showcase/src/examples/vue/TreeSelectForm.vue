<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { TreeSelect } from '@hamur/ui-vue/tree-select'
import { play } from '../play'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const regions: Node[] = [
  {
    value: 'americas',
    label: 'Americas',
    children: [
      { value: 'canada', label: 'Canada' },
      { value: 'mexico', label: 'Mexico' },
    ],
  },
  {
    value: 'emea',
    label: 'EMEA',
    children: [
      { value: 'ireland', label: 'Ireland' },
      { value: 'kenya', label: 'Kenya' },
    ],
  },
  {
    value: 'apac',
    label: 'APAC',
    children: [
      { value: 'australia', label: 'Australia' },
      { value: 'singapore', label: 'Singapore' },
    ],
  },
]
const roots = regions.map((node) => node.value)
const byValue = Object.fromEntries(
  regions.flatMap((node) => [node, ...(node.children ?? [])]).map((node) => [node.value, node]),
)
const getItemChildren = (value: string) => byValue[value].children?.map((node: Node) => node.value)
const itemToStringLabel = (value: string) => byValue[value].label

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  // A multiple tree select submits one entry per value: regions=canada&regions=mexico.
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="regions" class="field">
      <Field.Label class="select-label">Regions</Field.Label>
      <TreeSelect.Root
        multiple
        cascade
        cascade-value="leaves"
        required
        :items="roots"
        :get-item-children="getItemChildren"
        :item-to-string-label="itemToStringLabel"
        :default-expanded="roots"
        v-bind="play('Root')"
      >
        <div class="tree-select-row">
          <TreeSelect.Trigger class="select" v-bind="play('Trigger')">
            <TreeSelect.Value
              class="select-value"
              placeholder="Choose regions"
              v-bind="play('Value')"
            />
            <TreeSelect.Icon class="select-icon" v-bind="play('Icon')" />
          </TreeSelect.Trigger>
          <TreeSelect.Clear
            class="tree-select-clear"
            aria-label="Clear regions"
            v-bind="play('Clear')"
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </TreeSelect.Clear>
        </div>
        <TreeSelect.Portal v-bind="play('Portal')">
          <TreeSelect.Positioner
            class="select-positioner"
            :side-offset="6"
            v-bind="play('Positioner')"
          >
            <TreeSelect.Popup class="select-popup tree-select-popup" v-bind="play('Popup')">
              <TreeSelect.Tree
                class="tree tree-select-tree"
                aria-label="Regions"
                v-bind="play('Tree')"
              >
                <TreeSelect.Item
                  v-for="node in regions"
                  :key="node.value"
                  :value="node.value"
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
                    <TreeSelect.ItemIndicator
                      keep-mounted
                      class="tree-check"
                      v-bind="play('ItemIndicator')"
                    >
                      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                        <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                        <path class="tree-check-dash" d="M4 8h8" />
                      </svg>
                    </TreeSelect.ItemIndicator>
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
                        <TreeSelect.ItemIndicator
                          keep-mounted
                          class="tree-check"
                          v-bind="play('ItemIndicator')"
                        >
                          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                            <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                            <path class="tree-check-dash" d="M4 8h8" />
                          </svg>
                        </TreeSelect.ItemIndicator>
                        <TreeSelect.ItemText class="tree-text" v-bind="play('ItemText')">{{
                          child.label
                        }}</TreeSelect.ItemText>
                      </TreeSelect.ItemContent>
                    </TreeSelect.Item>
                  </TreeSelect.Group>
                </TreeSelect.Item>
              </TreeSelect.Tree>
            </TreeSelect.Popup>
          </TreeSelect.Positioner>
        </TreeSelect.Portal>
      </TreeSelect.Root>
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
