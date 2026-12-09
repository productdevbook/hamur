<script setup lang="ts">
import { ref } from 'vue'
import { TagsInput } from '@hamur/ui-vue/tags-input'
import { play } from '../play'

const emails = ref(['ada@example.com', 'grace@example.com'])
</script>

<template>
  <div class="stack">
    <TagsInput.Root v-model:value="emails" class="tags-input" editable v-bind="play('Root')">
      <TagsInput.List class="tags-input-list" aria-label="Recipients" v-bind="play('List')">
        <TagsInput.Tag
          v-for="email in emails"
          :key="email"
          :value="email"
          class="tags-input-tag"
          v-bind="play('Tag')"
        >
          <TagsInput.TagContent class="tags-input-chip" v-bind="play('TagContent')">
            <TagsInput.TagText class="tags-input-text" v-bind="play('TagText')" />
            <TagsInput.TagEditInput class="tags-input-edit" v-bind="play('TagEditInput')" />
            <TagsInput.TagRemove class="tags-input-remove" v-bind="play('TagRemove')">
              <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </TagsInput.TagRemove>
          </TagsInput.TagContent>
        </TagsInput.Tag>
      </TagsInput.List>
      <TagsInput.Input
        class="tags-input-input"
        aria-label="Add a recipient"
        placeholder="Add a recipient"
        v-bind="play('Input')"
      />
    </TagsInput.Root>
    <p class="muted">
      Press Enter on a recipient, or double-click it, to edit it; Enter saves and Escape cancels.
    </p>
    <p class="muted">To: {{ emails.join(', ') || 'nobody' }}</p>
  </div>
</template>
