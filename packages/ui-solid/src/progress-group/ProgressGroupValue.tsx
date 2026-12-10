import type { JSX } from '@solidjs/web'
import { getProgressGroupValueChildren, progressGroupPrimitive } from '@hamur/ui-dom/progress-group'
import type { PartProps } from '../internals/Element'
import { groupValue } from '../internals/range-group'
import type { ProgressGroupRootState } from './ProgressGroupRoot'

/**
 * A text element displaying the total of the values.
 * Renders a `<span>` element.
 */
export function ProgressGroupValue(props: ProgressGroupValueProps): JSX.Element {
  return groupValue(
    props,
    progressGroupPrimitive,
    'ProgressGroup',
    getProgressGroupValueChildren,
  ) as JSX.Element
}

type ProgressGroupValueChildren = (
  formattedValue: string | null,
  value: number | null,
) => JSX.Element

export interface ProgressGroupValueState extends ProgressGroupRootState {}

export interface ProgressGroupValueProps
  extends
    Omit<PartProps<ProgressGroupValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  children?: null | ProgressGroupValueChildren | undefined
}

export namespace ProgressGroupValue {
  export type State = ProgressGroupValueState
  export type Props = ProgressGroupValueProps
}
