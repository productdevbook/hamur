<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'
</script>

<template>
  <Field.Root name="email" class="field" validation-mode="onBlur" v-bind="play('Root')">
    <Field.Label v-bind="play('Label')">Email</Field.Label>
    <Field.Control
      class="input"
      type="email"
      required
      placeholder="name@example.com"
      v-bind="play('Control')"
    />
    <Field.Description class="muted" v-bind="play('Description')"
      >We never share your address.</Field.Description
    >
    <Field.Error class="error" v-bind="play('Error')" />
  </Field.Root>
</template>
