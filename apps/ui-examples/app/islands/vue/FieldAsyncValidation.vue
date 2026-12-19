<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'

const taken = ['ada', 'grace', 'linus']

const checkUsername = async (value: unknown) => {
  const name = String(value ?? '')
    .trim()
    .toLowerCase()
  if (name.length === 0) return null
  if (name.length < 3) return 'Use at least 3 characters.'
  await new Promise((resolve) => setTimeout(resolve, 300))
  return taken.includes(name) ? `"${name}" is taken. Try another name.` : null
}
</script>

<template>
  <Field.Root
    name="username"
    class="field"
    validation-mode="onChange"
    :validation-debounce-time="200"
    :validate="checkUsername"
    v-bind="play('Root')"
  >
    <Field.Label v-bind="play('Label')">Username</Field.Label>
    <Field.Control class="input" autocomplete="username" v-bind="play('Control')" />
    <Field.Description class="muted" v-bind="play('Description')"
      >At least 3 characters. ada, grace and linus are taken.</Field.Description
    >
    <Field.Error class="error" v-bind="play('Error')" />
  </Field.Root>
</template>
