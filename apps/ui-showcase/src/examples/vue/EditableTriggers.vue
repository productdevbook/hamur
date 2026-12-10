<script setup lang="ts">
import { ref } from 'vue'
import { Editable } from '@hamur/ui-vue/editable'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'

const title = ref('Quarterly report')
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Project</Field.Label>
    <Editable.Root
      v-model:value="title"
      class="editable"
      activation-mode="dblclick"
      v-bind="play('Root')"
    >
      <Editable.Preview class="editable-preview" v-bind="play('Preview')" />
      <Editable.Input class="editable-input" v-bind="play('Input')" />
      <Editable.EditTrigger class="editable-trigger" v-bind="play('EditTrigger')">
        <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z" />
        </svg>
      </Editable.EditTrigger>
      <Editable.SubmitTrigger class="editable-trigger" v-bind="play('SubmitTrigger')">
        <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 8.5l3 3 7-7" />
        </svg>
      </Editable.SubmitTrigger>
      <Editable.CancelTrigger class="editable-trigger" v-bind="play('CancelTrigger')">
        <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </Editable.CancelTrigger>
    </Editable.Root>
    <Field.Description class="muted">
      Double-click the title, or press Edit, to rename it.
    </Field.Description>
  </Field.Root>
</template>
