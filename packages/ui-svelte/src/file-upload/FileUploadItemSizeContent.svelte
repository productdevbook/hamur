<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getFileUploadItemSize } from '@hamur/ui-dom/file-upload'
  import type { FileUploadOptions } from '@hamur/ui-dom/file-upload'
  import { requireRoot } from '../internals/options.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { useFileUploadItemContext } from './fileUploadParts.svelte'

  let {
    children,
  }: { children?: Snippet<[formattedSize: string, bytes: number]> | undefined } = $props()
  const context = useFileUploadItemContext()
  // svelte-ignore state_referenced_locally
  const locale = useSelect(requireRoot('file-upload'), (_, options) => options.formatLocale)
  const formatted = $derived(
    getFileUploadItemSize({ formatLocale: locale.value } as FileUploadOptions, context.item.file),
  )
</script>

{#if children}{@render children(formatted, context.item.file.size)}{:else}{formatted}{/if}
