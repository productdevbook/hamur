'use client'
import type * as React from 'react'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { usePart } from '../../internals/primitive'
import { useMenuInstanceOrStandby, usePartKey } from '../root/MenuRoot'
import { useMenuGroupRootContext } from '../group/MenuGroupContext'
import type { BaseUIComponentProps } from '../../internals/types'

function MenuGroupLabelPart(props: MenuGroupLabel.Props) {
  const id = usePartKey(props.id)
  const setLabelId = useMenuGroupRootContext()
  useIsoLayoutEffect(() => {
    setLabelId(id)
    return () => setLabelId((current) => (current === id ? undefined : current))
  }, [setLabelId, id])
  const instance = useMenuInstanceOrStandby()
  return usePart(instance, 'groupLabel', { ...props, id }, 'div')
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuGroupLabel = MenuGroupLabelPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuGroupLabel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuGroupLabelProps extends BaseUIComponentProps<'div', MenuGroupLabelState> {}

export interface MenuGroupLabelState {}

export namespace MenuGroupLabel {
  export type Props = MenuGroupLabelProps
  export type State = MenuGroupLabelState
}
