<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useBaseUiId, useIdScope } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { clearTreeRow } from '../tree/treeParts.svelte'
  import { useTreeSelectHost, useTreeSelectInstance } from './treeSelectParts.svelte'
  import type { TreeSelectTreeProps } from './types'

  /**
   * The tree inside the popup, followed by its status region. It takes the value, the expansion
   * and the items from `TreeSelect.Root`. Renders a `<div>`.
   */
  const uid = $props.id()
  useIdScope(uid)

  let {
    id: idProp,
    ref = $bindable(null),
    children,
    ...rest
  }: TreeSelectTreeProps = $props()

  const instance = useTreeSelectInstance()
  const id = useBaseUiId(() => idProp)
  clearTreeRow()
  useTreeSelectHost(instance)

  const part = usePart(
    'tree-select',
    'tree',
    () => ({
      id: id.value,
      'aria-label': rest['aria-label'],
      'aria-labelledby': rest['aria-labelledby'],
    }),
    () => ({ ...rest, children }),
    { ref: (node) => (ref = node as typeof ref) },
  )
  const status = usePart('tree-select', 'treeStatus', () => ({}), () => ({}), { presence: false })
</script>

<Part {part} tag="div" /><Part part={status} tag="div" />
