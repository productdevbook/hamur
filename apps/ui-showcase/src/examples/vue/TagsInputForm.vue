<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { TagsInput } from '@hamur/ui-vue/tags-input'
import { play } from '../play'

const MAX = 4

type Rejection = { text: string; errors: string[]; message: string | undefined }

function explain(rejection: Rejection) {
  if (rejection.message) return rejection.message
  if (rejection.errors[0] === 'duplicate') return `${rejection.text} is already added.`
  return `No more than ${MAX} skills.`
}

const skills = ref<string[]>([])
const refused = ref('')
const submitted = ref('')
const validateTag = (text: string) =>
  /^[a-z][a-z0-9-]*$/.test(text) || 'Use lowercase letters, digits and hyphens.'
function onValueChange() {
  refused.value = ''
}
function onTagReject(rejections: Rejection[]) {
  refused.value = explain(rejections[0])
}
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="skills" class="field">
      <Field.Label>Skills</Field.Label>
      <TagsInput.Root
        v-model:value="skills"
        class="tags-input"
        :max="MAX"
        required
        :validate-tag="validateTag"
        v-bind="play('Root')"
        @value-change="onValueChange"
        @tag-reject="onTagReject"
      >
        <TagsInput.List class="tags-input-list" v-bind="play('List')">
          <TagsInput.Tag
            v-for="skill in skills"
            :key="skill"
            :value="skill"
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
        <TagsInput.Input
          class="tags-input-input"
          placeholder="e.g. typescript"
          v-bind="play('Input')"
        />
      </TagsInput.Root>
      <Field.Description class="muted">
        Up to {{ MAX }} skills, in lowercase letters, digits and hyphens.
      </Field.Description>
      <p v-if="refused" class="error">{{ refused }}</p>
      <Field.Error class="error" match="valueMissing">Add at least one skill.</Field.Error>
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
