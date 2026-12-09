'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRoot } from '../../field/root/FieldRoot'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useLabel } from '../../internals/labelable-provider/useLabel'
import { cascaderApi, useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

/**
 * A label that names the trigger, or the columns when they are inline. A press focuses the
 * trigger (the highlighted item inline).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderLabel = withCascaderRoot(
  'Label',
  function CascaderLabel(componentProps: CascaderLabel.Props) {
    const instance = useCascaderInstance()
    const { id: idProp, ...elementProps } = componentProps
    const api = cascaderApi(instance)
    const { id } = useLabel({
      id: idProp,
      setLabelId: api.setLabelId as React.Dispatch<React.SetStateAction<string | undefined>>,
    })
    return usePart(instance, 'label', { ...elementProps, id } as UsePartProps, 'div')
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderLabel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type CascaderLabelState = FieldRoot.State

export interface CascaderLabelProps extends BaseUIComponentProps<'div', CascaderLabel.State> {}

export namespace CascaderLabel {
  export type State = CascaderLabelState
  export type Props = CascaderLabelProps
}
