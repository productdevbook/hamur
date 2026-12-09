<script setup lang="ts">
import {
  TreeSelect,
  TreeSelectEmpty,
  TreeSelectGroup,
  TreeSelectInput,
  TreeSelectItem,
  TreeSelectItemContent,
  TreeSelectItemText,
  TreeSelectItemToggle,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
} from '@/components/ui/tree-select'

const labels: Record<string, string> = {
  documents: 'Documents',
  work: 'Work',
  reports: 'Reports',
  slides: 'Slides',
  personal: 'Personal',
  pictures: 'Pictures',
  music: 'Music',
}
const children: Record<string, string[]> = {
  documents: ['work', 'personal'],
  work: ['reports', 'slides'],
}
const roots = ['documents', 'pictures', 'music']
const getItemChildren = (value: string) => children[value]
const itemToStringLabel = (value: string) => labels[value]
</script>

<!-- shadcn has no Tree Select; the content follows the headless Tree Select's demo. -->
<template>
  <TreeSelect
    :items="roots"
    :get-item-children="getItemChildren"
    :item-to-string-label="itemToStringLabel"
    default-value="reports"
  >
    <TreeSelectTrigger aria-label="Folder" class="w-56">
      <TreeSelectValue placeholder="Choose a folder" />
    </TreeSelectTrigger>
    <TreeSelectPortal>
      <TreeSelectPositioner>
        <TreeSelectPopup>
          <TreeSelectInput placeholder="Search folders" aria-label="Search folders" />
          <TreeSelectTree aria-label="Folders">
            <TreeSelectItem v-for="root in roots" :key="root" :value="root">
              <TreeSelectItemContent>
                <TreeSelectItemToggle keep-mounted />
                <TreeSelectItemText>{{ labels[root] }}</TreeSelectItemText>
              </TreeSelectItemContent>
              <TreeSelectGroup v-if="children[root]">
                <TreeSelectItem v-for="child in children[root]" :key="child" :value="child">
                  <TreeSelectItemContent>
                    <TreeSelectItemToggle keep-mounted />
                    <TreeSelectItemText>{{ labels[child] }}</TreeSelectItemText>
                  </TreeSelectItemContent>
                  <TreeSelectGroup v-if="children[child]">
                    <TreeSelectItem v-for="leaf in children[child]" :key="leaf" :value="leaf">
                      <TreeSelectItemContent>
                        <TreeSelectItemToggle keep-mounted />
                        <TreeSelectItemText>{{ labels[leaf] }}</TreeSelectItemText>
                      </TreeSelectItemContent>
                    </TreeSelectItem>
                  </TreeSelectGroup>
                </TreeSelectItem>
              </TreeSelectGroup>
            </TreeSelectItem>
          </TreeSelectTree>
          <TreeSelectEmpty>No folders found.</TreeSelectEmpty>
        </TreeSelectPopup>
      </TreeSelectPositioner>
    </TreeSelectPortal>
  </TreeSelect>
</template>
