<script setup lang="ts">
import { h, ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { TokenField } from '@hamur/ui-vue/token-field'
import { play } from './_play'

interface Entry {
  label: string
  handle: string
}

type Segment = { type: string; text: string; value?: unknown }

const people: Entry[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
]

const toToken = (person: Entry) => ({
  text: `@${person.handle}`,
  kind: 'person',
  value: person.handle,
})

const toIds = (value: readonly Segment[]) =>
  value
    .filter((segment) => segment.type === 'token')
    .map((segment) => segment.value)
    .join(',')

const read = (form: HTMLFormElement) =>
  [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')

const block = h('div')
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  submitted.value = read(details.event.target as HTMLFormElement)
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="to" class="field">
      <Field.Label :native-label="false" :render="block">To</Field.Label>
      <TokenField.Root
        placeholder="Type @ to pick people"
        required
        :items="people"
        :item-to-token="toToken"
        :get-form-value="toIds"
        v-bind="play('Root')"
      >
        <TokenField.Input class="token-field" v-bind="play('Input')" />
        <TokenField.Portal v-bind="play('Portal')">
          <TokenField.Positioner
            class="select-positioner"
            :side-offset="6"
            v-bind="play('Positioner')"
          >
            <TokenField.Popup class="select-popup token-field-popup" v-bind="play('Popup')">
              <TokenField.Empty class="combobox-empty" v-bind="play('Empty')"
                >No matches.</TokenField.Empty
              >
              <TokenField.List aria-label="People" class="select-list" v-bind="play('List')">
                <TokenField.Collection v-slot="person: Entry" v-bind="play('Collection')">
                  <TokenField.Item
                    :key="person.handle"
                    :value="person"
                    class="select-item plain"
                    v-bind="play('Item')"
                  >
                    {{ person.label }}
                  </TokenField.Item>
                </TokenField.Collection>
              </TokenField.List>
            </TokenField.Popup>
          </TokenField.Positioner>
        </TokenField.Portal>
      </TokenField.Root>
      <Field.Error class="error" match="valueMissing">Pick at least one person.</Field.Error>
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Send</button>
      <button class="button" type="reset">Reset</button>
    </div>
    <pre v-if="submitted" class="token-field-output">{{ submitted }}</pre>
  </Form>
</template>
