<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getFileUploadId } from '@hamur/ui-core'
  import { requireRoot } from '../internals/options.svelte'
  import { useSelect } from '../internals/primitive.svelte'

  let {
    children,
    rejected,
  }: { children?: Snippet<[file: File, index: number]> | undefined; rejected?: boolean } = $props()

  // svelte-ignore state_referenced_locally
  const instance = requireRoot('file-upload')
  const value = useSelect(instance, (state) => state.value as readonly File[])
  const rejections = useSelect(
    instance,
    (state) => state.rejections as readonly { file: File }[],
  )
  const files = $derived(
    rejected ? rejections.value.map((rejection) => rejection.file) : value.value,
  )
</script>

{#each files as file, index (getFileUploadId(file))}{@render children?.(file, index)}{/each}
