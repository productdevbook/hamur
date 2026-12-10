<script lang="ts">
  import { FileUpload } from '@hamur/ui-svelte/file-upload'
</script>

<FileUpload.Root class="file-upload-compact" accept="image/*">
  <FileUpload.Trigger class="button">Upload avatar</FileUpload.Trigger>
  <FileUpload.List class="file-upload-inline">
    {#snippet children(file: File)}
      <FileUpload.Item {file} class="file-upload-chip">
        <FileUpload.ItemName class="file-upload-name" />
        <FileUpload.ItemSize class="file-upload-size" />
        <FileUpload.ItemRemove class="file-upload-remove">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </FileUpload.ItemRemove>
      </FileUpload.Item>
    {/snippet}
  </FileUpload.List>
  <FileUpload.List rejected class="file-upload-inline">
    {#snippet children(file: File)}
      <FileUpload.Item {file} class="file-upload-chip">
        <FileUpload.ItemName class="file-upload-name" />
        <FileUpload.ItemError class="file-upload-error" />
        <FileUpload.ItemRemove class="file-upload-remove">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </FileUpload.ItemRemove>
      </FileUpload.Item>
    {/snippet}
  </FileUpload.List>
</FileUpload.Root>
