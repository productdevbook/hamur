<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { getMessageThreadRows, MessageThread } from '@hamur/ui-vue/message-thread'

interface Message {
  id: string
  author: string
  text: string
  date: number
  own?: boolean
  pending?: boolean
}

const at = (day: number, hour: number, minute: number) => Date.UTC(2026, 2, day, hour, minute)
const initial: Message[] = [
  { id: '1', author: 'Ada', text: 'The release branch is cut.', date: at(9, 17, 41) },
  { id: '2', author: 'Ada', text: 'I left the changelog for the morning.', date: at(9, 17, 42) },
  { id: '3', author: 'You', text: 'Thanks. I will write it.', date: at(9, 17, 50), own: true },
  { id: '4', author: 'Grace', text: 'The changelog reads well.', date: at(10, 9, 12) },
  { id: '5', author: 'Grace', text: 'One entry is missing: the upload step.', date: at(10, 9, 13) },
  { id: '6', author: 'Linus', text: 'I can add it after the build.', date: at(10, 9, 20) },
  { id: '7', author: 'Grace', text: 'No rush, we tag at noon.', date: at(10, 9, 22) },
  { id: '8', author: 'Linus', text: 'The build is green.', date: at(10, 9, 41) },
]
const answer = 'Added it under Uploads. Have one more look before we tag.'

const messages = ref<Message[]>(initial)
const draft = ref('')
const timers = new Set<ReturnType<typeof setInterval>>()
let next = initial.length + 1
onBeforeUnmount(() => timers.forEach(clearInterval))
const rows = computed(() =>
  getMessageThreadRows(messages.value, {
    getId: (message) => message.id,
    getAuthor: (message) => message.author,
    getDate: (message) => message.date,
    timeZone: 'UTC',
    unreadId: '4',
  }),
)

function send() {
  const text = draft.value.trim()
  if (!text) return
  const sent = String(next++)
  const reply = String(next++)
  const date = messages.value[messages.value.length - 1].date + 60_000
  draft.value = ''
  messages.value = [
    ...messages.value,
    { id: sent, author: 'You', text, date, own: true },
    { id: reply, author: 'Grace', text: '', date, pending: true },
  ]
  const words = answer.split(' ')
  let count = 0
  const timer = setInterval(() => {
    count += 1
    const done = count === words.length
    messages.value = messages.value.map((message) =>
      message.id === reply
        ? { ...message, text: words.slice(0, count).join(' '), pending: !done }
        : message,
    )
    if (done) {
      clearInterval(timer)
      timers.delete(timer)
    }
  }, 120)
  timers.add(timer)
}
</script>

<template>
  <div class="stack">
    <MessageThread.Root class="thread-box" locale="en-US" time-zone="UTC">
      <MessageThread.Viewport class="thread-view" aria-label="Release team">
        <MessageThread.Content class="thread-content">
          <template v-for="row in rows" :key="row.key">
            <MessageThread.DateSeparator
              v-if="row.type === 'date'"
              class="thread-day"
              :date="row.date"
            />
            <MessageThread.UnreadMarker v-else-if="row.type === 'unread'" class="thread-new" />
            <MessageThread.Message
              v-else
              class="thread-message"
              :message-id="row.message.id"
              :own="row.message.own"
              :pending="row.message.pending"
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
    <form class="row thread-composer" @submit.prevent="send">
      <input v-model="draft" class="thread-input" aria-label="Message" />
      <button type="submit" class="button">Send</button>
    </form>
  </div>
</template>
