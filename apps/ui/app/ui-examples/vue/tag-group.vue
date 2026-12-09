<script setup lang="ts">
import { ref } from 'vue'
import {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '@/components/ui/tag-group'

const labels = ref(['bug', 'docs', 'performance'])
const remove = (values: string[]) => {
  labels.value = labels.value.filter((label) => !values.includes(label))
}
</script>

<!-- shadcn has no Tag Group; its chips are the Tags Input's and its remove buttons the Button's. -->
<template>
  <TagGroup aria-label="Labels" @remove="remove" class="w-md max-w-full">
    <TagGroupTag v-for="label in labels" :key="label" :value="label">
      <TagGroupTagContent>
        <TagGroupTagText />
        <TagGroupTagRemove />
      </TagGroupTagContent>
    </TagGroupTag>
    <TagGroupEmpty>No labels.</TagGroupEmpty>
  </TagGroup>
</template>
