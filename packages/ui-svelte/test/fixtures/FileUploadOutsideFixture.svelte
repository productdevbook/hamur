<script lang="ts">
  import { FileUpload } from '../../src/file-upload'

  let { inside = false }: { inside?: boolean } = $props()
</script>

{#if inside}
  <FileUpload.Root>
    <FileUpload.ItemName data-testid="loose" />
  </FileUpload.Root>
{:else}
  <FileUpload.Dropzone data-testid="dropzone" />
{/if}
