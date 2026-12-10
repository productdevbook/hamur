<script setup lang="ts">
import { h, ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { SegmentGroup } from '@hamur/ui-vue/segment-group'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]
const block = h('div')
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="view" class="field">
      <Field.Label class="segment-group-label" :native-label="false" :render="block">
        Default view
      </Field.Label>
      <SegmentGroup.Root class="segment-group" default-value="week">
        <SegmentGroup.Indicator class="segment-group-indicator" />
        <SegmentGroup.Item
          v-for="view in views"
          :key="view.value"
          class="segment-group-item"
          :value="view.value"
        >
          {{ view.label }}
        </SegmentGroup.Item>
      </SegmentGroup.Root>
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Save</button>
      <button class="button" type="reset" @click="submitted = ''">Reset</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
