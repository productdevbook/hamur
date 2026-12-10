<script setup lang="ts">
import {
  TagGroup,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagText,
} from '@/components/ui/tag-group'

const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'in-review', label: 'In review' },
  { value: 'merged', label: 'Merged' },
  { value: 'archived', label: 'Archived', disabled: true },
]
</script>

<template>
  <TagGroup
    aria-label="Status"
    selectable
    multiple
    :default-value="['open']"
    class="w-md max-w-full"
  >
    <TagGroupTag
      v-for="status in statuses"
      :key="status.value"
      :value="status.value"
      :disabled="status.disabled"
    >
      <TagGroupTagContent>
        <TagGroupTagText>{{ status.label }}</TagGroupTagText>
      </TagGroupTagContent>
    </TagGroupTag>
  </TagGroup>
</template>
