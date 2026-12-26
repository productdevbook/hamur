<script setup lang="ts">
import { Field, FieldDescription, FieldLabel } from '@hamur/ui/vue/field'
import { TextareaAutosize } from '@hamur/ui/vue/textarea-autosize'
</script>

<template>
  <Field class="w-80 max-w-full">
    <FieldLabel>Message</FieldLabel>
    <TextareaAutosize
      name="message"
      :min-rows="2"
      :max-rows="6"
      :default-value="'Hi Ada,\nthe draft is ready for review.'"
    />
    <FieldDescription>Grows from two to six lines.</FieldDescription>
  </Field>
</template>
