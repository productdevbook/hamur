<script setup lang="ts">
import { ref } from 'vue'
import { TagGroup } from '@hamur/ui-vue/tag-group'
import { play } from '../play'

const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'in-review', label: 'In review' },
  { value: 'merged', label: 'Merged' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived', disabled: true },
]
const selected = ref<string[]>(['open'])
</script>

<template>
  <div class="stack">
    <TagGroup.Root
      v-model:value="selected"
      class="tag-group"
      aria-label="Status"
      selectable
      multiple
      v-bind="play('Root')"
    >
      <TagGroup.Tag
        v-for="status in statuses"
        :key="status.value"
        :value="status.value"
        :disabled="status.disabled"
        class="tag-group-tag"
        v-bind="play('Tag')"
      >
        <TagGroup.TagContent class="tag-group-chip" v-bind="play('TagContent')">
          <TagGroup.TagText class="tag-group-text" v-bind="play('TagText')">
            {{ status.label }}
          </TagGroup.TagText>
        </TagGroup.TagContent>
      </TagGroup.Tag>
    </TagGroup.Root>
    <p class="muted">Showing: {{ selected.join(', ') || 'everything' }}</p>
  </div>
</template>
