<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useBaseUiId, useIdScope } from '../internals/internals.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'
  import { cascaderColumnsOf } from '@hamur/ui-dom/cascader'
  import { isCascaderInPopup, provideCascaderColumns } from './cascaderParts.svelte'
  import type { CascaderColumnsProps } from './types'

  /**
   * The tree of the open path: one column per level, or the search results as one. Followed by its
   * status region. Renders a `<div>`.
   */
  const uid = $props.id()
  useIdScope(uid)

  let {
    id: idProp,
    ref = $bindable(null),
    children,
    ...rest
  }: CascaderColumnsProps = $props()

  const id = useBaseUiId(() => idProp)
  const popup = isCascaderInPopup()
  provideCascaderColumns(() => id.value)
  const instance = useInstance('cascader')
  const columns = instance ? useSelect(instance, cascaderColumnsOf) : undefined

  const part = usePart(
    'cascader',
    'columns',
    () => ({
      id: id.value,
      inPopup: popup,
      'aria-label': rest['aria-label'],
      'aria-labelledby': rest['aria-labelledby'],
    }),
    () => ({ ...rest, children: content }),
    { ref: (node) => (ref = node as typeof ref) },
  )
  const status = usePart('cascader', 'columnsStatus', () => ({}), () => ({}), { presence: false })
</script>

{#snippet content()}{@render children?.(columns?.value ?? [])}{/snippet}

<Part {part} tag="div" /><Part part={status} tag="div" />
