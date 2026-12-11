<script setup lang="ts">
import { h, ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { TransferList } from '@hamur/ui-vue/transfer-list'

const toppings = ['Cheese', 'Mushrooms', 'Olives', 'Onions', 'Peppers', 'Tomatoes']
const block = h('div')
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="toppings" class="field">
      <Field.Label class="transfer-list-heading" :native-label="false" :render="block">
        Toppings
      </Field.Label>
      <TransferList.Root
        class="transfer-list"
        :items="toppings"
        :default-value="['Cheese']"
        required
      >
        <TransferList.Source class="transfer-list-side">
          <TransferList.Label class="transfer-list-label">Available</TransferList.Label>
          <TransferList.List class="transfer-list-list">
            <template #item="topping">
              <TransferList.Item :key="topping" class="transfer-list-item" :value="topping">
                <TransferList.ItemIndicator class="transfer-list-item-indicator"
                  >✓</TransferList.ItemIndicator
                >
                <TransferList.ItemText class="transfer-list-item-text">{{
                  topping
                }}</TransferList.ItemText>
              </TransferList.Item>
            </template>
          </TransferList.List>
          <TransferList.Empty class="transfer-list-empty">No topping left</TransferList.Empty>
        </TransferList.Source>
        <div class="transfer-list-actions">
          <TransferList.Action class="button" action="moveToTarget">Add</TransferList.Action>
          <TransferList.Action class="button" action="moveToSource">Remove</TransferList.Action>
        </div>
        <TransferList.Target class="transfer-list-side">
          <TransferList.Label class="transfer-list-label">On the pizza</TransferList.Label>
          <TransferList.List class="transfer-list-list">
            <template #item="topping">
              <TransferList.Item :key="topping" class="transfer-list-item" :value="topping">
                <TransferList.ItemIndicator class="transfer-list-item-indicator"
                  >✓</TransferList.ItemIndicator
                >
                <TransferList.ItemText class="transfer-list-item-text">{{
                  topping
                }}</TransferList.ItemText>
              </TransferList.Item>
            </template>
          </TransferList.List>
          <TransferList.Empty class="transfer-list-empty"
            >Choose one topping or more</TransferList.Empty
          >
        </TransferList.Target>
      </TransferList.Root>
      <Field.Error class="error" />
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Order</button>
      <button class="button" type="reset" @click="submitted = ''">Reset</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
