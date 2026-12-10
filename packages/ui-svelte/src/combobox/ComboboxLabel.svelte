<script lang="ts">
  import { getDefaultLabelId } from '@hamur/ui-core'
  import { error } from '@hamur/ui-utils/error'
  import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
  import Part from '../internals/Part.svelte'
  import { isDevelopment } from '../internals/dev'
  import { useLabelableContext, useRegisteredLabelId } from '../internals/internals.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import type { ComboboxLabelProps } from './types'

  // The label's id is derived from the root, so an `id` attribute is ignored.
  let { ref = $bindable(null), id: _id, ...rest }: ComboboxLabelProps = $props()
  const instance = requireRoot('combobox')
  // svelte-ignore state_referenced_locally
  const api = instance.api as unknown as ComboboxRuntime
  const labelable = useLabelableContext()
  const rootId = useSelect(instance, (_, options) => options.id as string | undefined)
  const inside = useSelect(instance, (state) => Boolean(state.inputInsidePopup))
  const inputElement = useSelect(instance, (state) => state.inputTag as string | undefined)

  const id = useRegisteredLabelId(
    () => getDefaultLabelId(rootId.value),
    (update) => {
      labelable.setLabelId(update)
      api.setLabelId(update(instance.state.labelId as string | undefined))
    },
  )

  if (isDevelopment()) {
    $effect(() => {
      if (!inputElement.value || inside.value) return
      error(
        '<Combobox.Label> labels <Combobox.Trigger> only. ' +
          'When <Combobox.Input> is the form control, use a native <label> or <Field.Label> instead.',
      )
    })
  }

  function handleInteraction(event: MouseEvent) {
    const target = (event.composedPath()[0] ?? event.target) as HTMLElement | null
    if (target?.closest?.('button,input,select,textarea')) return
    // Prevent text selection when double clicking label.
    if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
    const controlId = labelable.controlId ?? api.controlElement()?.id
    if (!controlId) return
    const label = event.currentTarget as Element
    const root = label.getRootNode() as Document | ShadowRoot
    const control = root.getElementById?.(controlId) ?? label.ownerDocument.getElementById(controlId)
    if (control instanceof HTMLElement) control.focus({ focusVisible: true } as FocusOptions)
  }

  const part = usePart(
    'combobox',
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
