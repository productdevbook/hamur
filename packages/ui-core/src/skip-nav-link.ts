import type { Props } from './props'
import { visuallyHiddenStyle } from './visually-hidden'

export interface SkipNavLinkState {
  /** Whether the link is shown: it has focus, or a pointer is pressed on it. */
  revealed: boolean
}

/** The fields of a click that decide whether the part handles it. */
export interface SkipNavLinkActivationEvent {
  button: number
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
}

export function getSkipNavLinkHref(targetId: string) {
  return `#${targetId}`
}

/** The link's `href`, and the hidden style or `data-revealed`. */
export function getSkipNavLinkProps(params: { targetId: string; revealed: boolean }): Props {
  const href = getSkipNavLinkHref(params.targetId)
  return params.revealed ? { href, 'data-revealed': '' } : { href, style: visuallyHiddenStyle }
}

/** Whether a click is a plain primary click the part may handle instead of the browser. */
export function isSkipNavLinkActivation(event: SkipNavLinkActivationEvent) {
  return (
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  )
}

const FALLBACK =
  'The link fell back to the browser’s fragment navigation, which a hash router or a ' +
  '`<base href>` can turn into another page.'

export function getSkipNavLinkMissingTargetWarning(targetId: string) {
  return (
    `SkipNavLink found no element with id "${targetId}". ${FALLBACK} ` +
    `Give the main content \`id="${targetId}"\` or set \`targetId\`.`
  )
}

export function getSkipNavLinkUnfocusableTargetWarning(targetId: string) {
  return (
    `SkipNavLink could not focus the element with id "${targetId}", even with ` +
    '`tabindex="-1"`: it is hidden, inert, disabled or not rendered. ' +
    `${FALLBACK} Point \`targetId\` at an element that is shown and can take focus.`
  )
}
