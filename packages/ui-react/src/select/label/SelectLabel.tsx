'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRoot } from '../../field/root/FieldRoot'
import { useLabel } from '../../internals/labelable-provider/useLabel'
import { getDefaultLabelId } from '../../utils/resolveAriaLabelledBy'
import { useSelectInstance } from '../root/useSelectInstance'
import { SelectRootIdsContext } from '../root/SelectRoot'

/**
 * An accessible label that is automatically associated with the select trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectLabel(props: SelectLabel.Props & React.RefAttributes<HTMLDivElement>) {
  const instance = useSelectInstance()
  const ids = React.useContext(SelectRootIdsContext)!
  const { id: _ignored, ...rest } = props as SelectLabel.Props & { id?: string }
  const labelProps = useLabel({
    id: getDefaultLabelId(ids.id),
    fallbackControlId: ids.id,
    setLabelId: ids.setLabelId,
  })
  return usePart(instance, 'label', { ...rest, ...labelProps }, 'div')
}

export type SelectLabelState = FieldRoot.State

export interface SelectLabelProps extends Omit<
  BaseUIComponentProps<'div', SelectLabel.State>,
  'id'
> {}

export namespace SelectLabel {
  export type State = SelectLabelState
  export type Props = SelectLabelProps
}
