import { createMemo, merge } from 'solid-js'
import { schedulerHeadingText, schedulerModelOf } from '@hamur/ui-dom/scheduler-primitive'
import { useBaseUiId } from '../internals/ids'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSchedulerInstance } from './context'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { SchedulerRootState } from './SchedulerRoot'

/**
 * The range shown, which names the Root and the Grid and is spoken when it changes.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerHeading(props: SchedulerHeadingProps): JSX.Element {
  const instance = useSchedulerInstance('Heading')
  const model = useSelect(instance, schedulerModelOf)
  const id = useBaseUiId(() => props.id as string | undefined)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'heading',
    merge(props, {
      get id() {
        return id()
      },
      get children() {
        return children() ?? schedulerHeadingText(model())
      },
    }) as UsePartProps,
    'h2',
  )
}

export interface SchedulerHeadingState extends SchedulerRootState {}

export interface SchedulerHeadingProps
  extends
    PartProps<SchedulerHeadingState>,
    Omit<JSX.HTMLAttributes<HTMLHeadingElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SchedulerHeading {
  export type State = SchedulerHeadingState
  export type Props = SchedulerHeadingProps
}
