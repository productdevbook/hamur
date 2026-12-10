import { createEffect, onCleanup } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  ownerVisuallyHidden,
  placeAfterPortalNode,
  placeTriggerGuardAfterPortalNode,
} from '@hamur/ui-dom/popups/portalOwner'
import { platform } from '@hamur/ui-utils/platform'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { styleToString } from '@hamur/ui-core'
import { createEffectOn } from './effects'

export interface FocusGuardProps {
  /** Receives the element when it is created and `null` when it is removed. */
  onElement?: ((element: HTMLElement | null) => void) | undefined
  onFocus?: ((event: FocusEvent) => void) | undefined
  'data-type'?: string | undefined
}

const style = styleToString(visuallyHidden as Record<string, unknown>)

/**
 * An element that catches Tab and hands focus to the right place. React's `onFocus` listens to
 * `focusin`, which runs after a portal's capture `focusin` listener has made the content tabbable
 * again; `focus` would run before it, so this binds `focusin`.
 */
export function FocusGuard(props: FocusGuardProps) {
  const voiceOver = platform.screenReader.voiceOver && platform.engine.webkit
  onCleanup(() => props.onElement?.(null))
  return (
    <span
      data-type={props['data-type']}
      onFocusIn={(event: FocusEvent) => props.onFocus?.(event)}
      style={style}
      aria-hidden={voiceOver ? undefined : 'true'}
      tabindex={0}
      role={voiceOver ? 'button' : undefined}
      data-base-ui-focus-guard=""
      ref={(element: HTMLElement) => props.onElement?.(element)}
    />
  )
}

/** The outside guards around a portal node, wired to a popup runtime's `portalGuards`. */
export function OutsideGuards(props: {
  guards: any
  owned: HTMLElement
  role?: JSX.HTMLAttributes<HTMLElement>['role'] | undefined
}) {
  const guard = (side: 'before' | 'after') => (
    <FocusGuard
      data-type="outside"
      onElement={(el) => (props.guards.refs[`${side}OutsideRef`].current = el)}
      onFocus={(event) => props.guards[`${side}Outside`](event)}
    />
  )
  return (
    <>
      {guard('before')}
      <span
        role={props.role}
        aria-owns={props.owned.id}
        style={styleToString(ownerVisuallyHidden as any)}
      />
      {guard('after')}
    </>
  )
}

/**
 * The same element as `FocusGuard`, made directly. A guard next to a trigger cannot be a sibling
 * in the trigger's JSX: Solid's list reconciliation moves the trigger when a guard appears on
 * both sides of it, and a browser without `moveBefore` drops the focus of a moved element.
 */
export function createFocusGuardElement(
  onFocus: ((event: FocusEvent) => void) | undefined,
  type?: string,
) {
  const voiceOver = platform.screenReader.voiceOver && platform.engine.webkit
  const element = document.createElement('span')
  if (type) {
    element.setAttribute('data-type', type)
  }
  // Through `cssText`, so the browser serializes each declaration as React's property writes do
  // (`border: 0px`), not the raw string (`border: 0`).
  element.style.cssText = style
  if (!voiceOver) {
    element.setAttribute('aria-hidden', 'true')
  } else {
    element.setAttribute('role', 'button')
  }
  element.setAttribute('tabindex', '0')
  element.setAttribute('data-base-ui-focus-guard', '')
  if (onFocus) {
    element.addEventListener('focusin', onFocus)
  }
  return element
}

/**
 * Whether the trigger's guards were added while the popup was already open, so its portal node was
 * in the parent first and React appended the guard after it (see
 * `placeTriggerGuardAfterPortalNode`). A guard that mounts in the same update as the popup is
 * placed before the portal node by React, as upstream mounts the portal node in a later effect;
 * Solid's effects can run in either order, so the guard effect asks this instead of the DOM.
 */
export function createPopupBeforeGuards(
  positioner: () => Element | null | undefined,
  guarded: () => boolean,
) {
  let popupBeforeGuards = false
  // A Solid ref is not called with `null` when its element goes away, so the store can keep a
  // closed popup's positioner until the next one replaces it: a new element counts as a new popup.
  let previous: Element | null | undefined = null
  createEffect(
    () => [positioner(), guarded()] as const,
    ([element, hasGuards]) => {
      if (!element) {
        popupBeforeGuards = false
      } else if (!hasGuards) {
        popupBeforeGuards = true
      } else if (element !== previous) {
        popupBeforeGuards = false
      }
      previous = element
    },
  )
  return () => popupBeforeGuards
}

/**
 * A portal into the element it is declared in: upstream's node follows what that element renders,
 * its outside guards follow the node, and so does a trigger guard that mounted after the node. The
 * node's first effect moves Solid's range (start marker, node, end marker) to the container's end.
 */
export interface TriggerGuards {
  guard: () => Element | null
  guarded: () => boolean
  place: (guard: Element, node: HTMLElement | null) => void
}

export function placePortalInDeclaringElement(
  portalNode: () => HTMLElement | null,
  container: () => Element | null | undefined,
  guards: () => boolean,
  outside: () => Array<Element | null>,
  trigger?: TriggerGuards,
) {
  let marker: unknown
  let known: Element | null = null
  let seen: Element | null = null
  let late = false
  createEffectOn(
    () => [guards(), portalNode(), trigger?.guard()],
    () => {
      const node = portalNode()
      const mount = container()
      const guard = trigger?.guard() ?? null
      if (node !== known) {
        known = node
        late = node != null && !trigger?.guarded()
        let end = node?.nextSibling
        while (end && end.nodeType !== end.TEXT_NODE) {
          end = end.nextSibling
        }
        if (
          node?.previousSibling &&
          marker instanceof Node &&
          mount?.contains(marker) &&
          end?.parentNode === mount &&
          end.nextSibling
        ) {
          const range: Node[] = [node.previousSibling]
          while (range.at(-1) !== end) {
            range.push(range.at(-1)!.nextSibling!)
          }
          mount.append(...range)
        }
      }
      if (guards() && node) {
        placeAfterPortalNode(node, outside())
      }
      if (guard && guard !== seen && late) {
        trigger!.place(guard, node)
      }
      seen = guard
    },
  )
  return <T,>(value: T) => ((marker = value), value)
}

/** A popup's trigger guard, which only an anchored popup (Popover, Menu) renders: the kit passes this to `placePopupPortal`. */
export const triggerGuards = (api: () => any): TriggerGuards => ({
  guard: () => api()?.store?.context.triggerFocusTargetRef?.current ?? null,
  guarded: () =>
    !api()?.store?.context.triggerFocusTargetRef ||
    api().store.select('hasTriggerFocusGuards', api().store.select('activeTriggerId')),
  place: placeTriggerGuardAfterPortalNode,
})

export const placePopupPortal = (
  api: () => any,
  portalNode: () => HTMLElement | null,
  container: () => Element | null | undefined,
  guards: () => boolean,
  trigger?: typeof triggerGuards,
) =>
  placePortalInDeclaringElement(
    portalNode,
    container,
    guards,
    () => {
      const refs = api().portalGuards.refs
      const before = refs.beforeOutsideRef.current
      return [before, before?.nextElementSibling ?? null, refs.afterOutsideRef.current]
    },
    trigger?.(api),
  )
