<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadListProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadListClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadListProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['ul'] | null } = $props()
</script>

<FileUploadPrimitive.List
  bind:ref
  data-slot="file-upload-list"
  class={cn(fileUploadListClassName, className)}
  {...restProps}
/>
