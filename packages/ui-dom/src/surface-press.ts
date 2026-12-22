import { ownerWindow } from '@hamur/ui-utils/owner'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from './popups/timeout'

const CONTROL_SELECTOR =
  'a[href],area[href],button,input,select,textarea,label,summary,iframe,object,embed,' +
  '[tabindex],[contenteditable]:not([contenteditable="false"]),audio[controls],video[controls]'

export function getComposedParent(node: Node): Element | null {
  return (
    (node as Partial<Element>).assignedSlot ??
    node.parentElement ??
    (node.parentNode as Partial<ShadowRoot> | null)?.host ??
    null
  )
}

export function isInsideControl(target: Element, item: Element) {
  for (let node: Element | null = target; node && node !== item; node = getComposedParent(node)) {
    if (node.matches(CONTROL_SELECTOR)) {
      return true
    }
  }
  return false
}

function isComposedInside(node: Node | null, root: Element) {
  for (let current = node; current; current = getComposedParent(current)) {
    if (current === root) return true
  }
  return false
}

type ShadowTree = ShadowRoot & { getSelection?: () => Selection | null }

function getShadowTrees(element: Element) {
  const trees: ShadowTree[] = []
  for (
    let tree = element.getRootNode() as ShadowTree;
    tree.host;
    tree = tree.host.getRootNode() as ShadowTree
  ) {
    trees.push(tree)
  }
  return trees
}

function getSelectionEnds(selection: Selection, root: Element): (Node | null)[] {
  const shadowRoots = getShadowTrees(root)
  const composed = selection as unknown as {
    getComposedRanges?: (...roots: unknown[]) => StaticRange[]
  }
  if (composed.getComposedRanges) {
    let ranges: StaticRange[]
    try {
      ranges = composed.getComposedRanges({ shadowRoots })
    } catch {
      // Safari 17 takes the roots as arguments.
      ranges = composed.getComposedRanges(...shadowRoots)
    }
    return ranges.flatMap((range) => [range.startContainer, range.endContainer])
  }
  return [selection, ...shadowRoots.map((tree) => tree.getSelection?.())].flatMap((own) =>
    own ? [own.anchorNode, own.focusNode] : [],
  )
}

export function hasTextSelectionIn(root: HTMLElement | null) {
  if (!root) {
    return false
  }
  const selection = ownerWindow(root).getSelection?.()
  // Not `isCollapsed`: it is true for text selected inside a shadow tree.
  if (!selection || selection.toString() === '') {
    return false
  }
  return getSelectionEnds(selection, root).some((node) => isComposedInside(node, root))
}

const PRESS_STARTS = ['pointerdown', 'mousedown']
const PRESS_ENDS = ['pointerup', 'mouseup', 'pointercancel']

/**
 * Whether the press on `root` that is going on went down or up on something `accepts` refuses. A
 * browser sends the click of such a press to the common ancestor, which says nothing about it.
 */
export class PressOrigin {
  refused = false
  private readonly settled = new Timeout()

  constructor(
    private readonly root: Element,
    private readonly accepts: (target: Element) => boolean,
  ) {
    for (const type of PRESS_STARTS) root.addEventListener(type, this.start, true)
  }

  private readonly check = (event: Event) => {
    const target = getTarget(event) as Node | null
    if (target?.nodeType === 1 && !this.accepts(target as Element)) this.refused = true
  }

  private readonly start = (event: Event) => {
    this.reset()
    this.check(event)
    const view = ownerWindow(this.root)
    for (const type of PRESS_ENDS) view.addEventListener(type, this.end, true)
  }

  private readonly end = (event: Event) => {
    this.check(event)
    // The click follows in the same task; one made without a pointer comes later.
    this.settled.start(0, this.reset)
  }

  private readonly reset = () => {
    this.settled.clear()
    this.refused = false
    const view = ownerWindow(this.root)
    for (const type of PRESS_ENDS) view.removeEventListener(type, this.end, true)
  }

  dispose() {
    this.reset()
    for (const type of PRESS_STARTS) this.root.removeEventListener(type, this.start, true)
  }
}
