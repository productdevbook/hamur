<script setup lang="ts">
import { computed, ref } from 'vue'
import { Tree } from '@hamur/ui-vue/tree'
import { play } from './_play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10

// 50 folders of 20 files: every item, mounted or not, through `items` and `getItemChildren`.
const folders = Array.from({ length: 50 }, (_, index) => `folder-${index + 1}`)
const filesOf = (folder: string) =>
  Array.from({ length: 20 }, (_, index) => `${folder}/file-${index + 1}`)
const getItemChildren = (value: string) => (value.includes('/') ? undefined : filesOf(value))
const getLabel = (value: string) =>
  value.includes('/')
    ? `File ${value.split('/file-')[1]}.txt`
    : `Folder ${value.slice('folder-'.length)}`

const expanded = ref<string[]>(['folder-1'])
// The visible rows, as the app computes them from its data and the open folders.
const visible = computed(() =>
  folders.flatMap((folder) =>
    expanded.value.includes(folder) ? [folder, ...filesOf(folder)] : [folder],
  ),
)
const scroller = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const first = computed(() => Math.max(0, Math.floor(scrollTop.value / ROW) - OVERSCAN))
const rows = computed(() =>
  visible.value.slice(
    first.value,
    Math.min(visible.value.length, Math.ceil((scrollTop.value + VIEWPORT) / ROW) + OVERSCAN),
  ),
)

// The tree asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
function scrollToIndex(index: number) {
  const element = scroller.value
  if (!element) {
    return
  }
  const top = index * ROW
  if (top < element.scrollTop) {
    element.scrollTop = top
  } else if (top + ROW > element.scrollTop + element.clientHeight) {
    element.scrollTop = top + ROW - element.clientHeight
  }
  scrollTop.value = element.scrollTop
}
</script>

<template>
  <div class="field">
    <div id="tree-virtual-label" class="tree-label">1,050 files</div>
    <div
      ref="scroller"
      class="tree-scroller"
      @scroll="scrollTop = ($event.currentTarget as HTMLElement).scrollTop"
    >
      <Tree.Root
        v-model:expanded="expanded"
        class="tree tree-virtual"
        aria-labelledby="tree-virtual-label"
        virtualized
        :items="folders"
        :get-item-children="getItemChildren"
        :item-to-string-label="getLabel"
        @item-highlighted="
          (_value: string, details: { index: number }) => scrollToIndex(details.index)
        "
        :style="{ height: `${visible.length * ROW}px` }"
        v-bind="play('Root')"
      >
        <Tree.Item
          v-for="(value, offset) in rows"
          :key="value"
          :value="value"
          :index="first + offset"
          class="tree-item"
          :style="{ transform: `translateY(${(first + offset) * ROW}px)` }"
          v-bind="play('Item')"
        >
          <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
            <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </Tree.ItemToggle>
            <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
              getLabel(value)
            }}</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>
    </div>
  </div>
</template>
