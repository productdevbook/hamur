import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ATTRS, Element } from '../internals/Element'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CascaderInstanceContext } from './context'

const STATE: CascaderStatusState = {}

/**
 * A polite status region for the app's text, such as the number of results.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderStatus(props: CascaderStatusProps): JSX.Element {
  const instance = useContext(CascaderInstanceContext)
  if (instance) return usePart(instance, 'status', props as UsePartProps, 'div')
  // Outside a Root it is a plain region, as before.
  return (
    <Element
      tag="div"
      state={STATE}
      part={props}
      props={() => [{ role: 'status', 'aria-live': 'polite', 'aria-atomic': true }, ATTRS]}
    />
  )
}

export interface CascaderStatusState {}

export interface CascaderStatusProps
  extends
    PartProps<CascaderStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CascaderStatus {
  export type State = CascaderStatusState
  export type Props = CascaderStatusProps
}
