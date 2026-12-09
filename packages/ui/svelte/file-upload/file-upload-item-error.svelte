<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadItemErrorProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadItemErrorClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadItemErrorProps & { class?: ClassValue } = $props()
</script>

<FileUploadPrimitive.ItemError
  bind:ref
  data-slot="file-upload-item-error"
  class={cn(fileUploadItemErrorClassName, className)}
  {...restProps}
/>
