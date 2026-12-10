<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    getPaginationPageSizes,
    getPaginationPrimitiveModel,
  } from '@hamur/ui-dom/pagination'
  import { useSelect } from '../internals/primitive.svelte'
  import { usePaginationInstance } from './paginationParts.svelte'

  let {
    children,
    options,
  }: { children?: Snippet | undefined; options?: readonly number[] | undefined } = $props()
  const instance = usePaginationInstance()
  const sizes = useSelect(instance, (state, all) =>
    getPaginationPageSizes({ state, options: all }, options),
  )
  const current = useSelect(
    instance,
    (state, all) => getPaginationPrimitiveModel(state, all).pageSize,
  )
</script>

{#if children}
  {@render children()}
{:else}
  {#each sizes.value as size (size)}
    <option value={String(size)} selected={size === current.value}>{size}</option>
  {/each}
{/if}
