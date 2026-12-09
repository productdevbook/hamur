<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { TextareaAutosize } from '@hamur/ui-vue/textarea-autosize'
import { play } from '../play'
</script>

<template>
  <Field.Root name="message" class="field">
    <Field.Label>Message</Field.Label>
    <TextareaAutosize
      class="textarea-autosize"
      :min-rows="2"
      :max-rows="6"
      placeholder="Write a message"
      v-bind="play('TextareaAutosize')"
    />
    <Field.Description class="muted">Grows from 2 to 6 lines, then scrolls.</Field.Description>
  </Field.Root>
</template>
