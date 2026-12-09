<script lang="ts">
  import { getDefaultLabelId } from '@hamur/ui-core'
  import Part from '../internals/Part.svelte'
  import { useLabelableContext, useRegisteredLabelId } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import type { SelectLabelProps } from './types'
  import { useSelectIds } from './selectParts.svelte'

  // The label's id is derived from the root, so an `id` attribute is ignored.
  let { ref = $bindable(null), id: _id, ...rest }: SelectLabelProps = $props()
  requireRoot('select')
  const ids = useSelectIds()
  const labelable = useLabelableContext()
  const id = useRegisteredLabelId(
    () => getDefaultLabelId(ids.id),
    (update) => {
      labelable.setLabelId(update)
      ids.setLabelId(update)
    },
  )

  function focusControl(event: MouseEvent) {
    const controlId = labelable.controlId ?? ids.id
    if (!controlId) return
    const label = event.currentTarget as Element
    const root = label.getRootNode() as Document | ShadowRoot
    const control = root.getElementById?.(controlId) ?? label.ownerDocument.getElementById(controlId)
    if (control instanceof HTMLElement) control.focus({ focusVisible: true } as FocusOptions)
  }

  function handleInteraction(event: MouseEvent) {
    const target = (event.composedPath()[0] ?? event.target) as HTMLElement | null
    if (target?.closest?.('button,input,select,textarea')) return
    // Prevent text selection when double clicking label.
    if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
    focusControl(event)
  }

  const part = usePart(
    'select',
    'label',
    () => ({}),
    () => ({
      ...rest,
      id: id.value,
      onclick(event: MouseEvent) {
        ;(rest as Record<string, any>).onclick?.(event)
        handleInteraction(event)
      },
      onpointerdown(event: PointerEvent) {
        ;(rest as Record<string, any>).onpointerdown?.(event)
        event.preventDefault()
      },
    }),
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

<Part {part} tag="div" />
