// Modified to add conditional `aria-hidden` support:
// https://github.com/theKashey/aria-hidden/blob/9220c8f4a4fd35f63bee5510a9f41a37264382d4/src/index.ts
import { getNodeName, isShadowRoot } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'

import { getComposedParent } from '../surface-press'
import { once } from './documentState'

type Undo = () => void

interface MarkOthersOptions {
  ariaHidden?: boolean | undefined
  mark?: boolean | undefined
  /** Also marks the other children of each open shadow root that holds a kept element. */
  shadowRoots?: boolean | undefined
}

const markerName = 'data-base-ui-inert'
const liveSelector =
  '[aria-live="polite" i], [aria-live="assertive" i], ' +
  ':is([role="status"], [role="alert"], [role="log"]):not([aria-live])'

type Claim = { count: number; original: string | null }

function attribute(name: string, value: string) {
  const claims = new WeakMap<Element, Claim>()
  return (targets: Element[]) => {
    for (const element of targets) {
      const current = claims.get(element)
      if (current) {
        current.count++
      } else {
        const original = element.getAttribute(name)
        claims.set(element, { count: 1, original })
        if (original === null || (value && original === 'false')) element.setAttribute(name, value)
      }
    }
    return () => {
      for (const element of targets) {
        const claim = claims.get(element)!
        if (--claim.count) continue
        claims.delete(element)
        if (claim.original === null) element.removeAttribute(name)
        else if (element.getAttribute(name) !== claim.original)
          element.setAttribute(name, claim.original)
      }
    }
  }
}

const hide = /* @__PURE__ */ attribute('aria-hidden', 'true')
const inert = /* @__PURE__ */ attribute('inert', '')
const mark = /* @__PURE__ */ attribute(markerName, '')

/** The open shadow roots that hold the targets, through nested hosts. */
function getOpenShadowRoots(targets: Element[]): ShadowRoot[] {
  const roots = new Set<ShadowRoot>()
  targets.forEach((target) => {
    for (let node: Element | null = target; node; node = getComposedParent(node)) {
      const root = node.parentNode
      if (root && isShadowRoot(root) && root.mode === 'open') roots.add(root)
    }
  })
  return Array.from(roots)
}

function outside(root: ParentNode, targets: Element[], keepLive: boolean) {
  const keep = new Set<Node>()
  const stop = new Set<Node>()
  function protect(element: Element) {
    while (!root.contains(element)) {
      const parent = getComposedParent(element)
      if (!parent) return
      element = parent
    }
    stop.add(element)
    for (let node: Node | null = element; node && !keep.has(node); node = node.parentNode)
      keep.add(node)
  }
  targets.forEach(protect)
  if (keepLive) root.querySelectorAll(liveSelector).forEach(protect)
  const result: Element[] = []
  function walk(parent: ParentNode) {
    if (stop.has(parent)) return
    for (const child of parent.children) {
      if (getNodeName(child) === 'script') continue
      if (keep.has(child)) walk(child)
      else result.push(child)
    }
  }
  walk(root)
  return result
}

export function markOthers(avoidElements: Element[], options: MarkOthersOptions = {}): Undo {
  const body = ownerDocument(avoidElements[0]).body
  const unhide =
    options.ariaHidden &&
    hide(
      [body, ...getOpenShadowRoots(avoidElements)].flatMap((root) =>
        outside(root, avoidElements, true),
      ),
    )
  const unmark = options.mark !== false && mark(outside(body, avoidElements, false))
  return once(() => {
    if (unhide) unhide()
    if (unmark) unmark()
  })
}

export function markOthersInert(
  avoidElements: Element[],
  options: Omit<MarkOthersOptions, 'ariaHidden'> = {},
): Undo {
  const roots: ParentNode[] = [ownerDocument(avoidElements[0]).body]
  if (options.shadowRoots) roots.push(...getOpenShadowRoots(avoidElements))
  const targets = roots.flatMap((root) => outside(root, avoidElements, true))
  const restore = inert(targets)
  const unmark = options.mark !== false && mark(targets)
  return once(() => {
    restore()
    if (unmark) unmark()
  })
}
