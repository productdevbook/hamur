<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { TagsInput } from '@hamur/ui-vue/tags-input'
import { play } from '../play'

const topics = ref(['react', 'vue', 'svelte'])
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Topics</Field.Label>
    <TagsInput.Root v-model:value="topics" class="tags-input" v-bind="play('Root')">
      <TagsInput.List class="tags-input-list" v-bind="play('List')">
        <TagsInput.Tag
          v-for="topic in topics"
          :key="topic"
          :value="topic"
          class="tags-input-tag"
          v-bind="play('Tag')"
        >
          <TagsInput.TagContent class="tags-input-chip" v-bind="play('TagContent')">
            <TagsInput.TagText class="tags-input-text" v-bind="play('TagText')" />
            <TagsInput.TagRemove class="tags-input-remove" v-bind="play('TagRemove')">
              <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </TagsInput.TagRemove>
          </TagsInput.TagContent>
        </TagsInput.Tag>
      </TagsInput.List>
      <TagsInput.Input class="tags-input-input" placeholder="Add a topic" v-bind="play('Input')" />
      <TagsInput.Clear
        class="tags-input-clear"
        aria-label="Remove all topics"
        v-bind="play('Clear')"
      >
        <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </TagsInput.Clear>
    </TagsInput.Root>
    <Field.Description class="muted">Press Enter or type a comma to add a topic.</Field.Description>
  </Field.Root>
</template>
