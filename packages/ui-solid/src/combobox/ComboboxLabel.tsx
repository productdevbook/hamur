import { createEffect, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { error } from '@hamur/ui-utils/error'
import { getDefaultLabelId } from '@hamur/ui-core'
import type { FieldRootState } from '@hamur/ui-core'
import { handleLabelInteraction } from '@hamur/ui-dom'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import type { PartProps } from '../internals/Element'
import { useLabelableContext } from '../internals/field'
import { invoke, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useRegisteredLabelId } from '../internals/range'
import { useComboboxInstance } from './store'

export type ComboboxLabelState = FieldRootState

export interface ComboboxLabelProps extends PartProps<ComboboxLabelState> {
  [attribute: string]: any
}

const insideOf = (state: { inputInsidePopup: boolean }) => state.inputInsidePopup
const inputOf = (state: { inputTag: string | undefined }) => state.inputTag
const rootIdOf = (_: unknown, options: { id?: string }) => options.id

/**
 * An accessible label that is automatically associated with the combobox trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxLabel(props: ComboboxLabelProps): JSX.Element {
  const instance = useComboboxInstance()
  const runtime = instance.api as unknown as ComboboxRuntime
  const labelable = useLabelableContext()
  const inside = useSelect(instance, insideOf)
  const input = useSelect(instance, inputOf)
  const rootId = useSelect(instance, rootIdOf)
  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () => [input(), inside()] as const,
      ([tag, within]) => {
        if (tag == null || within) return
        error(
          '<Combobox.Label> labels <Combobox.Trigger> only. ' +
            'When <Combobox.Input> is the form control, use a native <label> or <Field.Label> instead.',
        )
      },
    )
  }
  // The label's id is derived from the root, so an `id` attribute is ignored.
  const id = useRegisteredLabelId(
    () => getDefaultLabelId(rootId()),
    (update) => {
      labelable.setLabelId(update)
      runtime.setLabelId(update(untrack(() => runtime.store.state.labelId)))
    },
  )
  return usePart(
    instance,
    'label',
    merge(props, {
      get id() {
        return id()
      },
      onClick(event: MouseEvent) {
        invoke(props.onClick, event)
        handleLabelInteraction(event, {
          nativeLabel: false,
          controlId: untrack(
            () =>
              labelable.controlId ??
              runtime.store.state.triggerElement?.id ??
              (inside() ? rootId() : undefined),
          ),
        })
      },
      onPointerDown(event: PointerEvent) {
        invoke(props.onPointerDown, event)
        event.preventDefault()
      },
    }) as UsePartProps,
    'div',
  )
}
