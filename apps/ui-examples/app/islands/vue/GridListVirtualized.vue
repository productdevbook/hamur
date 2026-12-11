<script setup lang="ts">
import { computed, ref } from 'vue'
import { GridList } from '@hamur/ui-vue/grid-list'
import { play } from './_play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 40
const VIEWPORT = 280
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, the page keys and typeahead work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Message ${String(item).padStart(4, '0')}`

const scroller = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const first = computed(() => Math.max(0, Math.floor(scrollTop.value / ROW) - OVERSCAN))
const rows = computed(() =>
  items.slice(
    first.value,
    Math.min(COUNT, Math.ceil((scrollTop.value + VIEWPORT) / ROW) + OVERSCAN),
  ),
)

// The list asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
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
    <div id="grid-list-virtual-label" class="grid-list-label">1,000 messages</div>
    <div
      ref="scroller"
      class="grid-list-scroller"
      @scroll="scrollTop = ($event.currentTarget as HTMLElement).scrollTop"
    >
      <GridList.Root
        class="grid-list grid-list-virtual"
        aria-labelledby="grid-list-virtual-label"
        :items="items"
        virtualized
        :item-to-string-label="getLabel"
        @item-highlighted="
          (_item: number, details: { index: number }) => scrollToIndex(details.index)
        "
        :style="{ height: `${COUNT * ROW}px` }"
        v-bind="play('Root')"
      >
        <GridList.Item
          v-for="(item, offset) in rows"
          :key="item"
          :value="item"
          :index="first + offset"
          class="grid-list-item"
          :style="{ transform: `translateY(${(first + offset) * ROW}px)` }"
          v-bind="play('Item')"
        >
          <GridList.ItemContent class="grid-list-cell" v-bind="play('ItemContent')">
            <GridList.ItemText class="grid-list-text" v-bind="play('ItemText')">{{
              getLabel(item)
            }}</GridList.ItemText>
          </GridList.ItemContent>
        </GridList.Item>
      </GridList.Root>
    </div>
  </div>
</template>
