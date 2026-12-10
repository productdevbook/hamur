import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useLabelableContext } from '../internals/field'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useRegisteredLabelId } from '../internals/range'
import { cascaderApi, useCascaderInstance } from './context'

/**
 * A label that names the trigger, or the columns when they are inline. A press focuses the
 * trigger (the highlighted item inline).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderLabel(props: CascaderLabelProps): JSX.Element {
  const instance = useCascaderInstance('Label')
  if (!instance) return null
  const labelable = useLabelableContext()
  const api = cascaderApi(instance)
  const id = useRegisteredLabelId(
    () => props.id,
    (update) => {
      labelable.setLabelId(update)
      api.setLabelId(
        update(untrack(() => (instance.state as { labelId: string | undefined }).labelId)),
      )
    },
  )
  return usePart(
    instance,
    'label',
    merge(props, {
      get id() {
        return id()
      },
    }) as UsePartProps,
    'div',
  )
}

export type CascaderLabelState = FieldRootState

export interface CascaderLabelProps
  extends
    PartProps<CascaderLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace CascaderLabel {
  export type State = CascaderLabelState
  export type Props = CascaderLabelProps
}
