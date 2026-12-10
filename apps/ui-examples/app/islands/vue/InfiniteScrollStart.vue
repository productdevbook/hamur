<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { InfiniteScroll } from '@hamur/ui-vue/infinite-scroll'
import { play } from './_play'

interface Message {
  id: number
  author: string
  text: string
}

const authors = ['Ada', 'Grace', 'Linus']
const lines = [
  'Pushed the fix, the build is running.',
  'Can you look at the failing test?',
  'It passes here. I will rerun it.',
  'Merged. Thanks for the quick review.',
]

function makeMessages(from: number, to: number): Message[] {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const id = from + index
    return { id, author: authors[id % authors.length], text: lines[id % lines.length] }
  })
}

const messages = ref(makeMessages(31, 40))
const scroller = ref<HTMLElement | null>(null)

onMounted(() => {
  const element = scroller.value
  if (element) element.scrollTop = element.scrollHeight
})

async function load() {
  const first = messages.value[0].id
  const older = await new Promise<Message[]>((resolve) =>
    setTimeout(() => resolve(makeMessages(Math.max(1, first - 10), first - 1)), 400),
  )
  messages.value = [...older, ...messages.value]
}
</script>

<template>
  <div class="stack">
    <InfiniteScroll.Root
      class="infinite-scroll"
      :has-more="false"
      :has-more-start="messages[0].id > 1"
      :on-load-more="load"
      v-bind="play('Root')"
    >
      <div ref="scroller" class="infinite-scroll-scroller">
        <InfiniteScroll.Sentinel
          side="start"
          class="infinite-scroll-edge"
          v-bind="play('Sentinel')"
        >
          <InfiniteScroll.Loading class="infinite-scroll-status" v-bind="play('Loading')">
            Loading older messages…
          </InfiniteScroll.Loading>
          <InfiniteScroll.End class="infinite-scroll-status" v-bind="play('End')">
            This is the start of the conversation.
          </InfiniteScroll.End>
        </InfiniteScroll.Sentinel>
        <InfiniteScroll.Feed
          class="infinite-scroll-feed"
          aria-label="Messages"
          v-bind="play('Feed')"
        >
          <InfiniteScroll.Article
            v-for="(message, index) in messages"
            :key="message.id"
            class="infinite-scroll-article"
            :index="index"
            :aria-labelledby="`infinite-scroll-start-${message.id}`"
            v-bind="play('Article')"
          >
            <h4 :id="`infinite-scroll-start-${message.id}`" class="infinite-scroll-title">
              {{ message.author }} · #{{ message.id }}
            </h4>
            <p class="infinite-scroll-body">{{ message.text }}</p>
          </InfiniteScroll.Article>
        </InfiniteScroll.Feed>
      </div>
    </InfiniteScroll.Root>
    <p class="muted">{{ messages.length }} of 40 messages loaded</p>
  </div>
</template>
