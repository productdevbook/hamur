<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Fieldset } from '@hamur/ui-vue/fieldset'
import { Form } from '@hamur/ui-vue/form'
import { Repeater } from '@hamur/ui-vue/repeater'

const phones = [{ id: 'first' }]
let added = 0
const createPhone = () => ({ id: `phone-${(added += 1)}` })
const errors = ref<Record<string, string>>({})
const submitted = ref('')

function onFormSubmit(values: Record<string, unknown>, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  const short = Object.entries(values)
    .filter(([name, value]) => name.endsWith('.number') && String(value).length < 7)
    .map(([name]) => [name, 'Enter at least 7 digits.'])
  errors.value = Object.fromEntries(short)
  submitted.value = short.length
    ? ''
    : [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
function reset() {
  errors.value = {}
  submitted.value = ''
}
</script>

<template>
  <Form class="stack repeater" :errors="errors" @form-submit="onFormSubmit">
    <Repeater.Root
      class="repeater"
      name="phones"
      :default-value="phones"
      :create-item="createPhone"
      :min="1"
    >
      <Repeater.List class="repeater-list" aria-label="Phone numbers">
        <template #item="{ item: phone, row }">
          <Repeater.Item class="repeater-item" :value="phone">
            <Fieldset.Root class="repeater-fields">
              <Fieldset.Legend class="repeater-legend">Phone {{ row.index + 1 }}</Fieldset.Legend>
              <Field.Root :name="row.name('number')" class="field">
                <Field.Label>Number</Field.Label>
                <Field.Control class="input" type="tel" required />
                <Field.Error class="error" />
              </Field.Root>
              <Field.Root :name="row.name('kind')" class="field">
                <Field.Label>Kind</Field.Label>
                <Field.Control class="input" default-value="mobile" />
              </Field.Root>
            </Fieldset.Root>
            <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
          </Repeater.Item>
        </template>
      </Repeater.List>
      <div class="row">
        <Repeater.Add class="button">Add phone</Repeater.Add>
        <Repeater.Undo class="button">Undo remove</Repeater.Undo>
      </div>
    </Repeater.Root>
    <div class="row">
      <button class="button" type="submit">Save</button>
      <button class="button" type="reset" @click="reset">Reset</button>
    </div>
    <pre v-if="submitted" class="repeater-output">{{ submitted }}</pre>
  </Form>
</template>
