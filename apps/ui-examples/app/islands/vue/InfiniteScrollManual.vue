<script setup lang="ts">
import { ref } from 'vue'
import { InfiniteScroll } from '@hamur/ui-vue/infinite-scroll'
import { play } from './_play'

interface Post {
  id: number
  title: string
  body: string
}

const topics = [
  'The build now caches its dependencies between runs.',
  'A smaller bundle for the date picker, with the same API.',
  'Keyboard users can reach every control without a mouse.',
  'The release notes list what changed since the last tag.',
  'Dark mode follows the system setting unless it is overridden.',
]

function makePosts(offset: number): Post[] {
  return Array.from({ length: 5 }, (_, index) => {
    const id = offset + index + 1
    return { id, title: `Post ${id}`, body: topics[id % topics.length] }
  })
}

const posts = ref(makePosts(0))
const error = ref(false)
let failNext = true

async function load() {
  error.value = false
  try {
    const next = await new Promise<Post[]>((resolve, reject) =>
      setTimeout(() => {
        if (failNext && posts.value.length === 5) {
          failNext = false
          reject(new Error('Network error'))
        } else resolve(makePosts(posts.value.length))
      }, 400),
    )
    posts.value = [...posts.value, ...next]
  } catch {
    error.value = true
  }
}
</script>

<template>
  <div class="stack">
    <InfiniteScroll.Root
      class="infinite-scroll"
      mode="manual"
      :error="error"
      :has-more="posts.length < 20"
      :on-load-more="load"
      v-bind="play('Root')"
    >
      <div class="infinite-scroll-scroller">
        <InfiniteScroll.Feed class="infinite-scroll-feed" aria-label="Posts" v-bind="play('Feed')">
          <InfiniteScroll.Article
            v-for="(post, index) in posts"
            :key="post.id"
            class="infinite-scroll-article"
            :index="index"
            :aria-labelledby="`infinite-scroll-manual-${post.id}`"
            v-bind="play('Article')"
          >
            <h4 :id="`infinite-scroll-manual-${post.id}`" class="infinite-scroll-title">
              {{ post.title }}
            </h4>
            <p class="infinite-scroll-body">{{ post.body }}</p>
          </InfiniteScroll.Article>
        </InfiniteScroll.Feed>
        <InfiniteScroll.Sentinel class="infinite-scroll-edge" v-bind="play('Sentinel')">
          <InfiniteScroll.Loading class="infinite-scroll-status" v-bind="play('Loading')">
            Loading more posts…
          </InfiniteScroll.Loading>
          <InfiniteScroll.Error class="infinite-scroll-status" v-bind="play('Error')">
            The posts could not be loaded.
          </InfiniteScroll.Error>
          <InfiniteScroll.End class="infinite-scroll-status" v-bind="play('End')">
            No more posts.
          </InfiniteScroll.End>
          <InfiniteScroll.Trigger class="button infinite-scroll-trigger" v-bind="play('Trigger')">
            {{ error ? 'Try again' : 'Load more' }}
          </InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
      </div>
    </InfiniteScroll.Root>
  </div>
</template>
