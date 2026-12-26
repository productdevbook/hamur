// Modified to add conditional `aria-hidden` support:
// https://github.com/theKashey/aria-hidden/blob/9220c8f4a4fd35f63bee5510a9f41a37264382d4/src/index.ts
import { getNodeName, isShadowRoot } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'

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

let ariaHiddenCounterMap = new WeakMap<Element, number>()
let originalAriaHidden = new WeakMap<Element, string>()
let inertCounterMap = new WeakMap<Element, number>()
let uncontrolledInertSet = new WeakSet<Element>()
let markerCounterMap = new WeakMap<Element, number>()
let lockCount = 0

function unwrapHost(node: Node | null): Element | null {
  if (!node) {
    return null
  }

  return isShadowRoot(node) ? node.host : unwrapHost(node.parentNode)
}

const correctElements = (parent: HTMLElement, targets: Element[]): Element[] =>
  targets
    .map((target) => {
      if (parent.contains(target)) {
        return target
      }

      const correctedTarget = unwrapHost(target)

      if (parent.contains(correctedTarget)) {
        return correctedTarget
      }

      return null
    })
    .filter((x): x is Element => x != null)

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

function applyAttributeToOthers(
  uncorrectedAvoidElements: Element[],
  body: HTMLElement,
  ariaHidden: boolean,
  { mark = true }: MarkOthersOptions,
): Undo {
  const avoidElements = correctElements(body, uncorrectedAvoidElements)
  const markerTargets = mark
    ? collectOutsideElements(body, buildKeepSet(avoidElements), new Set<Node>(avoidElements))
    : []
  const hiddenElements: Element[] = []
  const markedElements: Element[] = []

  if (ariaHidden) {
    const ariaLiveElements = correctElements(body, Array.from(body.querySelectorAll(liveSelector)))
    const controlElements = avoidElements.concat(ariaLiveElements)
    const controlTargets = collectOutsideElements(
      body,
      buildKeepSet(controlElements),
      new Set<Node>(controlElements),
    )

    controlTargets.forEach((node) => {
      const attr = node.getAttribute('aria-hidden')
      const alreadyHidden = attr !== null && attr !== 'false'
      const counterValue = (ariaHiddenCounterMap.get(node) || 0) + 1

      ariaHiddenCounterMap.set(node, counterValue)
      hiddenElements.push(node)

      if (counterValue === 1 && attr !== null) {
        originalAriaHidden.set(node, attr)
      }

      if (!alreadyHidden) {
        node.setAttribute('aria-hidden', 'true')
      }
    })
  }

  if (mark) {
    markerTargets.forEach((node) => {
      const markerValue = (markerCounterMap.get(node) || 0) + 1

      markerCounterMap.set(node, markerValue)
      markedElements.push(node)

      if (markerValue === 1) {
        node.setAttribute(markerName, '')
      }
    })
  }

  lockCount += 1

  return () => {
    hiddenElements.forEach((element) => {
      const counterValue = (ariaHiddenCounterMap.get(element) || 0) - 1
      ariaHiddenCounterMap.set(element, counterValue)

      if (!counterValue) {
        const original = originalAriaHidden.get(element)
        if (original === undefined) {
          element.removeAttribute('aria-hidden')
        } else if (original === 'false') {
          element.setAttribute('aria-hidden', original)
        }
        originalAriaHidden.delete(element)
      }
    })

    if (mark) {
      markedElements.forEach((element) => {
        const markerValue = (markerCounterMap.get(element) || 0) - 1

        markerCounterMap.set(element, markerValue)

        if (!markerValue) {
          element.removeAttribute(markerName)
        }
      })
    }

    lockCount -= 1

    if (!lockCount) {
      resetCounters()
    }
  }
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

/** The elements of `root`'s tree outside the kept ones, live regions left out. */
function collectInertTargets(root: ParentNode, targets: Element[]): Element[] {
  const avoidElements = correctElementsDeep(root, targets)
  const liveElements = correctElementsDeep(root, Array.from(root.querySelectorAll(liveSelector)))
  const controlElements = avoidElements.concat(liveElements)
  return collectOutsideElements(root, buildKeepSet(controlElements), new Set<Node>(controlElements))
}

function applyInertToOthers(
  avoidElements: Element[],
  body: HTMLElement,
  { mark = true, shadowRoots = false }: MarkOthersOptions,
): Undo {
  const roots: ParentNode[] = [body, ...(shadowRoots ? getOpenShadowRoots(avoidElements) : [])]
  const targets = roots.flatMap((root) => collectInertTargets(root, avoidElements))
  const markedElements: Element[] = []

  targets.forEach((node) => {
    const counterValue = (inertCounterMap.get(node) || 0) + 1
    inertCounterMap.set(node, counterValue)

    if (counterValue === 1 && node.hasAttribute('inert')) {
      uncontrolledInertSet.add(node)
    }

    if (!node.hasAttribute('inert')) {
      node.setAttribute('inert', '')
    }

    if (mark) {
      const markerValue = (markerCounterMap.get(node) || 0) + 1
      markerCounterMap.set(node, markerValue)
      markedElements.push(node)

      if (markerValue === 1) {
        node.setAttribute(markerName, '')
      }
    }
  })

  lockCount += 1

  return () => {
    targets.forEach((element) => {
      const counterValue = (inertCounterMap.get(element) || 0) - 1
      inertCounterMap.set(element, counterValue)

      if (!counterValue) {
        if (!uncontrolledInertSet.has(element)) {
          element.removeAttribute('inert')
        }

        uncontrolledInertSet.delete(element)
      }
    })

    markedElements.forEach((element) => {
      const markerValue = (markerCounterMap.get(element) || 0) - 1
      markerCounterMap.set(element, markerValue)

      if (!markerValue) {
        element.removeAttribute(markerName)
      }
    })

    lockCount -= 1

    if (!lockCount) {
      resetCounters()
    }
  }
}

function resetCounters() {
  ariaHiddenCounterMap = new WeakMap()
  originalAriaHidden = new WeakMap()
  inertCounterMap = new WeakMap()
  uncontrolledInertSet = new WeakSet()
  markerCounterMap = new WeakMap()
}

export function markOthers(avoidElements: Element[], options: MarkOthersOptions = {}): Undo {
  const { ariaHidden = false, mark = true } = options
  return applyAttributeToOthers(avoidElements, ownerDocument(avoidElements[0]).body, ariaHidden, {
    mark,
  })
}

/** `inert` (and the marker) on the others, with its own counters; only the focus trap uses it. */
export function markOthersInert(
  avoidElements: Element[],
  options: Omit<MarkOthersOptions, 'ariaHidden'> = {},
): Undo {
  return applyInertToOthers(avoidElements, ownerDocument(avoidElements[0]).body, options)
}
