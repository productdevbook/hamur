<script setup lang="ts">
import { computed, ref } from 'vue'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from '../play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, Page Up, Page Down, looping, typeahead and ranges work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Item ${String(item).padStart(4, '0')}`
const scroller = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const first = computed(() => Math.max(0, Math.floor(scrollTop.value / ROW) - OVERSCAN))
const rows = computed(() =>
  items.slice(
    first.value,
    Math.min(COUNT, Math.ceil((scrollTop.value + VIEWPORT) / ROW) + OVERSCAN),
  ),
)

// Like Combobox: the listbox asks for the item at `index` to be scrolled into view, then focuses
// it once its row has mounted.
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
    <div id="listbox-virtual-label" class="listbox-label">1,000 items</div>
    <div
      ref="scroller"
      class="listbox-scroller"
      @scroll="scrollTop = ($event.currentTarget as HTMLElement).scrollTop"
    >
      <Listbox.Root
        class="listbox listbox-virtual"
        :items="items"
        virtualized
        :item-to-string-label="getLabel"
        @item-highlighted="(_item: number, details: { index: number }) => scrollToIndex(details.index)"
        :style="{ height: `${COUNT * ROW}px` }"
        aria-labelledby="listbox-virtual-label"
        v-bind="play('Root')"
      >
        <Listbox.Item
          v-for="(item, offset) in rows"
          :key="item"
          :value="item"
          :index="first + offset"
          class="listbox-item"
          :style="{ transform: `translateY(${(first + offset) * ROW}px)` }"
          v-bind="play('Item')"
        >
          <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
            >✓</Listbox.ItemIndicator
          >
          <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
            getLabel(item)
          }}</Listbox.ItemText>
        </Listbox.Item>
      </Listbox.Root>
    </div>
  </div>
</template>
