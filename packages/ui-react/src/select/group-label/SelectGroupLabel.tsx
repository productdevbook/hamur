'use client'
import * as React from 'react'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useSelectInstance } from '../root/useSelectInstance'
import { SelectGroupContext } from '../group/SelectGroupContext'

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectGroupLabel(
  props: SelectGroupLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useSelectInstance()
  const setLabelId = React.useContext(SelectGroupContext)
  if (!setLabelId) {
    throw new Error(
      'Base UI: SelectGroupContext is missing. SelectGroup parts must be placed within <Select.Group>.',
    )
  }
  const id = useBaseUiId(props.id)
  useIsoLayoutEffect(() => {
    setLabelId(id)
    return () => setLabelId((current) => (current === id ? undefined : current))
  }, [id, setLabelId])
  return usePart(instance, 'groupLabel', { ...props, id }, 'div')
}

export interface SelectGroupLabelState {}

export interface SelectGroupLabelProps extends BaseUIComponentProps<'div', SelectGroupLabelState> {}

export namespace SelectGroupLabel {
  export type State = SelectGroupLabelState
  export type Props = SelectGroupLabelProps
}
