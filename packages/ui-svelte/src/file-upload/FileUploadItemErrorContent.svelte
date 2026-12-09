<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getFileUploadErrorText } from '@hamur/ui-core'
  import type { FileUploadError } from '@hamur/ui-core'
  import { getFileUploadPartItemState } from '@hamur/ui-dom/file-upload'
  import { requireRoot } from '../internals/options.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { useFileUploadItemContext } from './fileUploadParts.svelte'

  let { children }: { children?: Snippet<[errors: readonly FileUploadError[]]> | undefined } =
    $props()
  const context = useFileUploadItemContext()
  // svelte-ignore state_referenced_locally
  const errors = useSelect(
    requireRoot('file-upload'),
    (state, options) => getFileUploadPartItemState(state, options, context.item).errors,
  )
</script>

{#if children}{@render children(errors.value)}{:else}{getFileUploadErrorText(errors.value)}{/if}
