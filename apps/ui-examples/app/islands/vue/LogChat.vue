<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Log } from '@hamur/ui-vue/log'
import type { LogRootActions } from '@hamur/ui-vue/log'

interface Message {
  id: number
  author: string
  text: string
  own?: boolean
  pending?: boolean
}

const HISTORY = 20
const earlier = [
  'The preview is up.',
  'I will check it after lunch.',
  'The upload test failed once, then passed.',
  'I opened an issue for it.',
]
const reply = 'Looks good. I read the diff and left two small comments on the upload step.'
const older = (first: number, last: number): Message[] =>
  Array.from({ length: last - first + 1 }, (_, index) => ({
    id: first + index,
    author: 'Grace',
    text: earlier[(first + index) % earlier.length],
  }))
const initial: Message[] = [
  { id: HISTORY + 1, author: 'Grace', text: 'Did the nightly build pass?' },
  { id: HISTORY + 2, author: 'You', text: 'Yes, all green.', own: true },
]

const messages = ref<Message[]>(initial)
const draft = ref('')
const logActions: { current: LogRootActions | null } = { current: null }
const timers = new Set<ReturnType<typeof setInterval>>()
let next = HISTORY + 3
onBeforeUnmount(() => timers.forEach(clearInterval))

function loadEarlier() {
  const first = messages.value[0].id
  if (first > 1) messages.value = [...older(Math.max(1, first - 5), first - 1), ...messages.value]
}

function send() {
  const text = draft.value.trim()
  if (!text) return
  const sent = next++
  const answer = next++
  draft.value = ''
  messages.value = [
    ...messages.value,
    { id: sent, author: 'You', text, own: true },
    { id: answer, author: 'Grace', text: '', pending: true },
  ]
  logActions.current?.scrollToEnd()
  const words = reply.split(' ')
  let count = 0
  const timer = setInterval(() => {
    count += 1
    const done = count === words.length
    messages.value = messages.value.map((message) =>
      message.id === answer
        ? { ...message, text: words.slice(0, count).join(' '), pending: !done }
        : message,
    )
    if (done) {
      clearInterval(timer)
      timers.delete(timer)
    }
  }, 80)
  timers.add(timer)
}
</script>

<template>
  <div class="stack">
    <button type="button" class="button" :aria-disabled="messages[0].id === 1" @click="loadEarlier">
      Load earlier messages
    </button>
    <Log.Root class="log-box" :actions-ref="logActions">
      <Log.Viewport class="log-viewport log-chat" aria-label="Conversation">
        <Log.Content class="log-messages">
          <Log.Item
            v-for="message in messages"
            :key="message.id"
            class="log-message"
            :data-own="message.own ? '' : undefined"
            :pending="message.pending"
            :announce="!message.own"
          >
            <span class="log-author">{{ message.author }}</span>
            <span>{{ message.text }}</span>
          </Log.Item>
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd class="button log-jump" />
      <Log.Status />
    </Log.Root>
    <form class="row log-composer" @submit.prevent="send">
      <input v-model="draft" class="log-input" aria-label="Message" />
      <button type="submit" class="button">Send</button>
    </form>
  </div>
</template>
