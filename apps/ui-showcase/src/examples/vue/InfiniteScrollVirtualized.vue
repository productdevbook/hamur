<script setup lang="ts">
import { ref } from 'vue'
import { InfiniteScroll } from '@hamur/ui-vue/infinite-scroll'
import { Virtualizer } from '@hamur/ui-vue/virtualizer'
import { play } from '../play'

interface Post {
  id: number
  title: string
  body: string
}

const TOTAL = 10000
const topics = [
  'The build now caches its dependencies between runs.',
  'A smaller bundle for the date picker, with the same API.',
  'Keyboard users can reach every control without a mouse.',
  'The release notes list what changed since the last tag.',
  'Dark mode follows the system setting unless it is overridden.',
]

function makePosts(offset: number): Post[] {
  return Array.from({ length: 50 }, (_, index) => {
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
      :item-count="posts.length"
      :total-count="TOTAL"
      :on-load-more="load"
      v-bind="play('Root')"
    >
      <div class="infinite-scroll-scroller">
        <InfiniteScroll.Feed class="infinite-scroll-feed" aria-label="Posts" v-bind="play('Feed')">
          <Virtualizer
            :items="posts"
            :get-item-key="(post: Post) => post.id"
            :item-height="72"
            item-aria="none"
            :scroll-element="null"
          >
            <template #default="{ item, index, props }">
              <div v-bind="props">
                <InfiniteScroll.Article
                  class="infinite-scroll-article infinite-scroll-fixed"
                  :index="index"
                  :aria-labelledby="`infinite-scroll-virtual-${item.id}`"
                  v-bind="play('Article')"
                >
                  <h4 :id="`infinite-scroll-virtual-${item.id}`" class="infinite-scroll-title">
                    {{ item.title }}
                  </h4>
                  <p class="infinite-scroll-body">{{ item.body }}</p>
                </InfiniteScroll.Article>
              </div>
            </template>
          </Virtualizer>
        </InfiniteScroll.Feed>
        <InfiniteScroll.Sentinel class="infinite-scroll-edge" v-bind="play('Sentinel')">
          <InfiniteScroll.Loading class="infinite-scroll-status" v-bind="play('Loading')">
            Loading more posts…
          </InfiniteScroll.Loading>
        </InfiniteScroll.Sentinel>
      </div>
    </InfiniteScroll.Root>
    <p class="muted">{{ posts.length }} of 10,000 posts loaded</p>
  </div>
</template>
