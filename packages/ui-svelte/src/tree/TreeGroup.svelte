<script lang="ts">
  import { flushSync, onMount } from 'svelte'
  import { checkTreeGroup, getTreeGroupAnimationOverride, treeGroupPrimitive } from '@hamur/ui-dom/tree'
  import type { TreeApi } from '@hamur/ui-dom/tree'
  import Part from '../internals/Part.svelte'
  import { useIdScope, useLayoutPreEffect } from '../internals/internals.svelte'
  import { provideInstance, usePart, usePrimitive } from '../internals/primitive.svelte'
  import { styleToText } from '../internals/render'
  import type { TreeGroupProps } from './types'
  import { requireRoot, useParentRow } from './treeParts.svelte'

  /** The children of an item, shown while it is open. Renders a `<div>`. */
  let {
    keepMounted,
    hiddenUntilFound,
    style,
    ref = $bindable(null),
    ...rest
  }: TreeGroupProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const uid = $props.id()
  useIdScope(uid)
  const root = requireRoot()
  const parent = useParentRow()
  const group = usePrimitive(
    treeGroupPrimitive,
    () => ({ root, row: parent?.row, renderer: { flushSync } }),
    uid,
  )
  provideInstance(group)
  onMount(() => checkTreeGroup(parent !== undefined))
  useLayoutPreEffect(() =>
    parent ? (root.api as unknown as TreeApi).registerGroup(parent.row.key) : undefined,
  )
  // The temporary `animation-name: none` wins over the author's inline styles.
  const panelStyle = (state: any) => {
    const own = typeof style === 'function' ? style(state) : style
    return getTreeGroupAnimationOverride(group)
      ? [styleToText(own), 'animation-name: none'].filter(Boolean).join(';')
      : own
  }
  const part = usePart('tree-group', 'panel', () => ({ keepMounted, hiddenUntilFound }), () => ({ ...rest, style: panelStyle }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

<Part {part} tag="div" />
