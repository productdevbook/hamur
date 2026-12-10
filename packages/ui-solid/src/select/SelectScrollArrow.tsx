import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSelectInstance } from './store'

export interface SelectScrollArrowState {
  /** The direction of the scroll arrow. */
  direction: 'up' | 'down'
  /** Whether the scroll arrow is visible. */
  visible: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface SelectScrollArrowProps extends PartProps<SelectScrollArrowState> {
  /**
   * Whether to keep the HTML element in the DOM while the select popup is not scrollable.
   * @default false
   */
  keepMounted?: boolean | undefined
  [attribute: string]: any
}

const upOf = (state: { scrollUp: boolean }) => state.scrollUp
const downOf = (state: { scrollDown: boolean }) => state.scrollDown

/** The scroll arrow both directions render; `direction` is fixed for the part's lifetime. */
export function SelectScrollArrow(
  props: SelectScrollArrowProps & { direction: 'up' | 'down' },
): JSX.Element {
  const instance = useSelectInstance()
  const up = untrack(() => props.direction) === 'up'
  const visible = useSelect(instance, up ? upOf : downOf)
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(visible, ref)
  // Each arrow sits after a fixed empty text node. Without them, when both arrows appear at once
  // (a list opened scrolled into its middle), Solid's list reconciliation replaces the list with
  // the up arrow and inserts it again, which drops the list's scroll offset and its focused item
  // where the browser has no `moveBefore` (WebKit). The server renders no marker: the popup is
  // client-only.
  const marker = isServer ? null : document.createTextNode('')
  return [
    marker,
    usePart(
      instance,
      up ? 'scrollUpArrow' : 'scrollDownArrow',
      merge(props, {
        get ref() {
          return [(element: HTMLElement) => (ref.current = element), props.ref]
        },
        get keepMounted() {
          return props.keepMounted || mounted()
        },
        get transitionStatus() {
          return transitionStatus()
        },
        get children() {
          return props.children ?? (up ? '▲' : '▼')
        },
      }) as UsePartProps,
      'div',
    ),
  ] as unknown as JSX.Element
}
