// Modified to add conditional `aria-hidden` support:
// https://github.com/theKashey/aria-hidden/blob/9220c8f4a4fd35f63bee5510a9f41a37264382d4/src/index.ts
import { getNodeName, isShadowRoot } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'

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

function unwrapHost(node: Node | null): Element | null {
  if (!node) {
    return null
  }

  return isShadowRoot(node) ? node.host : unwrapHost(node.parentNode)
}

const buildKeepSet = (targets: Element[]): Set<Node> => {
  const keep = new Set<Node>()

  targets.forEach((target) => {
    let node: Node | null = target
    while (node && !keep.has(node)) {
      keep.add(node)
      node = node.parentNode
    }
  })

  return keep
}

const collectOutsideElements = (
  root: ParentNode,
  keepElements: Set<Node>,
  stopElements: Set<Node>,
): Element[] => {
  const outside: Element[] = []

  const walk = (parent: ParentNode | null) => {
    if (!parent || stopElements.has(parent)) {
      return
    }

    Array.from(parent.children).forEach((node: Element) => {
      if (getNodeName(node) === 'script') {
        return
      }

      if (keepElements.has(node)) {
        walk(node)
      } else {
        outside.push(node)
      }
    })
  }

  walk(root)

  return outside
}

/** Each target corrected to `parent`'s tree: itself, or the host of the shadow root it is in. */
function correctElementsDeep(parent: ParentNode, targets: Element[]): Element[] {
  return targets
    .map((target) => {
      let node: Element | null = target
      while (node && !parent.contains(node)) {
        node = unwrapHost(node)
      }
      return node
    })
    .filter((x): x is Element => x != null)
}

/** The open shadow roots that hold the targets, through nested hosts. */
function getOpenShadowRoots(targets: Element[]): ShadowRoot[] {
  const roots = new Set<ShadowRoot>()
  targets.forEach((target) => {
    let root = target.getRootNode()
    while (isShadowRoot(root)) {
      if (root.mode === 'open') {
        roots.add(root)
      }
      root = root.host.getRootNode()
    }
  })
  return Array.from(roots)
}

function outside(root: ParentNode, targets: Element[], keepLive: boolean) {
  const keep = correctElementsDeep(root, targets)
  if (keepLive) keep.push(...root.querySelectorAll(liveSelector))
  return collectOutsideElements(root, buildKeepSet(keep), new Set<Node>(keep))
}

export function markOthers(avoidElements: Element[], options: MarkOthersOptions = {}): Undo {
  const body = ownerDocument(avoidElements[0]).body
  const unhide = options.ariaHidden && hide(outside(body, avoidElements, true))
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
