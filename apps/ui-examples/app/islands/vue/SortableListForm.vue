<script setup lang="ts">
import { h, ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { SortableList } from '@hamur/ui-vue/sortable-list'

const criteria = ['Speed', 'Price', 'Quality', 'Support']
const block = h('div')
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="priorities" class="field">
      <Field.Label class="sortable-list-heading" :native-label="false" :render="block">
        Rank what matters most
      </Field.Label>
      <SortableList.Root class="sortable-list" :default-value="criteria">
        <SortableList.List class="sortable-list-list">
          <template #item="item">
            <SortableList.Item :key="item" class="sortable-list-item" :value="item">
              <SortableList.Handle class="sortable-list-handle">
                <svg
                  class="sortable-list-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
                </svg>
              </SortableList.Handle>
              <span class="sortable-list-text">{{ item }}</span>
            </SortableList.Item>
          </template>
        </SortableList.List>
      </SortableList.Root>
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Save</button>
      <button class="button" type="reset" @click="submitted = ''">Reset</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
