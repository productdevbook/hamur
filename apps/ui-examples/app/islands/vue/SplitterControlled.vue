<script setup lang="ts">
import { ref } from 'vue'
import { Splitter, type SplitterRootChangeEventDetails } from '@hamur/ui-vue/splitter'

const layouts = [
  { code: 30, preview: 70 },
  { code: 50, preview: 50 },
  { code: 70, preview: 30 },
]
const value = ref<Record<string, number>>({ code: 50, preview: 50 })
const reason = ref('none yet')
function onValueChange(next: Record<string, number>, details: SplitterRootChangeEventDetails) {
  value.value = next
  reason.value = details.reason
}
</script>

<template>
  <div class="stack splitter-example">
    <Splitter.Root class="splitter" :value="value" @value-change="onValueChange">
      <Splitter.Panel value="code" aria-label="Code" :min-size="20" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Code</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" />
      <Splitter.Panel value="preview" aria-label="Preview" :min-size="20" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Preview</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
    <div class="splitter-toolbar">
      <button
        v-for="layout in layouts"
        :key="layout.code"
        type="button"
        class="button"
        @click="value = layout"
      >
        {{ layout.code }} / {{ layout.preview }}
      </button>
    </div>
    <p class="muted">
      Code {{ Math.round(value.code) }}% · Preview {{ Math.round(value.preview) }}% · {{ reason }}
    </p>
  </div>
</template>
