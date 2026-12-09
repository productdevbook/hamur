<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadItemNameProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadItemNameClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadItemNameProps & { class?: ClassValue } = $props()
</script>

<FileUploadPrimitive.ItemName
  bind:ref
  data-slot="file-upload-item-name"
  class={cn(fileUploadItemNameClassName, className)}
  {...restProps}
/>
