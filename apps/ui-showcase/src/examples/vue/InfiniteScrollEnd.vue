<script setup lang="ts">
import { ref } from 'vue'
import { InfiniteScroll } from '@hamur/ui-vue/infinite-scroll'
import { play } from '../play'

interface Post {
  id: number
  title: string
  body: string
}

const TOTAL = 25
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

async function load() {
  const next = await new Promise<Post[]>((resolve) =>
    setTimeout(() => resolve(makePosts(posts.value.length)), 300),
  )
  posts.value = [...posts.value, ...next]
}
</script>

<template>
  <div class="stack">
    <InfiniteScroll.Root
      class="infinite-scroll"
      :has-more="posts.length < TOTAL"
      :total-count="TOTAL"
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
            :aria-labelledby="`infinite-scroll-end-${post.id}`"
            v-bind="play('Article')"
          >
            <h4 :id="`infinite-scroll-end-${post.id}`" class="infinite-scroll-title">
              {{ post.title }}
            </h4>
            <p class="infinite-scroll-body">{{ post.body }}</p>
          </InfiniteScroll.Article>
        </InfiniteScroll.Feed>
        <InfiniteScroll.Sentinel class="infinite-scroll-edge" v-bind="play('Sentinel')">
          <InfiniteScroll.Loading class="infinite-scroll-status" v-bind="play('Loading')">
            Loading more posts…
          </InfiniteScroll.Loading>
          <InfiniteScroll.End class="infinite-scroll-status" v-bind="play('End')">
            You have seen all {{ TOTAL }} posts.
          </InfiniteScroll.End>
        </InfiniteScroll.Sentinel>
      </div>
    </InfiniteScroll.Root>
    <p class="muted">{{ posts.length }} of {{ TOTAL }} posts loaded</p>
  </div>
</template>
