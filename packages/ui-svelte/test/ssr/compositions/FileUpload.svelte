<script lang="ts">
  import { Field } from '../../../src/field'
  import { FileUpload } from '../../../src/file-upload'
</script>

<Field.Root name="attachments">
  <Field.Label>Attachments</Field.Label>
  <FileUpload.Root multiple maxFiles={3} accept=".pdf,image/*">
    <FileUpload.Dropzone>Drag files here or browse</FileUpload.Dropzone>
    <FileUpload.List>
      {#snippet children(file)}
        <FileUpload.Item {file}>
          <FileUpload.ItemPreview />
          <FileUpload.ItemName />
          <FileUpload.ItemSize />
          <FileUpload.ItemRemove />
        </FileUpload.Item>
      {/snippet}
    </FileUpload.List>
    <FileUpload.List rejected>
      {#snippet children(file)}
        <FileUpload.Item {file}>
          <FileUpload.ItemName />
          <FileUpload.ItemError />
          <FileUpload.ItemRemove />
        </FileUpload.Item>
      {/snippet}
    </FileUpload.List>
    <FileUpload.Clear>Start over</FileUpload.Clear>
  </FileUpload.Root>
  <Field.Description>PDF or images, up to three</Field.Description>
</Field.Root>
<FileUpload.Root aria-label="Avatar" readOnly>
  <FileUpload.Dropzone>
    Drop an image
    <FileUpload.Trigger>Browse</FileUpload.Trigger>
  </FileUpload.Dropzone>
</FileUpload.Root>
<p>after</p>
