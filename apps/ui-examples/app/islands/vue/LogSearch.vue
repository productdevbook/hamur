<script setup lang="ts">
import { onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { Log } from '@hamur/ui-vue/log'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const lines = Array.from({ length: 60 }, (_, index) => {
  const status = index % 11 === 10 ? 500 : index % 7 === 6 ? 404 : 200
  return `${requests[index % requests.length]} ${status} in ${8 + ((index * 13) % 90)} ms`
})

function highlight(root: Element | null, query: string) {
  const ranges: Range[] = []
  const needle = query.trim().toLowerCase()
  if (root && needle) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!.toLowerCase()
      for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
        const found = new Range()
        found.setStart(node, at)
        found.setEnd(node, at + needle.length)
        ranges.push(found)
      }
    }
  }
  CSS.highlights?.set('log-search', new Highlight(...ranges))
  return ranges.length
}

const query = ref('')
const matches = ref(0)
const box = useTemplateRef<HTMLElement>('box')
watch(query, (next) => (matches.value = highlight(box.value, next)), { flush: 'post' })
onBeforeUnmount(() => CSS.highlights?.delete('log-search'))
</script>

<template>
  <div class="stack">
    <input
      v-model="query"
      type="search"
      class="log-input"
      aria-label="Highlight"
      placeholder="Highlight, for example 500"
    />
    <div ref="box">
      <Log.Root class="log-box" announce="count">
        <Log.Viewport class="log-viewport log-mono log-numbered" aria-label="Server requests">
          <Log.Content>
            <Log.Item v-for="(line, index) in lines" :key="index" class="log-line">
              {{ line }}
            </Log.Item>
          </Log.Content>
        </Log.Viewport>
        <Log.JumpToEnd class="button log-jump" />
        <Log.Status />
      </Log.Root>
    </div>
    <p class="muted">{{ matches }} matches</p>
  </div>
</template>
