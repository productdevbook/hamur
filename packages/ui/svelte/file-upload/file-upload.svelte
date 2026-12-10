<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadRootProps,
  } from '@hamur/ui-svelte/file-upload'
  import { fileUploadClassName } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FileUploadRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<FileUploadPrimitive.Root
  bind:ref
  data-slot="file-upload"
  class={cn(fileUploadClassName, className)}
  {...restProps}
/>
