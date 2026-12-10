import { platform } from '@hamur/ui-utils/platform'
import { closest } from '@hamur/ui-utils/shadowDom'
import { createAttribute } from './createAttribute'

/**
 * Special visually hidden styles for the aria-owns owner element to ensure owned element
 * accessibility in iOS/Safari/VoiceControl.
 * The owner element is an empty span, so most of the common visually hidden styles are not needed.
 * @see https://github.com/floating-ui/floating-ui/issues/3403
 */
export const ownerVisuallyHidden = {
  clipPath: 'inset(50%)',
  position: 'fixed',
  top: 0,
  left: 0,
} as const

/**
 * A focus guard's `role` or `aria-hidden`: VoiceOver's virtual cursor fires `focus` in WebKit only
 * on a focusable element with a role, so there the guard is a button the focus trap can catch.
 */
export function focusGuardAria(): { role: 'button' } | { 'aria-hidden': 'true' } {
  return platform.screenReader.voiceOver && platform.engine.webkit
    ? { role: 'button' }
    : { 'aria-hidden': 'true' }
}

/** A portal's outside focus guard's attributes beside its `tabindex` and hidden style. */
export const outsideGuardAttributes = () => ({
  ...focusGuardAria(),
  'data-type': 'outside',
  'data-base-ui-focus-guard': '',
})

/** Trigger guards `placeTriggerGuardAfterPortalNode` moved after a portal node. */
const laterTriggerGuards = new WeakSet<Element>()

/** A comment (an anchor) or whitespace-only text from template formatting. */
const isAnchorNode = (node: Node) =>
  node.nodeType === 8 || (node.nodeType === 3 && !node.textContent?.trim())

/**
 * Whether React would pass over a node when it looks for the host sibling to insert a node before:
 * a node a framework adds that React has no host node for (a comment anchor or whitespace-only text
 * from template formatting), one of `skip`, a portal node (added outside its tree), or a portal's
 * outside focus guard, `aria-owns` owner or moved trigger guard, which these helpers place.
 */
function passedOver(node: Node, skip: readonly Node[]) {
  return node.nodeType === 1
    ? skip.includes(node) ||
        laterTriggerGuards.has(node as Element) ||
        (node as Element).matches(
          `[${createAttribute('portal')}],[${createAttribute('focus-guard')}][data-type=outside],span[aria-owns]`,
        )
    : isAnchorNode(node)
}

/**
 * The first node between `node` and the later `portalNode` that the framework rendered after
 * `node` (an element or text): the host sibling React inserts `node` before. `null` when there is
 * none.
 */
function renderedNodeBefore(node: Element, portalNode: Element, skip: readonly Node[] = []) {
  let next = node.nextSibling
  while (next && next !== portalNode && passedOver(next, skip)) next = next.nextSibling
  return next === portalNode ? null : next
}

/** The next sibling of `node` that is not an anchor node. */
function nextNonAnchor(node: Node) {
  let next = node.nextSibling
  while (next && isAnchorNode(next)) {
    next = next.nextSibling
  }
  return next
}

const precedes = (node: Element, other: Element) => Boolean(other.compareDocumentPosition(node) & 2)

/**
 * Places the outside guards and the owner where React's insertion puts them, when they share the
 * portal node's parent.
 *
 * Upstream's guards mount after the portal node is already in the container. React inserts them
 * before the next node it rendered after them in the same parent (the hidden input a Select or
 * Combobox root renders after its content) and appends them, after the portal node, only when there
 * is none. A framework that anchors the guards in place (Vue's fragment, the Svelte block, Angular's
 * view container) already puts them before that element, but also before a portal node that is a
 * later sibling; they move after the node only when nothing rendered lies between. Idempotent;
 * call it after every render that can insert the guards.
 */
export function placeAfterPortalNode(portalNode: Element, nodes: Array<Element | null>) {
  const present = nodes.filter((node): node is Element => node != null)
  if (present.length === 0 || present[0].parentNode !== portalNode.parentNode) {
    return
  }
  const next = precedes(present[0], portalNode)
    ? renderedNodeBefore(present[0], portalNode, present)
    : null
  if (next) {
    const inOrder = present.every((node, i) => nextNonAnchor(node) === (present[i + 1] ?? next))
    if (!inOrder) {
      for (const node of present) {
        next.before(node)
      }
    }
    return
  }
  let previous: Element = portalNode
  // A trigger guard that mounted after the portal node keeps its place right after the node.
  const following = portalNode.nextElementSibling
  if (following && laterTriggerGuards.has(following)) {
    previous = following
  }
  for (const node of present) {
    if (previous.nextElementSibling !== node) {
      previous.after(node)
    }
    previous = node
  }
}

/**
 * Places a trigger's focus guard after its popup's portal node when React would append it there.
 *
 * Upstream renders the guard after the trigger. When it mounts once the portal node is already in
 * the parent (a hover-opened popup whose focus manager a click enables), React inserts it before
 * the next element it rendered after the guard, where a framework that anchors the guard next to
 * the trigger already has it, and appends it, after the node, only when there is none. A guard
 * that mounts together with the popup comes first, because the portal node is added after it.
 * Idempotent; call it when the guard mounts.
 *
 * @param guard The guard after the trigger.
 * @param popup The positioner or popup element, inside the portal node.
 */
export function placeTriggerGuardAfterPortalNode(guard: Element | null, popup: Element | null) {
  const portalNode = popup ? closest(popup, `[${createAttribute('portal')}]`) : null
  if (
    !guard ||
    !portalNode ||
    guard.parentNode !== portalNode.parentNode ||
    portalNode.nextElementSibling === guard ||
    !precedes(guard, portalNode) ||
    renderedNodeBefore(guard, portalNode)
  ) {
    return
  }
  laterTriggerGuards.add(guard)
  portalNode.after(guard)
}
