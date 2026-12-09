import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import { invoke, usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { createPopupBubbling, PopupBubblingContext } from '../internals/popups/bubbling'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuListState {
  /** If `true`, the popup is open. */
  open: boolean
}

export interface NavigationMenuListProps extends PartProps<NavigationMenuListState> {
  [attribute: string]: any
}

/**
 * Contains a list of navigation menu items.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuList(props: NavigationMenuListProps): JSX.Element {
  const instance = useNavigationMenuInstance()
  // The list's dismiss handlers run in the capture phase, which a slot's events do not.
  const handlers: Record<string, (event: Event) => void> = {}
  const own: Record<string, (event: Event) => void> = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    handlers[key] = (event) =>
      (awakeApi(instance) as NavigationMenuRuntime | null)?.listCapture(
        DISMISS_CAPTURE_EVENT_TYPES[key],
        event,
      )
    own[key] = (event) => {
      handlers[key](event)
      invoke(props[key], event)
    }
  }
  // A press in a popup rendered below the list (a dialog in the content) counts as inside it.
  const bubbling = createPopupBubbling(() => handlers)
  return createComponent(PopupBubblingContext, {
    value: bubbling,
    get children() {
      return usePart(instance, 'list', merge(props, own) as never, 'ul')
    },
  })
}
