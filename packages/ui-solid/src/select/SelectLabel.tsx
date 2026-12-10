import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getDefaultLabelId } from '@hamur/ui-core'
import type { FieldRootState } from '@hamur/ui-core'
import { handleLabelInteraction } from '@hamur/ui-dom'
import type { PartProps } from '../internals/Element'
import { useLabelableContext } from '../internals/field'
import { invoke, usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useRegisteredLabelId } from '../internals/range'
import { useSelectInstance, useSelectRootIds } from './store'

export type SelectLabelState = FieldRootState

export interface SelectLabelProps extends PartProps<SelectLabelState> {
  [attribute: string]: any
}

/**
 * An accessible label that is automatically associated with the select trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectLabel(props: SelectLabelProps): JSX.Element {
  const instance = useSelectInstance()
  const labelable = useLabelableContext()
  const ids = useSelectRootIds()
  // The label's id is derived from the root, so an `id` attribute is ignored.
  const id = useRegisteredLabelId(
    () => getDefaultLabelId(ids.id ?? undefined),
    (update) => {
      labelable.setLabelId(update)
      ids.setLabelId(update)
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
          controlId: untrack(() => labelable.controlId ?? ids.id ?? undefined),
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
