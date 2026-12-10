import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import { detachedInstance, instanceContext, usePart } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'

export interface DrawerIndentBackgroundState {
  /** Whether any drawer within the nearest `<Drawer.Provider>` is open. */
  active: boolean
}

export interface DrawerIndentBackgroundProps extends PartProps<DrawerIndentBackgroundState> {
  [attribute: string]: any
}

/**
 * An element placed before `<Drawer.Indent>` to render a background layer that can be styled
 * based on whether any drawer is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerIndentBackground(props: DrawerIndentBackgroundProps): JSX.Element {
  const instance = useContext(instanceContext(drawerProviderPrimitive))
  return usePart(
    instance ?? detachedInstance(drawerProviderPrimitive),
    'indentBackground',
    props as never,
  )
}
