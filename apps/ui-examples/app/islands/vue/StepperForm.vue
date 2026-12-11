<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { Stepper } from '@hamur/ui-vue/stepper'
import { play } from './_play'

const steps = [
  { value: 'account', title: 'Account' },
  { value: 'profile', title: 'Profile' },
  { value: 'confirm', title: 'Confirm' },
]
const created = ref('')
const onFormSubmit = (values: Record<string, unknown>) => {
  created.value = `Created an account for ${String(values.email)}`
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Stepper.Root class="stepper" default-value="account" v-bind="play('Root')">
      <Stepper.List class="stepper-list" aria-label="Sign up" v-bind="play('List')">
        <Stepper.Item
          v-for="(step, index) in steps"
          :key="step.value"
          :value="step.value"
          class="stepper-item"
          v-bind="play('Item')"
        >
          <Stepper.Trigger class="stepper-trigger" v-bind="play('Trigger')">
            <Stepper.Indicator class="stepper-indicator" v-bind="play('Indicator')" />
            <Stepper.Title class="stepper-title" v-bind="play('Title')">{{
              step.title
            }}</Stepper.Title>
          </Stepper.Trigger>
          <Stepper.Separator
            v-if="index < steps.length - 1"
            class="stepper-separator"
            v-bind="play('Separator')"
          />
        </Stepper.Item>
      </Stepper.List>
      <Stepper.Panel value="account" class="stepper-panel" v-bind="play('Panel')">
        <Field.Root name="email" class="field">
          <Field.Label>Email</Field.Label>
          <Field.Control type="email" class="input" required placeholder="ada@example.com" />
          <Field.Error class="error" />
        </Field.Root>
      </Stepper.Panel>
      <Stepper.Panel value="profile" class="stepper-panel" v-bind="play('Panel')">
        <Field.Root name="name" class="field">
          <Field.Label>Name</Field.Label>
          <Field.Control class="input" required placeholder="Ada Lovelace" />
          <Field.Error class="error" />
        </Field.Root>
      </Stepper.Panel>
      <Stepper.Panel value="confirm" class="stepper-panel" v-bind="play('Panel')">
        <div class="stack">
          <p class="stepper-note">Check your details, then create the account.</p>
          <button class="button" type="submit">Create account</button>
        </div>
      </Stepper.Panel>
      <div class="stepper-nav">
        <Stepper.Previous class="button" v-bind="play('Previous')">Back</Stepper.Previous>
        <Stepper.Value class="stepper-value" v-bind="play('Value')" />
        <Stepper.Next class="button" v-bind="play('Next')">Continue</Stepper.Next>
      </div>
    </Stepper.Root>
    <p v-if="created" class="muted">{{ created }}</p>
  </Form>
</template>
