<script setup lang="ts">
import { ref } from 'vue'
import {
  TagsInput,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@/components/ui/tags-input'

const topics = ref(['react', 'vue', 'svelte'])
</script>

<!-- shadcn has no Tags Input; its box is the Input's and its remove buttons are the Button's. -->
<template>
  <TagsInput v-model:value="topics" class="w-md max-w-full">
    <TagsInputList aria-label="Topics">
      <TagsInputTag v-for="topic in topics" :key="topic" :value="topic">
        <TagsInputTagContent>
          <TagsInputTagText />
          <TagsInputTagRemove />
        </TagsInputTagContent>
      </TagsInputTag>
    </TagsInputList>
    <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
  </TagsInput>
</template>
