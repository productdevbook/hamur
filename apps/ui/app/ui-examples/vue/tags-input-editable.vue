<script setup lang="ts">
import { ref } from 'vue'
import {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from '@/components/ui/tags-input'

const topics = ref(['react', 'vue'])
</script>

<!-- Enter or a double-click on a tag edits it; typing a topic already there is refused. -->
<template>
  <TagsInput v-model:value="topics" editable class="w-md max-w-full">
    <TagsInputList aria-label="Topics">
      <TagsInputTag v-for="topic in topics" :key="topic" :value="topic">
        <TagsInputTagContent>
          <TagsInputTagText />
          <TagsInputTagEditInput />
          <TagsInputTagRemove />
        </TagsInputTagContent>
      </TagsInputTag>
    </TagsInputList>
    <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
    <TagsInputClear aria-label="Remove all topics" />
  </TagsInput>
</template>
