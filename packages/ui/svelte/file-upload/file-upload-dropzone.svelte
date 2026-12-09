<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FileUpload as FileUploadPrimitive,
    type FileUploadDropzoneProps,
  } from '@hamur/ui-svelte/file-upload'
  import {
    fileUploadDropzoneClassName,
    fileUploadDropzoneIconClassName,
  } from '../../styles/file-upload.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: FileUploadDropzoneProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<FileUploadPrimitive.Dropzone
  bind:ref
  data-slot="file-upload-dropzone"
  class={cn(fileUploadDropzoneClassName, className)}
  {...restProps}
>
  <span class={fileUploadDropzoneIconClassName}>
    <!-- lucide's icon, inline and hidden from assistive technology (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m17 8-5-5-5 5" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    </svg>
  </span>
  {#if children}
    {@render children()}
  {:else}
    Drag files here or click to browse
  {/if}
</FileUploadPrimitive.Dropzone>
