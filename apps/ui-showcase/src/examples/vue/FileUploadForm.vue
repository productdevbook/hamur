<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { FileUpload } from '@hamur/ui-vue/file-upload'
import { Form } from '@hamur/ui-vue/form'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)]
    .map(([key, value]) => `${key}=${value instanceof File ? value.name : value}`)
    .join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="resume" class="field">
      <Field.Label class="file-upload-label">Résumé</Field.Label>
      <FileUpload.Root class="file-upload" accept=".pdf,application/pdf" required>
        <FileUpload.Dropzone class="file-upload-dropzone">
          Drop your résumé here or click to choose it
        </FileUpload.Dropzone>
        <FileUpload.List class="file-upload-list">
          <template #item="file">
            <FileUpload.Item :file="file" class="file-upload-item">
              <FileUpload.ItemName class="file-upload-name" />
              <FileUpload.ItemSize class="file-upload-size" />
              <FileUpload.ItemRemove class="file-upload-remove">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </FileUpload.ItemRemove>
            </FileUpload.Item>
          </template>
        </FileUpload.List>
        <FileUpload.List rejected class="file-upload-list">
          <template #item="file">
            <FileUpload.Item :file="file" class="file-upload-item">
              <FileUpload.ItemName class="file-upload-name" />
              <FileUpload.ItemError class="file-upload-error" />
            </FileUpload.Item>
          </template>
        </FileUpload.List>
      </FileUpload.Root>
      <Field.Description class="muted">One PDF.</Field.Description>
      <Field.Error class="error" match="valueMissing"
        >Attach your résumé before you send.</Field.Error
      >
    </Field.Root>
    <button class="button" type="submit">Send</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
