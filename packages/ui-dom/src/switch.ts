import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { switchPrimitive as baseSwitchPrimitive, switchTags } from '@hamur/ui-core/switch'
import { defineBehavior, withBehavior } from '@hamur/ui-core/primitive/index'

export { switchTags }

/**
 * A primary-button press on a descendant of a focusable switch root (its thumb) is prevented and
 * focuses the root. WebKit starts the next sequential focus navigation from the node a press hits
 * while that node is inside the focused element, so Shift+Tab after a press on the thumb lands on
 * the switch again; a focus change after the press resets the starting point to the root (BN-672).
 */
export function focusRootOnPress(root: HTMLElement, event: Event) {
  const { button, defaultPrevented, target } = event as MouseEvent
  if (button !== 0 || defaultPrevented || target === root || root.tabIndex < 0) return
  if ((event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented) return
  event.preventDefault()
  root.focus({ focusVisible: false } as FocusOptions)
}

const pressedWhileFocused = new WeakSet<Element>()

/**
 * Keeps Shift+Tab moving backward after a press inside a switch root that already had focus
 * (BN-676). That press changes no focus, so WebKit's sequential focus navigation starting point
 * stays on the pressed node inside the root, and Shift+Tab finds the root again. Removing the
 * root's children moves the starting point to the root, so on that Shift+Tab they are put back in
 * place before the browser navigates; the root keeps focus and fires no `blur` or `focus`. The
 * root's `pointerdown` and `keydown` handlers, which the renderers bind with the root's own.
 */
export function markPressInFocusedRoot(root: Element, event: Event) {
  const target = getTarget(event) as Element | null
  if (target === root || !contains(root, target)) return
  if (activeElement(ownerDocument(root)) === root) pressedWhileFocused.add(root)
}

export function resetFocusNavigationStart(root: Element, event: Event) {
  const { key, shiftKey, defaultPrevented } = event as KeyboardEvent
  if (key !== 'Tab' || !shiftKey || defaultPrevented || !pressedWhileFocused.has(root)) return
  pressedWhileFocused.delete(root)
  root.replaceChildren(...Array.from(root.childNodes))
}

/** Switch with the root's focus navigation reset, the primitive every package renders. */
export const switchPrimitive = /* @__PURE__ */ withBehavior(
  baseSwitchPrimitive,
  /* @__PURE__ */ defineBehavior({
    name: 'focus-navigation-start',
    slots: {
      root: {
        on: {
          pointerdown: (event: Event, { el }: { el: Element }) => markPressInFocusedRoot(el, event),
          keydown: (event: Event, { el }: { el: Element }) => resetFocusNavigationStart(el, event),
        },
      },
    },
  }),
)
