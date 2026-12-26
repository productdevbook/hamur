import { compareItemEquality } from '@hamur/ui-core'
import type { ItemEqualityComparer } from '@hamur/ui-core'

export function registeredByValue<T extends { element: HTMLElement; getMeta(): { value: unknown } }>(
  items: Iterable<T>,
  value: unknown,
  comparer: ItemEqualityComparer,
) {
  for (const item of items) {
    if (item.element.isConnected && compareItemEquality(item.getMeta().value, value, comparer)) {
      return item
    }
  }
  return undefined
}

const follows = (a: Element, b: Element) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

/**
 * The elements of `list`, in document order already, with the ones of `added` in their places. What
 * was added at either end is not compared with the rest.
 */
export function mergeInDocumentOrder<T extends Element>(list: T[], added: T[]): T[] {
  added.sort((a, b) => (follows(a, b) ? -1 : 1))
  if (added.length === 0) return list
  if (list.length === 0 || follows(list[list.length - 1], added[0])) return list.concat(added)
  if (follows(added[added.length - 1], list[0])) return added.concat(list)
  const all = list.concat(added)
  all.sort((a, b) => (follows(a, b) ? -1 : 1))
  return all
}

function observe(root: Node, moved: (node: Node) => boolean, change: () => void) {
  const Observer = root.ownerDocument?.defaultView?.MutationObserver
  if (!Observer) return
  const check = (records: MutationRecord[]) => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (node.nodeType === 1 && moved(node)) return change()
      }
    }
  }
  const observer = new Observer(check)
  observer.observe(root, { childList: true, subtree: true })
  return {
    drain: () => check(observer.takeRecords()),
    stop: () => observer.disconnect(),
  }
}

export function watchItemMoves(root: HTMLElement, onMove: () => void) {
  return observe(root, (node) => root.contains(node), onMove)?.stop
}

const sections = { header: 0, body: 1, footer: 2 }

export function sectionOf(row: { getMeta(): { section: keyof typeof sections } }) {
  return sections[row.getMeta().section]
}

export class RegistrationOrder<T extends { element: HTMLElement }> {
  private cached: T[] | undefined
  private watch?: ReturnType<typeof observe>
  private version = 0

  constructor(
    private items: Map<HTMLElement, T>,
    private notify?: () => void,
    private rank?: (item: T) => number,
  ) {}

  private refresh() {
    this.watch?.drain()
    if (this.cached && !this.cached[0].element.isConnected) this.invalidate()
  }

  get revision() {
    this.refresh()
    return this.version
  }

  invalidate() {
    this.watch?.stop()
    this.watch = undefined
    this.cached = undefined
    this.version++
  }

  beforeRemoval(element: HTMLElement) {
    // Cleanup can run after detachment, when only the last view still contains the row.
    return !element.isConnected && this.cached ? this.cached : this.read()
  }

  read() {
    this.refresh()
    if (this.cached) return this.cached
    const list = Array.from(this.items.values()).filter((item) => item.element.isConnected)
    const { rank } = this
    list.sort(
      (a, b) =>
        (rank && rank(a) - rank(b)) || (a === b ? 0 : follows(a.element, b.element) ? -1 : 1),
    )
    if (list.length && list.length === this.items.size) {
      let root = list[0].element.parentNode
      for (const item of list) {
        while (root && !root.contains(item.element)) root = root.parentNode
      }
      if (root) {
        this.watch = observe(
          root,
          (node) =>
            this.items.has(node as HTMLElement) || list.some((item) => node.contains(item.element)),
          () => {
            this.invalidate()
            if (this.notify) queueMicrotask(this.notify)
          },
        )
        if (this.watch) this.cached = list
      }
    }
    return list
  }
}
