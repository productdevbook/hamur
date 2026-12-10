<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useJsonVersion } from './jsonTreeViewParts.svelte'

  let {
    instance,
  }: {
    instance: AnyInstance
    uid?: string
    options?: () => Record<string, any>
    rest?: () => Record<string, any>
  } = $props()
  const api = instance.api as unknown as JsonTreeViewApi
  const version = useJsonVersion(instance)
  const descriptions = $derived.by(() => {
    void version.value
    return api.getDescriptions()
  })
  const status = usePart('json-tree-view', 'status', () => ({}), () => ({}), { presence: false })
  const list = usePart('json-tree-view', 'descriptions', () => ({}), () => ({ children: items }), {
    presence: false,
  })
</script>

{#snippet items()}{#each descriptions as description (description.type)}<span id={description.id}>{description.text}</span>{/each}{/snippet}

<Part part={status} tag="div" /><Part part={list} tag="div" />
