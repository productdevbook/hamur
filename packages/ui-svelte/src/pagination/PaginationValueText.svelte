<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getPaginationValueText, getPaginationValues } from '@hamur/ui-core'
  import { getPaginationPrimitiveModel } from '@hamur/ui-dom/pagination'
  import { useSelect } from '../internals/primitive.svelte'
  import { usePaginationInstance } from './paginationParts.svelte'
  import type { PaginationValueValues } from './types'

  let { children }: { children?: Snippet<[values: PaginationValueValues]> | undefined } = $props()
  const model = useSelect(usePaginationInstance(), getPaginationPrimitiveModel)
</script>

{#if children}{@render children(getPaginationValues(model.value))}{:else}{getPaginationValueText(model.value)}{/if}
