<script setup lang="ts">
import { h, ref } from 'vue'
import { Editable } from '@hamur/ui-vue/editable'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'

const bio = ref('Mathematician and writer.\nWrote the first published program.')
const textarea = h('textarea')
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Bio</Field.Label>
    <Editable.Root
      v-model:value="bio"
      class="editable"
      auto-resize
      placeholder="Add a bio"
      v-bind="play('Root')"
    >
      <Editable.Preview class="editable-preview" v-bind="play('Preview')" />
      <Editable.Input class="editable-input" :render="textarea" v-bind="play('Input')" />
    </Editable.Root>
    <Field.Description class="muted">
      Enter adds a line; Ctrl+Enter or Cmd+Enter saves and Escape cancels.
    </Field.Description>
  </Field.Root>
</template>
