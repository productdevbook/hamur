<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { Log } from '@hamur/ui-vue/log'
import type { LogRootActions } from '@hamur/ui-vue/log'
import { ReasoningDisclosure } from '@hamur/ui-vue/reasoning-disclosure'

interface Message {
  id: number
  text: string
  own?: boolean
  pending?: boolean
  status?: 'running' | 'done'
  steps?: string[]
  duration?: number
}

const looked = [
  'Opening the upload test.',
  'It waits 500 ms for the server to answer.',
  'On the slow runner the answer takes longer.',
]
const reply = 'It depends on a fixed delay. Waiting for the response fixes it.'
const initial: Message[] = [
  { id: 1, text: 'Why is the upload test flaky?', own: true },
  { id: 2, text: reply, status: 'done', steps: looked, duration: 8000 },
]
const next = (message: Message): Message => {
  const steps = message.steps ?? []
  if (steps.length < looked.length) return { ...message, steps: looked.slice(0, steps.length + 1) }
  const words = reply.split(' ')
  const count = message.text ? message.text.split(' ').length + 1 : 1
  return {
    ...message,
    status: 'done',
    text: words.slice(0, count).join(' '),
    pending: count < words.length,
  }
}

const messages = shallowRef(initial)
const draft = ref('')
const logActions: { current: LogRootActions | null } = { current: null }
const timers = new Set<ReturnType<typeof setInterval>>()
let count = initial.length
onBeforeUnmount(() => timers.forEach(clearInterval))

function send() {
  const text = draft.value.trim()
  if (!text) return
  const sent = ++count
  const id = ++count
  let answer: Message = { id, text: '', status: 'running', steps: [], pending: true }
  draft.value = ''
  messages.value = [...messages.value, { id: sent, text, own: true }, answer]
  logActions.current?.scrollToEnd()
  const timer = setInterval(() => {
    answer = next(answer)
    messages.value = messages.value.map((message) => (message.id === id ? answer : message))
    if (!answer.pending) {
      clearInterval(timer)
      timers.delete(timer)
    }
  }, 300)
  timers.add(timer)
}
</script>

<template>
  <div class="stack">
    <Log.Root class="reasoning-log" :actions-ref="logActions">
      <Log.Viewport class="reasoning-thread" aria-label="Conversation">
        <Log.Content class="reasoning-messages">
          <Log.Item
            v-for="message in messages"
            :key="message.id"
            class="reasoning-message"
            :data-own="message.own ? '' : undefined"
            :pending="message.pending"
            :announce="!message.own"
          >
            <ReasoningDisclosure.Root
              v-if="message.status"
              class="reasoning-box"
              :status="message.status"
              :duration="message.duration"
            >
              <ReasoningDisclosure.Trigger class="reasoning-trigger">
                <span class="reasoning-label">{{
                  message.status === 'running' ? 'Searching the tests' : 'Searched for'
                }}</span
                >{{ ' ' }}
                <ReasoningDisclosure.Time class="reasoning-time" />
              </ReasoningDisclosure.Trigger>
              <ReasoningDisclosure.Panel class="reasoning-panel" hidden-until-found>
                <ReasoningDisclosure.Viewport class="reasoning-viewport">
                  <p v-for="step in message.steps" :key="step" class="reasoning-step">
                    {{ step }}
                  </p>
                </ReasoningDisclosure.Viewport>
              </ReasoningDisclosure.Panel>
            </ReasoningDisclosure.Root>
            <span>{{ message.text }}</span>
          </Log.Item>
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd class="button reasoning-jump" />
      <Log.Status />
    </Log.Root>
    <form class="row reasoning-composer" @submit.prevent="send">
      <input v-model="draft" class="reasoning-input" aria-label="Message" />
      <button type="submit" class="button">Send</button>
    </form>
  </div>
</template>
