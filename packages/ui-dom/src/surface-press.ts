import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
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

type Bounds = Pick<AbstractRange, 'startContainer' | 'startOffset' | 'endContainer' | 'endOffset'>

/** The ranges of a selection as the trees around `root` see them, `null` where they cannot tell. */
function getComposedRanges(selection: Selection, root: Element): Bounds[] | null {
  const shadowRoots = getShadowTrees(root)
  const composed = selection as unknown as {
    getComposedRanges?: (...roots: unknown[]) => StaticRange[]
  }
  if (!composed.getComposedRanges) return null
  try {
    return composed.getComposedRanges({ shadowRoots })
  } catch {
    // Safari 17 takes the roots as arguments.
    return composed.getComposedRanges(...shadowRoots)
  }
}

function getSelectionEnds(selection: Selection, root: Element): (Node | null)[] {
  const ranges = getComposedRanges(selection, root)
  if (ranges) return ranges.flatMap((range) => [range.startContainer, range.endContainer])
  return [selection, ...getShadowTrees(root).map((tree) => tree.getSelection?.())].flatMap((own) =>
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

/** `root`, or the host around it that is in the tree of `node`. */
function getHostBeside(node: Node, root: Element): Element | undefined {
  let own: Element | undefined = root
  while (own && own.getRootNode() !== node.getRootNode()) {
    own = (own.getRootNode() as Partial<ShadowRoot>).host
  }
  return own
}

function isAcross(range: Bounds, root: Element) {
  const first = getHostBeside(range.startContainer, root)
  const last = getHostBeside(range.endContainer, root)
  if (!first?.parentNode || !last?.parentNode) return false
  const edge = ownerDocument(root).createRange()
  edge.setStartBefore(first)
  edge.collapse(true)
  if (edge.comparePoint(range.startContainer, range.startOffset) > 0) return false
  edge.setStartAfter(last)
  return edge.comparePoint(range.endContainer, range.endOffset) >= 0
}

/** Whether selected text is in `root`, or runs from before it to after it. */
export function isInTextSelection(root: HTMLElement) {
  if (hasTextSelectionIn(root)) return true
  const selection = ownerWindow(root).getSelection?.()
  if (!selection || selection.toString() === '') return false
  const ranges =
    getComposedRanges(selection, root) ??
    Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index))
  return ranges.some((range) => isAcross(range, root))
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
