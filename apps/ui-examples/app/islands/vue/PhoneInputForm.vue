<script setup lang="ts">
import { ref } from 'vue'
import { Combobox } from '@hamur/ui-vue/combobox'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { PhoneInput } from '@hamur/ui-vue/phone-input'
import metadata from '@hamur/phone-data'
import { play } from './_play'

const countries = ['US', 'CA', 'GB', 'DE', 'FR', 'ES', 'IT', 'TR', 'JP', 'BR', 'IN', 'AU']
const names = new Intl.DisplayNames('en', { type: 'region' })
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="phone" class="field">
      <Field.Label>Phone number</Field.Label>
      <PhoneInput.Root
        class="phone-input"
        required
        :metadata="metadata"
        :countries="countries"
        default-country="US"
        locale="en"
        v-bind="play('Root')"
      >
        <PhoneInput.Trigger
          class="phone-input-trigger"
          aria-label="Country"
          v-bind="play('Trigger')"
        >
          <PhoneInput.Flag v-bind="play('Flag')" />
          <PhoneInput.CallingCode v-bind="play('CallingCode')" />
          <PhoneInput.Icon class="phone-input-icon" v-bind="play('Icon')" />
        </PhoneInput.Trigger>
        <PhoneInput.Input
          class="input phone-input-input"
          autocomplete="tel"
          v-bind="play('Input')"
        />
        <PhoneInput.Portal v-bind="play('Portal')">
          <PhoneInput.Positioner
            class="phone-input-positioner"
            :side-offset="6"
            align="start"
            v-bind="play('Positioner')"
          >
            <PhoneInput.Popup class="phone-input-popup" v-bind="play('Popup')">
              <PhoneInput.Search
                class="input phone-input-search"
                aria-label="Search countries"
                v-bind="play('Search')"
              />
              <PhoneInput.Empty class="phone-input-empty" v-bind="play('Empty')"
                >No country found</PhoneInput.Empty
              >
              <PhoneInput.List class="phone-input-list" v-bind="play('List')">
                <Combobox.Collection v-slot="region: string" v-bind="play('Collection')">
                  <PhoneInput.Item
                    :key="region"
                    :value="region"
                    class="phone-input-item"
                    v-bind="play('Item')"
                  >
                    <PhoneInput.Flag />
                    <span class="phone-input-name">{{ names.of(region) }}</span>
                    <PhoneInput.CallingCode class="phone-input-code" />
                  </PhoneInput.Item>
                </Combobox.Collection>
              </PhoneInput.List>
            </PhoneInput.Popup>
          </PhoneInput.Positioner>
        </PhoneInput.Portal>
      </PhoneInput.Root>
      <Field.Description class="muted">We only call about your order.</Field.Description>
      <Field.Error class="error" match="valueMissing"
        >Enter a phone number before you send.</Field.Error
      >
      <Field.Error class="error" match="patternMismatch"
        >That number is too short or too long for the country.</Field.Error
      >
    </Field.Root>
    <button class="button" type="submit">Send</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
