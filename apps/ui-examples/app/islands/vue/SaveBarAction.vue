<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { SaveBar } from '@hamur/ui-vue/save-bar'
import { play } from './_play'

const saved = ref('')
const forms = ['save-bar-shop', 'save-bar-address']

async function saveAction(values: Record<string, unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 800))
  if (values.slug === 'admin') {
    return { errors: { slug: 'This address is taken.' } }
  }
  saved.value = JSON.stringify(values)
  return undefined
}
</script>

<template>
  <div class="save-bar-demo">
    <div class="save-bar-frame" role="region" aria-label="Shop settings" tabindex="0">
      <div class="save-bar-forms">
        <Form id="save-bar-shop" class="stack">
          <h3 class="save-bar-heading">Shop</h3>
          <Field.Root name="shop" class="field">
            <Field.Label>Shop name</Field.Label>
            <Field.Control class="input" required default-value="Corner Bakery" />
            <Field.Error class="error" />
          </Field.Root>
        </Form>
        <Form id="save-bar-address" class="stack">
          <h3 class="save-bar-heading">Web address</h3>
          <Field.Root name="slug" class="field">
            <Field.Label>Address</Field.Label>
            <Field.Control class="input" required default-value="corner-bakery" />
            <Field.Description class="muted">Try “admin” to see an error.</Field.Description>
            <Field.Error class="error" />
          </Field.Root>
        </Form>
      </div>
      <SaveBar.Root v-bind="play('Root', { forms, saveAction })">
        <SaveBar.Status v-bind="play('Status')" />
        <SaveBar.Bar class="save-bar" v-bind="play('Bar')">
          <p class="save-bar-message">Unsaved changes</p>
          <SaveBar.Discard class="button" v-bind="play('Discard')">Discard</SaveBar.Discard>
          <SaveBar.Save class="button save-bar-primary" v-bind="play('Save')">Save</SaveBar.Save>
        </SaveBar.Bar>
      </SaveBar.Root>
    </div>
    <output class="output save-bar-log">{{ saved }}</output>
  </div>
</template>
