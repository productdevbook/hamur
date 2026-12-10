<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getRatingValueText } from '@hamur/ui-core'
  import { ratingModel } from '@hamur/ui-dom/rating'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let {
    children,
  }: { children?: Snippet<[value: number | null, previewValue: number | null]> | undefined } =
    $props()
  const model = useSelect(useInstance('rating')!, ratingModel)
</script>

{#if children}{@render children(model.value.value, model.value.previewValue)}{:else}{getRatingValueText(model.value)}{/if}
