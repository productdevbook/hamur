<script setup lang="ts">
import { ref } from 'vue'
import { Log } from '@hamur/ui-vue/log'
import { Virtualizer } from '@hamur/ui-vue/virtualizer'

const TOTAL = 1000
const PAGE = 30
const people = ['Ada', 'Grace']
const lines = [
  'Did the nightly build pass?',
  'Yes, all green.',
  'The flaky upload test failed once, then passed on the retry. I opened an issue so we stop ignoring it.',
  'Thanks!',
  'Can you look at the preview before the review this afternoon?',
]
const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index)
const messages = ref(range(TOTAL - PAGE + 1, TOTAL))
const viewport = ref<{ $el: HTMLElement } | null>(null)
function loadOlder() {
  const first = messages.value[0]
  if (first > 1)
    messages.value = [...range(Math.max(1, first - PAGE), first - 1), ...messages.value]
}
</script>

<template>
  <div class="stack">
    <Log.Root class="log-box">
      <Log.Viewport
        ref="viewport"
        class="virtualizer-chat"
        style="height: 300px"
        aria-label="Messages"
      >
        <Log.Content>
          <Virtualizer
            anchor="end"
            :items="messages"
            :item-height="68"
            :scroll-element="viewport?.$el ?? null"
            @start-reached="loadOlder"
          >
            <template #default="{ item, props }">
              <Log.Item v-bind="props" class="virtualizer-message" :data-author="people[item % 2]">
                <span class="virtualizer-row-meta">{{ people[item % 2] }} · #{{ item }}</span>
                <span>{{ lines[item % lines.length] }}</span>
              </Log.Item>
            </template>
          </Virtualizer>
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd class="button log-jump" />
      <Log.Status />
    </Log.Root>
    <p class="muted">
      Loaded {{ messages.length }} of {{ TOTAL.toLocaleString('en-US') }} messages
    </p>
  </div>
</template>
