import { trustedAttribute } from "./trusted.ts"

export const GHOST = "data-hamur-ghost"

/** What `startSwap` reads from the base: the attribute that marks a ghost, and the Trusted Types policy its attributes pass through. */
export interface SwapBase {
  ghost: string
  trustedAttribute: typeof trustedAttribute
}

export const SWAP_BASE: SwapBase = { ghost: GHOST, trustedAttribute }
const NONE = '[data-hamur-transition="none"]'

/** An element that left the page: where it stood, so its ghost can take the place. `old` is the attribute a change hid it with, before the change. */
export interface Leaving {
  element: Element
  parent: Node | null
  next: Node | null
  old?: { name: string; value: string | null }
}

export interface SwapTargets {
  leaving: Leaving[]
  entering: Element[]
}

const excluded = (element: Element): boolean => element.closest?.(NONE) != null

/** The elements of `elements` that no other one holds, and that `data-hamur-transition="none"` leaves out. */
export function outermost<T extends Element>(items: T[]): T[] {
  const set = [...new Set(items)].filter((element) => !excluded(element))
  return set.filter((element) => !set.some((other) => other !== element && other.contains(element)))
}

/** The place of each of `elements` on screen now, taken before `update` removes them. */
export const leavingFrom = (elements: Element[]): Leaving[] =>
  outermost(elements).map((element) => ({ element, parent: element.parentNode, next: element.nextSibling }))

/** `transitionTargets`: what `update` took off the page leaves, and the elements of the new context that were not on it before enter. */
export function targetsFromList(before: Leaving[], after: Element[]): SwapTargets {
  const gone = new Set(before.map(({ element }) => element))
  return {
    leaving: before.filter(({ element }) => !element.isConnected),
    entering: outermost(after).filter((element) => element.isConnected && !gone.has(element)),
  }
}

const isElement = (node: Node): node is Element => node.nodeType === 1

/**
 * The entering and leaving elements of the records of `update`: removed elements, added elements still connected,
 * and elements a `hidden` or `style` change put out of or into rendering; outermost only.
 */
export function targetsFromRecords(records: MutationRecord[]): SwapTargets {
  const leaving: Leaving[] = []
  const entering: Element[] = []
  const removed = new Set<Node>()
  for (const record of records)
    if (record.type === "childList") for (const node of record.removedNodes) removed.add(node)
  for (const record of records) {
    if (record.type === "childList") {
      for (const node of record.removedNodes) {
        if (isElement(node) && !node.isConnected && !node.hasAttribute(GHOST))
          leaving.push({ element: node, parent: record.target, next: record.nextSibling })
      }
      for (const node of record.addedNodes)
        if (isElement(node) && node.isConnected && !removed.has(node) && !node.hasAttribute(GHOST)) entering.push(node)
      continue
    }
    const element = record.target as Element
    const name = record.attributeName
    if (!isElement(element) || !name || element.hasAttribute(GHOST) || !element.isConnected) continue
    const before = name === "hidden" ? record.oldValue === null : !/display\s*:\s*none/.test(record.oldValue ?? "")
    const now = element.checkVisibility?.() ?? !element.hasAttribute("hidden")
    if (before && !now)
      leaving.push({
        element,
        parent: element.parentNode,
        next: element.nextSibling,
        old: { name, value: record.oldValue },
      })
    else if (!before && now) entering.push(element)
  }
  const kept = new Set(outermost([...leaving.map((item) => item.element), ...entering]))
  const byElement = new Map<Element, Leaving>()
  for (const item of leaving)
    if (kept.has(item.element) && !byElement.has(item.element)) byElement.set(item.element, item)
  return {
    leaving: [...byElement.values()],
    entering: [...new Set(entering)].filter((element) => kept.has(element) && !byElement.has(element)),
  }
}
