'use client'
import * as React from 'react'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import { detachedInstance, instanceContext, memo, usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

// Outside a provider the part reads an instance no drawer reports to: always inactive.
const fallback = memo(detachedInstance)

/**
 * An element placed before `<Drawer.Indent>` to render a background layer that can be styled based on whether any drawer is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerIndentBackground = function DrawerIndentBackground(props: UsePartProps) {
  const instance = React.useContext(instanceContext(drawerProviderPrimitive))
  return usePart(instance ?? fallback(drawerProviderPrimitive), 'indentBackground', props, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DrawerIndentBackground.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DrawerIndentBackgroundState {
  /**
   * Whether any drawer within the nearest <Drawer.Provider> is open.
   */
  active: boolean
}

export interface DrawerIndentBackgroundProps extends BaseUIComponentProps<
  'div',
  DrawerIndentBackgroundState
> {}

export namespace DrawerIndentBackground {
  export type State = DrawerIndentBackgroundState
  export type Props = DrawerIndentBackgroundProps
}
