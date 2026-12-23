'use client'
import * as React from 'react'
import type { RepeaterItemState as CoreRepeaterItemState } from '@hamur/ui-core'
import { isRepeaterItemRemoved } from '@hamur/ui-dom/repeater'
import type { RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import {
  FieldsetRootContext,
  useFieldsetRootContext,
} from '../../fieldset/root/FieldsetRootContext'
import { NOOP } from '../../internals/noop'
import { RepeaterItemContext, useRepeaterInstance } from '../root/RepeaterRoot'

/**
 * One row, with its fields and its buttons.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterItem = function RepeaterItem(componentProps: RepeaterItem.Props) {
  const instance = useRepeaterInstance()
  const partKey = React.useId()
  const { value } = componentProps
  const select = React.useCallback(
    (state: RepeaterView, options: RepeaterOptions) => isRepeaterItemRemoved(state, options, value),
    [value],
  )
  const removed = useSelect(instance, select)
  const fieldset = useFieldsetRootContext(true)
  const context = React.useMemo(() => ({ value }), [value])
  const element = usePart(
    instance,
    'item',
    { ...(componentProps as unknown as UsePartProps), partKey },
    'li',
  )
  const disabledFieldset = React.useMemo(
    () => ({ legendId: undefined, setLegendId: NOOP, ...fieldset, disabled: true }),
    [fieldset],
  )
  return (
    <RepeaterItemContext.Provider value={context}>
      <FieldsetRootContext.Provider value={removed ? disabledFieldset : fieldset}>
        {element}
      </FieldsetRootContext.Provider>
    </RepeaterItemContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
>

export interface RepeaterItemState extends CoreRepeaterItemState {}

export interface RepeaterItemProps extends BaseUIComponentProps<'li', RepeaterItemState> {
  /**
   * The item this row is for: the `item` of a row the List's function gets.
   */
  value: any
}

export namespace RepeaterItem {
  export type State = RepeaterItemState
  export type Props = RepeaterItemProps
}
