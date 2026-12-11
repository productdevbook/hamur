<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

const sizes = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
]
const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'olives', label: 'Olives' },
  { value: 'peppers', label: 'Peppers' },
]
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  // A multiple listbox submits one entry per value: toppings=cheese&toppings=olives.
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="size" class="field">
      <Field.Label class="listbox-label">Size</Field.Label>
      <Listbox.Root class="listbox" required v-bind="play('Root')">
        <Listbox.Item
          v-for="size in sizes"
          :key="size.value"
          :value="size.value"
          class="listbox-item"
          v-bind="play('Item')"
        >
          <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
            >✓</Listbox.ItemIndicator
          >
          <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
            size.label
          }}</Listbox.ItemText>
        </Listbox.Item>
      </Listbox.Root>
      <Field.Error class="error" />
    </Field.Root>
    <Field.Root name="toppings" class="field">
      <Field.Label class="listbox-label">Toppings</Field.Label>
      <Listbox.Root
        class="listbox"
        multiple
        :default-value="['cheese', 'olives']"
        v-bind="play('Root')"
      >
        <Listbox.Item
          v-for="topping in toppings"
          :key="topping.value"
          :value="topping.value"
          class="listbox-item"
          v-bind="play('Item')"
        >
          <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
            >✓</Listbox.ItemIndicator
          >
          <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
            topping.label
          }}</Listbox.ItemText>
        </Listbox.Item>
      </Listbox.Root>
    </Field.Root>
    <button class="button" type="submit">Order</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
