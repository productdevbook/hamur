<script setup lang="ts">
import { computed, ref } from 'vue'
import { InfiniteScroll } from '@hamur/ui-vue/infinite-scroll'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-vue/message-thread'
import type { MessageThreadRootActions } from '@hamur/ui-vue/message-thread'

interface Message {
  id: number
  author: string
  text: string
  date: number
}

const PAGE = 20
const PINNED = 45
const authors = ['Ada', 'Grace', 'Linus']
const lines = [
  'Pushed the fix, the build is running.',
  'Can you look at the failing test?',
  'It passes here. I will rerun it.',
  'Merged. Thanks for the quick review.',
]
const start = Date.UTC(2026, 2, 8, 9)

function makeMessages(from: number, to: number): Message[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const id = from + index
    return {
      id,
      author: authors[Math.floor(id / 3) % authors.length],
      text: id === PINNED ? 'Release notes are due on Friday.' : lines[id % lines.length],
      date: start + id * 47 * 60_000,
    }
  })
}

const messages = ref(makeMessages(41, 60))
const threadHandle: { current: MessageThreadRootActions | null } = { current: null }
const rows = computed(() =>
  getMessageThreadRows(messages.value, {
    getId: (message) => String(message.id),
    getAuthor: (message) => message.author,
    getDate: (message) => message.date,
    timeZone: 'UTC',
  }),
)

async function load() {
  const first = messages.value[0].id
  const older = await new Promise<Message[]>((resolve) =>
    setTimeout(() => resolve(makeMessages(Math.max(1, first - PAGE), first - 1)), 400),
  )
  messages.value = [...older, ...messages.value]
}

function showPinned() {
  threadHandle.current?.scrollToMessage(String(PINNED), { focus: true })
}
</script>

<template>
  <div class="stack">
    <button type="button" class="button" @click="showPinned">Show the pinned message</button>
    <InfiniteScroll.Root
      :has-more="false"
      :has-more-start="messages[0].id > 1"
      :item-count="messages.length"
      :on-load-more="load"
    >
      <MessageThread.Root
        class="thread-box"
        locale="en-US"
        time-zone="UTC"
        :actions-ref="threadHandle"
      >
        <MessageThread.Viewport class="thread-view" aria-label="Project history">
          <InfiniteScroll.Sentinel side="start" class="thread-edge">
            <InfiniteScroll.Loading>Loading older messages…</InfiniteScroll.Loading>
            <InfiniteScroll.End>This is the start of the conversation.</InfiniteScroll.End>
            <InfiniteScroll.Trigger class="button">Load older messages</InfiniteScroll.Trigger>
          </InfiniteScroll.Sentinel>
          <MessageThread.Content class="thread-content">
            <template v-for="row in rows" :key="row.key">
              <MessageThread.DateSeparator
                v-if="row.type === 'date'"
                class="thread-day"
                :date="row.date"
              />
              <MessageThread.Message
                v-else-if="row.type === 'message'"
                class="thread-message"
                :message-id="String(row.message.id)"
                :group-start="row.groupStart"
                :group-end="row.groupEnd"
              >
                <MessageThread.Author class="thread-author">
                  {{ row.message.author }}
                </MessageThread.Author>
                <MessageThread.Time class="thread-time" :date="row.message.date" />
                <MessageThread.Body class="thread-body">{{ row.message.text }}</MessageThread.Body>
              </MessageThread.Message>
            </template>
          </MessageThread.Content>
        </MessageThread.Viewport>
        <MessageThread.JumpToEnd class="button thread-jump" />
        <MessageThread.Status />
      </MessageThread.Root>
    </InfiniteScroll.Root>
    <p class="muted">{{ messages.length }} of 60 messages loaded</p>
  </div>
</template>
