<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadItemSizeProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadItemSizeClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadItemSizeProps & { class?: ClassValue } = $props()
</script>

<FileUploadPrimitive.ItemSize
  bind:ref
  data-slot="file-upload-item-size"
  class={cn(fileUploadItemSizeClassName, className)}
  {...restProps}
/>
