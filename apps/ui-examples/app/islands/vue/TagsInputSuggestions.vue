<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { Autocomplete } from '@hamur/ui-vue/autocomplete'
import { TagsInput } from '@hamur/ui-vue/tags-input'
import { play } from './_play'

const frameworks = ['angular', 'astro', 'next', 'nuxt', 'qwik', 'react', 'solid', 'svelte', 'vue']

const actionsRef: { current: { add(text: string): boolean } | null } = { current: null }
const tags = ref(['react'])
const typed = ref('')
const suggestions = computed(() =>
  frameworks.filter((framework) => !tags.value.includes(framework)),
)
function onTyped(next: string, details: { reason: string }) {
  if (details.reason === 'item-press') {
    actionsRef.current?.add(next)
    typed.value = ''
  } else {
    typed.value = next
  }
}
</script>

<template>
  <TagsInput.Root
    v-model:value="tags"
    v-model:input-value="typed"
    class="tags-input"
    :actions-ref="actionsRef"
    v-bind="play('Root')"
  >
    <TagsInput.List class="tags-input-list" aria-label="Frameworks" v-bind="play('List')">
      <TagsInput.Tag
        v-for="tag in tags"
        :key="tag"
        :value="tag"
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
    <Autocomplete.Root :items="suggestions" :value="typed" @value-change="onTyped">
      <Autocomplete.Input
        aria-label="Add a framework"
        placeholder="Add a framework"
        :render="h(TagsInput.Input, { class: 'tags-input-input' })"
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner class="select-positioner" :side-offset="6">
          <Autocomplete.Popup class="select-popup combobox-popup">
            <Autocomplete.Empty class="combobox-empty">No framework found.</Autocomplete.Empty>
            <Autocomplete.List class="select-list">
              <Autocomplete.Collection v-slot="framework">
                <Autocomplete.Item :key="framework" :value="framework" class="select-item plain">
                  {{ framework }}
                </Autocomplete.Item>
              </Autocomplete.Collection>
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  </TagsInput.Root>
</template>
