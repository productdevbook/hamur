<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { MessageThread } from '@hamur/ui-vue/message-thread'

const question = 'How should we release the upload step?'
const initial = [
  'Ship it behind a flag, then turn it on for the team first and watch the error rate for a day.',
  'Release it in two parts: the new endpoint first, the form a week later.',
]
const next = 'Run both paths for a week and compare the results before the old one is removed.'
const asked = Date.UTC(2026, 2, 10, 9, 30)

const answers = ref(initial)
const branch = ref(1)
const writing = ref<number | null>(null)
let timer: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => clearInterval(timer))

function regenerate() {
  if (writing.value !== null) return
  const index = answers.value.length
  answers.value = [...answers.value, '']
  branch.value = index
  writing.value = index
  const words = next.split(' ')
  let count = 0
  timer = setInterval(() => {
    count += 1
    answers.value = answers.value.map((text, at) =>
      at === index ? words.slice(0, count).join(' ') : text,
    )
    if (count === words.length) {
      clearInterval(timer)
      writing.value = null
    }
  }, 120)
}
</script>

<template>
  <MessageThread.Root class="thread-box" locale="en-US" time-zone="UTC">
    <MessageThread.Viewport class="thread-view" aria-label="Assistant">
      <MessageThread.Content class="thread-content">
        <MessageThread.Message class="thread-message" message-id="question" own>
          <MessageThread.Author class="thread-author">You</MessageThread.Author>
          <MessageThread.Time class="thread-time" :date="asked" />
          <MessageThread.Body class="thread-body">{{ question }}</MessageThread.Body>
        </MessageThread.Message>
        <MessageThread.Message
          class="thread-message"
          message-id="answer"
          :pending="writing === branch"
        >
          <MessageThread.Author class="thread-author">Assistant</MessageThread.Author>
          <MessageThread.Time class="thread-time" :date="asked" />
          <MessageThread.Body class="thread-body">{{ answers[branch] }}</MessageThread.Body>
          <div class="thread-actions">
            <MessageThread.Branches
              class="thread-branches"
              :branch="branch"
              :branch-count="answers.length"
              @branch-change="(value: number) => (branch = value)"
            >
              <MessageThread.BranchPrevious class="thread-step">‹</MessageThread.BranchPrevious>
              <MessageThread.BranchCount />
              <MessageThread.BranchNext class="thread-step">›</MessageThread.BranchNext>
            </MessageThread.Branches>
            <button
              type="button"
              class="button"
              :aria-disabled="writing !== null"
              @click="regenerate"
            >
              Regenerate
            </button>
          </div>
        </MessageThread.Message>
      </MessageThread.Content>
    </MessageThread.Viewport>
    <MessageThread.JumpToEnd class="button thread-jump" />
    <MessageThread.Status />
  </MessageThread.Root>
</template>
