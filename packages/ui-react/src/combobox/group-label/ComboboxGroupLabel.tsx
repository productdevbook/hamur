'use client'
import * as React from 'react'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { useComboboxGroupContext } from '../group/ComboboxGroupContext'

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroupLabel(
  props: ComboboxGroupLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useComboboxInstance()
  const { setLabelId } = useComboboxGroupContext()
  const id = useBaseUiId(props.id)
  useIsoLayoutEffect(() => {
    setLabelId(id)
    return () => setLabelId((current) => (current === id ? undefined : current))
  }, [id, setLabelId])
  return usePart(instance, 'groupLabel', { ...props, id, partKey: React.useId() }, 'div')
}

export interface ComboboxGroupLabelState {}

export interface ComboboxGroupLabelProps extends BaseUIComponentProps<
  'div',
  ComboboxGroupLabelState
> {}

export namespace ComboboxGroupLabel {
  export type State = ComboboxGroupLabelState
  export type Props = ComboboxGroupLabelProps
}
