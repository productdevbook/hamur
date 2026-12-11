<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { TextareaAutosize } from '@hamur/ui-vue/textarea-autosize'
import type { TextareaAutosizeActions } from '@hamur/ui-vue/textarea-autosize'
import { play } from './_play'

const TEMPLATE = 'Steps to reproduce:\n1.\n2.\nExpected:\nActual:'
const box = ref<HTMLElement | null>(null)
const actions: { current: TextareaAutosizeActions | null } = { current: null }
function insert() {
  const textarea = box.value?.querySelector('textarea')
  if (!textarea) return
  textarea.value = TEMPLATE
  actions.current?.updateHeight()
}
</script>

<template>
  <div ref="box" class="stack">
    <Field.Root name="report" class="field">
      <Field.Label>Bug report</Field.Label>
      <TextareaAutosize
        :actions-ref="actions"
        class="textarea-autosize"
        :min-rows="2"
        v-bind="play('TextareaAutosize')"
      />
      <Field.Description class="muted">
        The template is written from script, so updateHeight() sizes the field for it.
      </Field.Description>
    </Field.Root>
    <div class="row">
      <button class="button" type="button" @click="insert">Insert template</button>
    </div>
  </div>
</template>
