import { createComponent, createMemo, createSignal, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Portal } from '@solidjs/web'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { usePart, useSelect } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { watchPre } from '../internals/popups/effects'
import { useNavigationMenuItemContext } from './context'
import type { NavigationMenuActivationDirection } from './context'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuContentState {
  /** If `true`, the component is open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** The direction of the activation. */
  activationDirection: NavigationMenuActivationDirection
}

export interface NavigationMenuContentProps extends PartProps<NavigationMenuContentState> {
  /**
   * Whether to keep the content mounted in the DOM while the popup is closed. Ensures the
   * content is present during server-side rendering for web crawlers.
   * @default false
   */
  keepMounted?: boolean | undefined
  [attribute: string]: any
}

/**
 * A container for the content of the navigation menu item that is moved into the popup
 * when the item is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuContent(props: NavigationMenuContentProps): JSX.Element {
  const instance = useNavigationMenuInstance()
  const { value } = useNavigationMenuItemContext()
  // The slot has no `present`: the kernel's presence would end the element's styles itself.
  const mounted = useSelect(instance, (state) => state.contentMounted.has(value))
  const runtime = createMemo(() => {
    mounted()
    return awakeApi(instance) as NavigationMenuRuntime | null
  })
  const [target, setTarget] = createSignal<HTMLElement | null>(null, { ownedWrite: true })
  watchPre(
    runtime,
    (api) => {
      if (!api) return undefined
      const read = () => setTarget(() => api.viewportTarget())
      read()
      return api.subscribeViewport(read)
    },
    { immediate: true },
  )
  // A kept content renders in place, hidden, until a viewport it can move into exists.
  const inPlace = createMemo(
    () => Boolean(props.keepMounted) && !target() && !runtime()?.viewportSeen(),
  )
  const element = () => usePart(instance, 'content', merge(props, { key: value }) as never, 'div')
  return createMemo(() => {
    if (!mounted() && !props.keepMounted) return undefined
    if (inPlace()) return untrack(element)
    const mount = target()
    if (!mount) return undefined
    return untrack(() =>
      createComponent(Portal, {
        mount,
        get children() {
          return element()
        },
      }),
    )
  }) as never
}
