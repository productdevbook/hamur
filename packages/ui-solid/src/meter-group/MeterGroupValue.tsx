import type { JSX } from '@solidjs/web'
import { getMeterGroupValueChildren, meterGroupPrimitive } from '@hamur/ui-dom/meter-group'
import type { PartProps } from '../internals/Element'
import { groupValue } from '../internals/range-group'
import type { MeterGroupRootState } from './MeterGroupRoot'

/**
 * A text element displaying the total of the values.
 * Renders a `<span>` element.
 */
export function MeterGroupValue(props: MeterGroupValueProps): JSX.Element {
  return groupValue(
    props,
    meterGroupPrimitive,
    'MeterGroup',
    getMeterGroupValueChildren,
  ) as JSX.Element
}

type MeterGroupValueChildren = (formattedValue: string, value: number) => JSX.Element

export interface MeterGroupValueState extends MeterGroupRootState {}

export interface MeterGroupValueProps
  extends
    Omit<PartProps<MeterGroupValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  children?: null | MeterGroupValueChildren | undefined
}

export namespace MeterGroupValue {
  export type State = MeterGroupValueState
  export type Props = MeterGroupValueProps
}
