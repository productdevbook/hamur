<script setup lang="ts">
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { TextareaAutosize } from '@/components/ui/textarea-autosize'
</script>

<template>
  <Field class="w-80">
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
