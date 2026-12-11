<script setup lang="ts">
import { ref } from 'vue'
import { Splitter } from '@hamur/ui-vue/splitter'

const COOKIE = 'splitter-layout'

// An app reads the cookie on the server and passes it as defaultValue; the showcase has no server.
function readLayout(): Record<string, number> | undefined {
  if (typeof document === 'undefined') return undefined
  const entry = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`))
  if (!entry) return undefined
  try {
    return JSON.parse(decodeURIComponent(entry.slice(COOKIE.length + 1)))
  } catch {
    return undefined
  }
}

function writeLayout(value: Record<string, number>) {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(value))}; path=/; max-age=31536000; samesite=lax`
}

const initial = readLayout()
const saved = ref(initial)
function onValueCommitted(value: Record<string, number>) {
  writeLayout(value)
  saved.value = value
}
</script>

<template>
  <div class="stack splitter-example">
    <Splitter.Root
      class="splitter"
      :default-value="initial ?? { list: 40, reader: 60 }"
      @value-committed="onValueCommitted"
    >
      <Splitter.Panel value="list" aria-label="List" :min-size="25" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">List</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" />
      <Splitter.Panel value="reader" aria-label="Reader" :min-size="25" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Reader</p>
          <p class="muted">Resize, then reload the page: the layout comes back.</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
    <p class="muted">
      {{
        saved
          ? `Saved ${Math.round(saved.list)} / ${Math.round(saved.reader)}`
          : 'Nothing saved yet'
      }}
    </p>
  </div>
</template>
