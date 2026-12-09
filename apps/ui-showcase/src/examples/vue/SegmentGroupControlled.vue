<script setup lang="ts">
import { ref } from 'vue'
import { SegmentGroup } from '@hamur/ui-vue/segment-group'

type Align = 'left' | 'center' | 'right'

const alignments: { value: Align; label: string; lines: string[] }[] = [
  { value: 'left', label: 'Align left', lines: ['M4 6h16', 'M4 12h10', 'M4 18h14'] },
  { value: 'center', label: 'Align center', lines: ['M4 6h16', 'M7 12h10', 'M5 18h14'] },
  { value: 'right', label: 'Align right', lines: ['M4 6h16', 'M10 12h10', 'M6 18h14'] },
]
const align = ref<Align>('left')
</script>

<template>
  <div class="stack">
    <div class="row">
      <SegmentGroup.Root v-model:value="align" class="segment-group" aria-label="Text alignment">
        <SegmentGroup.Indicator class="segment-group-indicator" />
        <SegmentGroup.Item
          v-for="alignment in alignments"
          :key="alignment.value"
          class="segment-group-item segment-group-icon"
          :value="alignment.value"
          :aria-label="alignment.label"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path v-for="d in alignment.lines" :key="d" :d="d" />
          </svg>
        </SegmentGroup.Item>
      </SegmentGroup.Root>
      <button type="button" class="button segment-group-reset" @click="align = 'left'">
        Reset
      </button>
    </div>
    <p class="segment-group-preview" :style="{ textAlign: align }">
      The quick brown fox jumps over the lazy dog.
    </p>
    <p class="muted segment-group-value">Alignment: {{ align }}</p>
  </div>
</template>
