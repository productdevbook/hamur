'use client'
import * as React from 'react'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import { detachedInstance, instanceContext, memo, usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

// Outside a provider the part reads an instance no drawer reports to: always inactive.
const fallback = memo(detachedInstance)

/**
 * A wrapper element intended to contain your app's main UI.
 * Applies `data-active` when any drawer within the nearest `<Drawer.Provider>` is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerIndent = function DrawerIndent(props: UsePartProps) {
  const instance = React.useContext(instanceContext(drawerProviderPrimitive))
  return usePart(instance ?? fallback(drawerProviderPrimitive), 'indent', props, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DrawerIndent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DrawerIndentState {
  /**
   * Whether any drawer within the nearest <Drawer.Provider> is open.
   */
  active: boolean
}

export interface DrawerIndentProps extends BaseUIComponentProps<'div', DrawerIndentState> {}

export namespace DrawerIndent {
  export type State = DrawerIndentState
  export type Props = DrawerIndentProps
}
