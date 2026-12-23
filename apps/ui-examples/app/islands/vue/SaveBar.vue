<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { SaveBar } from '@hamur/ui-vue/save-bar'
import { play } from './_play'

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))
const forms = ['save-bar-profile', 'save-bar-billing']
</script>

<template>
  <div class="save-bar-demo">
    <div class="save-bar-frame" role="region" aria-label="Account settings" tabindex="0">
      <div class="save-bar-forms">
        <Form id="save-bar-profile" class="stack" :submit-action="save">
          <h3 class="save-bar-heading">Profile</h3>
          <Field.Root name="name" class="field">
            <Field.Label>Name</Field.Label>
            <Field.Control class="input" required default-value="Ada Lovelace" />
            <Field.Error class="error" />
          </Field.Root>
          <Field.Root name="title" class="field">
            <Field.Label>Job title</Field.Label>
            <Field.Control class="input" default-value="Engineer" />
          </Field.Root>
        </Form>
        <Form id="save-bar-billing" class="stack" :submit-action="save">
          <h3 class="save-bar-heading">Billing</h3>
          <Field.Root name="city" class="field">
            <Field.Label>City</Field.Label>
            <Field.Control class="input" required default-value="London" />
            <Field.Error class="error" />
          </Field.Root>
        </Form>
      </div>
      <SaveBar.Root v-bind="play('Root', { forms })">
        <SaveBar.Status v-bind="play('Status')" />
        <SaveBar.Bar class="save-bar" v-bind="play('Bar')">
          <p class="save-bar-message">Unsaved changes</p>
          <SaveBar.Discard class="button" v-bind="play('Discard')">Discard</SaveBar.Discard>
          <SaveBar.Save class="button save-bar-primary" v-bind="play('Save')">Save</SaveBar.Save>
        </SaveBar.Bar>
      </SaveBar.Root>
    </div>
  </div>
</template>
