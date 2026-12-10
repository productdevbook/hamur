<script setup lang="ts">
import { ref } from 'vue'
import { Editable } from '@hamur/ui-vue/editable'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'

const name = ref('Ada Lovelace')
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Display name</Field.Label>
    <Editable.Root
      v-model:value="name"
      class="editable"
      placeholder="Add a display name"
      v-bind="play('Root')"
    >
      <Editable.Preview class="editable-preview" v-bind="play('Preview')" />
      <Editable.Input class="editable-input" v-bind="play('Input')" />
    </Editable.Root>
    <Field.Description class="muted">
      Press the name to edit it; Enter saves and Escape cancels.
    </Field.Description>
  </Field.Root>
</template>
