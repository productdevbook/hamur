<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { LinkCard } from '@hamur/ui-vue/link-card'
import { play } from './_play'

const POSTS = [
  {
    path: '/posts/tides',
    title: 'Reading a tide table',
    text: 'Heights are measured from chart datum.',
  },
  {
    path: '/posts/knots',
    title: 'Three knots worth knowing',
    text: 'A bowline, a clove hitch and a figure of eight.',
  },
]

const article = h('article')
const path = ref('/posts')

const AppLink = defineComponent({
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      path.value = props.to
    }
    return () => h('a', { href: props.to, onClick }, slots.default?.())
  },
})
</script>

<template>
  <div class="stack">
    <p class="muted">Route {{ path }}</p>
    <LinkCard.Root
      v-for="post in POSTS"
      :key="post.path"
      class="link-card"
      :render="article"
      v-bind="play('Root')"
    >
      <h3 class="link-card-title">
        <LinkCard.Link
          class="link-card-link"
          :render="h(AppLink, { to: post.path })"
          v-bind="play('Link')"
        >
          {{ post.title }}
        </LinkCard.Link>
      </h3>
      <p class="link-card-text">{{ post.text }}</p>
    </LinkCard.Root>
  </div>
</template>
