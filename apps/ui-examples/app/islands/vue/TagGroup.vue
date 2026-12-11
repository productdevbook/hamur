<script setup lang="ts">
import { ref } from 'vue'
import { TagGroup } from '@hamur/ui-vue/tag-group'
import { play } from './_play'

const initial = ['bug', 'docs', 'performance', 'good first issue']
const labels = ref(initial)
function onRemove(values: string[]) {
  labels.value = labels.value.filter((label) => !values.includes(label))
}
</script>

<template>
  <div class="stack">
    <TagGroup.Root class="tag-group" aria-label="Labels" v-bind="play('Root')" @remove="onRemove">
      <TagGroup.Tag
        v-for="label in labels"
        :key="label"
        :value="label"
        class="tag-group-tag"
        v-bind="play('Tag')"
      >
        <TagGroup.TagContent class="tag-group-chip" v-bind="play('TagContent')">
          <TagGroup.TagText class="tag-group-text" v-bind="play('TagText')" />
          <TagGroup.TagRemove class="tag-group-remove" v-bind="play('TagRemove')">
            <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </TagGroup.TagRemove>
        </TagGroup.TagContent>
      </TagGroup.Tag>
      <TagGroup.Empty class="tag-group-empty" v-bind="play('Empty')">No labels.</TagGroup.Empty>
    </TagGroup.Root>
    <div>
      <button type="button" class="button" @click="labels = initial">Reset labels</button>
    </div>
  </div>
</template>
