import { createMemo, createUniqueId, merge, onCleanup, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { Within } from '../internals/primitive-popup'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuViewportState {}

export interface NavigationMenuViewportProps extends PartProps<NavigationMenuViewportState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * The clipping viewport of the navigation menu's current content.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuViewport(props: NavigationMenuViewportProps): JSX.Element {
  const instance = useNavigationMenuInstance()
  const generated = `base-ui-${createUniqueId()}`
  const positioned = useContext(Within) === 'positioner'
  const runtime = () => awakeApi(instance) as NavigationMenuRuntime | null
  // Without a positioner the viewport is inline, and the contents move into its inner element.
  let stop: (() => void) | undefined
  onCleanup(() => {
    stop?.()
    runtime()?.setViewportTarget(null)
  })
  const inner = positioned
    ? undefined
    : createMemo(() =>
        untrack(() => (
          <div
            ref={(element: HTMLElement) => {
              stop = instance.whenAwake(() => runtime()?.setViewportTarget(element))
            }}
          >
            {props.children as JSX.Element}
          </div>
        )),
      )
  return usePart(
    instance,
    'viewport',
    merge(props, {
      get id() {
        return props.id ?? generated
      },
      get children() {
        return inner ? inner() : (props.children as JSX.Element)
      },
    }) as never,
    'div',
  )
}
