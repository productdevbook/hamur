<script lang="ts">
  import type { Snippet } from 'svelte'
  import FileUploadInput from './FileUploadInput.svelte'
  import FileUploadStatus from './FileUploadStatus.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{@render children?.()}<FileUploadInput /><FileUploadStatus />
