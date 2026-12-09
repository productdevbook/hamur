<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadItemPreviewProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadItemPreviewClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadItemPreviewProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['img'] | null } = $props()
</script>

<FileUploadPrimitive.ItemPreview
  bind:ref
  data-slot="file-upload-item-preview"
  class={cn(fileUploadItemPreviewClassName, className)}
  {...restProps}
/>
