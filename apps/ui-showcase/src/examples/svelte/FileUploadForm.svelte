<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { FileUpload } from '@hamur/ui-svelte/file-upload'
  import { Form } from '@hamur/ui-svelte/form'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)]
      .map(([key, value]) => `${key}=${value instanceof File ? value.name : value}`)
      .join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="resume" class="field">
    <Field.Label class="file-upload-label">Résumé</Field.Label>
    <FileUpload.Root class="file-upload" accept=".pdf,application/pdf" required>
      <FileUpload.Dropzone class="file-upload-dropzone">
        Drop your résumé here or click to choose it
      </FileUpload.Dropzone>
      <FileUpload.List class="file-upload-list">
        {#snippet children(file: File)}
          <FileUpload.Item {file} class="file-upload-item">
            <FileUpload.ItemName class="file-upload-name" />
            <FileUpload.ItemSize class="file-upload-size" />
            <FileUpload.ItemRemove class="file-upload-remove">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        {/snippet}
      </FileUpload.List>
      <FileUpload.List rejected class="file-upload-list">
        {#snippet children(file: File)}
          <FileUpload.Item {file} class="file-upload-item">
            <FileUpload.ItemName class="file-upload-name" />
            <FileUpload.ItemError class="file-upload-error" />
          </FileUpload.Item>
        {/snippet}
      </FileUpload.List>
    </FileUpload.Root>
    <Field.Description class="muted">One PDF.</Field.Description>
    <Field.Error class="error" match="valueMissing">Attach your résumé before you send.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Send</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
