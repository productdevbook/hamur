import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import { detachedInstance, instanceContext, usePart } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'

export interface DrawerIndentState {
  /** Whether any drawer within the nearest `<Drawer.Provider>` is open. */
  active: boolean
}

export interface DrawerIndentProps extends PartProps<DrawerIndentState> {
  [attribute: string]: any
}

/**
 * A wrapper element intended to contain your app's main UI.
 * Applies `data-active` when any drawer within the nearest `<Drawer.Provider>` is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerIndent(props: DrawerIndentProps): JSX.Element {
  const instance = useContext(instanceContext(drawerProviderPrimitive))
  return usePart(instance ?? detachedInstance(drawerProviderPrimitive), 'indent', props as never)
}
