<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadItemProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadItemClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadItemProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['li'] | null } = $props()
</script>

<FileUploadPrimitive.Item
  bind:ref
  data-slot="file-upload-item"
  class={cn(fileUploadItemClassName, className)}
  {...restProps}
/>
