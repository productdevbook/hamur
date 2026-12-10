<script setup lang="ts">
import { computed, ref } from 'vue'
import { Combobox } from '@hamur/ui-vue/combobox'
import { play } from '../play'

interface VirtualizedItem {
  id: string
  name: string
}

// Upstream windows the list with @tanstack/react-virtual; this one does the same by hand with
// rows of a fixed height. It filters the items itself (the `filteredItems` prop), since reading
// the combobox's own filtered items needs a component inside the root.
const ROW = 32
const PAD = 4
const VIEWPORT = 260
const OVERSCAN = 20

const virtualizedItems: VirtualizedItem[] = Array.from({ length: 10000 }, (_, index) => {
  const id = String(index + 1)
  const indexLabel = id.padStart(4, '0')
  return { id, name: `Item ${indexLabel}` }
})

function getItemLabel(item: VirtualizedItem | null) {
  return item ? item.name : ''
}

const { contains } = Combobox.useFilter()
const query = ref('')
const filteredItems = computed(() =>
  query.value === ''
    ? virtualizedItems
    : virtualizedItems.filter((item) => contains(item.name, query.value)),
)

const scroller = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const totalSize = computed(() => filteredItems.value.length * ROW + PAD * 2)
const rows = computed(() => {
  const count = filteredItems.value.length
  const first = Math.max(0, Math.floor((scrollTop.value - PAD) / ROW) - OVERSCAN)
  const last = Math.min(count, Math.ceil((scrollTop.value + VIEWPORT) / ROW) + OVERSCAN)
  const out: number[] = []
  for (let index = first; index < last; index += 1) {
    out.push(index)
  }
  return out
})

function scrollToIndex(index: number, align: 'start' | 'end') {
  const element = scroller.value
  if (!element) return
  const start = PAD + index * ROW
  element.scrollTop = align === 'start' ? start - PAD : start + ROW + PAD - element.clientHeight
}

function onInputValueChange(value: string, { reason }: { reason: string }) {
  // Only typing filters; a picked item's label in the input shows every item again.
  query.value = reason === 'input-change' ? value : ''
  resetScroll()
}

// A new list, or the popup closing, starts the window at the top again.
function resetScroll() {
  scrollTop.value = 0
  if (scroller.value) scroller.value.scrollTop = 0
}

function onOpenChangeComplete(open: boolean) {
  if (!open) resetScroll()
}

function onItemHighlighted(
  item: VirtualizedItem | undefined,
  { reason, index }: { reason: string; index: number },
) {
  if (!item || !scroller.value) {
    return
  }
  const isStart = index === 0
  const isEnd = index === filteredItems.value.length - 1
  const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))
  if (shouldScroll) {
    queueMicrotask(() => {
      scrollToIndex(index, isEnd ? 'start' : 'end')
    })
  }
}
</script>

<template>
  <Combobox.Root
    virtualized
    :items="virtualizedItems"
    :filtered-items="filteredItems"
    :item-to-string-label="getItemLabel"
    @input-value-change="onInputValueChange"
    @open-change-complete="onOpenChangeComplete"
    @item-highlighted="onItemHighlighted"
    v-bind="play('Root')"
  >
    <label class="field">
      <span class="select-label">Search 10,000 items</span>
      <Combobox.Input class="input" v-bind="play('Input')" />
    </label>
    <Combobox.Portal v-bind="play('Portal')">
      <Combobox.Positioner class="select-positioner" :side-offset="4" v-bind="play('Positioner')">
        <Combobox.Popup class="select-popup combobox-popup" v-bind="play('Popup')">
          <Combobox.Empty v-bind="play('Empty')">
            <div class="combobox-empty">No items found.</div>
          </Combobox.Empty>
          <Combobox.List v-bind="play('List')">
            <div
              v-if="filteredItems.length"
              ref="scroller"
              role="presentation"
              class="select-list combobox-scroller"
              @scroll="scrollTop = ($event.currentTarget as HTMLElement).scrollTop"
            >
              <div
                role="presentation"
                class="combobox-virtual"
                :style="{ height: `${totalSize}px` }"
              >
                <Combobox.Item
                  v-for="index in rows"
                  :key="filteredItems[index].id"
                  :index="index"
                  :data-index="index"
                  :value="filteredItems[index]"
                  class="select-item"
                  :aria-setsize="filteredItems.length"
                  :aria-posinset="index + 1"
                  :style="{ top: 0, transform: `translateY(${PAD + index * ROW}px)` }"
                  v-bind="play('Item')"
                >
                  <Combobox.ItemIndicator
                    class="select-item-indicator"
                    v-bind="play('ItemIndicator')"
                    >✓</Combobox.ItemIndicator
                  >
                  <span class="select-item-text">{{ filteredItems[index].name }}</span>
                </Combobox.Item>
              </div>
            </div>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
</template>
