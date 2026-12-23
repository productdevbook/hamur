import {
  APP_ID,
  ApplicationRef,
  DOCUMENT,
  InjectionToken,
  PLATFORM_ID,
  TransferState,
  afterNextRender,
  computed,
  inject,
  makeStateKey,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import type { AppliedProps } from './applyProps'

/**
 * Server rendering and hydration.
 *
 * Angular hydration finds each template node by walking the server DOM in template order
 * (`firstChild`, `nextSibling`). Parts add nodes outside their templates (hidden inputs, focus
 * guards, the comment a part leaves where it took its host out) and take hosts out of the DOM,
 * like upstream renders them; on the server too, so the server HTML is upstream's. Hydration would
 * then meet those nodes where it expects the template's own and fail (NG0500).
 *
 * So the server records, when the state is serialized, every node a part added and every host a
 * part took out (with its HTML) in the transfer state, by its path from the application's root
 * element, or from `<body>` for a node outside it (a portal's). The paths hold wherever the
 * application's HTML is put: a page's `<body>`, or an island in a page of another app. On the client,
 * the first part created while hydrating puts the server DOM back into the shape of the
 * templates: it removes the added nodes and puts the removed hosts back. Hydration then claims the
 * template's nodes, and the parts add and remove their nodes again as they do in any render. A
 * part's first render happens before any part could hydrate a later node, because every node a part
 * adds comes after its own host, and every host it takes out is inside its root's host.
 *
 * A part that takes out its own host and comes first in a template (`Presence`) has no root before
 * it: Angular looks for its host before the part is created. So the restore also runs when this
 * module loads, if the document already holds the transfer state; whichever runs first restores,
 * the other finds it done.
 */

/** Nodes a part put in the document outside its template. */
declare const ngServerMode: boolean | undefined

const addedNodes = new WeakSet<Node>()
/** The comment a part leaves where it took its host out, and that host. */
const placeholders = new WeakMap<Node, Element>()

/** Marks a node a part adds to the document outside its template. Returns the node. */
export function markAdded<T extends Node>(node: T): T {
  addedNodes.add(node)
  return node
}

/** Elements a part added around nodes of its template; the client takes the nodes back out. */
const wrappers = new WeakSet<Node>()

/**
 * Marks an element a part adds around nodes of its template (Timer.Value's drawn span): the
 * hydrating client puts its children back in its place before hydration, and the part wraps them
 * again. Returns the element.
 */
export function markWrapper<T extends Node>(node: T): T {
  addedNodes.add(node)
  wrappers.add(node)
  return node
}

/** Marks the comment left where `host` is taken out of the document (`useHostPresence`). */
export function markPlaceholder(placeholder: Node, host: Element) {
  addedNodes.add(placeholder)
  placeholders.set(placeholder, host)
}

/** The elements `adopt` returned: their children are the server's too. */
const adoptedParents = new WeakSet<Node>()

/** The children of an adopted element that a part took. */
const takenChildren = new WeakSet<Element>()

/** Every element of the server's DOM, when the restore puts hosts back: what is not in it Angular made. */
const serverDom = new WeakSet<Element>()

/** Forgets the comment `markPlaceholder` marked once its host's part is destroyed. */
export function unmarkPlaceholder(placeholder: Node) {
  addedNodes.delete(placeholder)
  placeholders.delete(placeholder)
}

/** One change that puts the server DOM back into the shape of the templates. */
interface Restore {
  /** The path from the root element, or from `<body>` when `b` is set, child positions as `childPosition` counts them. */
  p: number[]
  b?: 1
  /** The HTML of a host a part took out, put in place of the node at `p`; else the node is removed. */
  h?: string
  /** The node at `p` is a wrapper: its children are put in its place. */
  u?: 1
}

const RESTORE_NAME = 'base-ui-hydration'
const RESTORE_KEY = makeStateKey<Restore[]>(RESTORE_NAME)

/** What applying the restores of a transfer state took out of the server DOM. */
interface Taken {
  /** The pre-hydration scripts, in document order, by the node they were in. */
  scripts: Map<Node, HTMLScriptElement[]>
  /** The elements parts added, in document order, by the node they were in: a part puts one back with `adopt`. */
  elements: Map<Node, Element[]>
  /** The comment that followed an element in the server DOM (the anchor of a view container on it). */
  anchors: WeakMap<Element, Comment>
  /** The hosts put back from their HTML that no part of the hydrating client has taken yet. */
  hosts: Set<Element>
}

const appliedRestores = new WeakMap<object, Taken>()

/** Applies the restores of one transfer state once, however many times it is asked. */
function restoreOnce(doc: Document, state: Element | null, restores: Restore[]) {
  const key = state ?? doc
  const done = appliedRestores.get(key)
  if (done) {
    return done
  }
  if (restores.some((restore) => restore.h !== undefined)) {
    for (const element of (state?.parentElement ?? doc.body).querySelectorAll('*')) {
      serverDom.add(element)
    }
  }
  const taken: Taken = {
    scripts: new Map(),
    elements: new Map(),
    anchors: new WeakMap(),
    hosts: new Set(),
  }
  appliedRestores.set(key, taken)
  applyRestores(
    doc,
    state,
    restores,
    (node, parent) => {
      if (node.nodeName === 'SCRIPT') {
        taken.scripts.set(parent, [node as HTMLScriptElement, ...(taken.scripts.get(parent) ?? [])])
      } else if (node.nodeType === 8) {
        const before = node.previousSibling
        if (before?.nodeType === 1) taken.anchors.set(before as Element, node as Comment)
      } else if (node.nodeType === 1) {
        const list = taken.elements.get(parent)
        if (list) list.unshift(node as Element)
        else taken.elements.set(parent, [node as Element])
      }
    },
    (host) => taken.hosts.add(host),
  )
  return taken
}

/**
 * Restores the server DOM of every transfer state in `doc`, one per application. The browser runs it
 * when this module loads (the page is parsed by then); tests that put a page in the document later call it.
 */
export function restoreFromDocument(doc: Document) {
  for (const script of Array.from(doc.querySelectorAll('script[type="application/json"]'))) {
    if (!script.textContent?.includes(`"${RESTORE_NAME}"`)) {
      continue
    }
    try {
      const restores = (JSON.parse(script.textContent) as Record<string, unknown>)[RESTORE_NAME]
      if (Array.isArray(restores)) {
        restoreOnce(doc, script, restores)
      }
    } catch {
      // The factory reads the state again and reports what Angular reports.
    }
  }
}

if (typeof document !== 'undefined' && !(typeof ngServerMode !== 'undefined' && ngServerMode)) {
  restoreFromDocument(document)
}

/**
 * What the server knows of a part's element that the hydrating client cannot read from the DOM:
 * the attributes the template wrote statically (`n`) and with a binding (`b`), and the attributes,
 * classes and style properties the part wrote (`a`, `c`, `s`), so the client removes those it no
 * longer writes.
 */
interface PartRecord {
  n?: string[]
  b?: string[]
  a?: string[]
  c?: string[]
  s?: string[]
}

const PARTS_KEY = makeStateKey<Record<number, PartRecord>>('base-ui-parts')

/** The names of the attributes a part's template wrote. */
export interface TemplateAttributes {
  names: string[]
  bound?: string[]
}

export interface SsrState {
  /** Rendering on the server. */
  readonly server: boolean
  /** True on the client while hydration has not finished its first render. */
  readonly hydrating: Signal<boolean>
  /**
   * Whether what upstream renders only once mounted (from an effect) renders now: false on the
   * server and in the render that hydrates.
   */
  readonly mounted: Signal<boolean>
  /**
   * Registers a part's element (from `useHostProps`, in creation order) and returns the names of
   * the attributes its template wrote statically, and those its bindings wrote once the part sets
   * `bound`. While hydrating, the element also has the attributes the server wrote, so both come
   * from the server, and `applied` gets what the server's part wrote.
   */
  registerPart(element: Element, applied: AppliedProps): TemplateAttributes
  /**
   * While hydrating, the server's next pre-hydration script that was taken out of `parent` before
   * hydration (it has run). A part puts it back, so the render that hydrates keeps it as upstream's
   * does, and it is removed once that render is done. Else null.
   */
  takeServerScript(parent: Node): HTMLScriptElement | null
  /**
   * While hydrating, the next element of this tag the server rendered in `parent` for a part to add,
   * which hydration took out of the document. The part puts it back where it renders its own, so the
   * element the server rendered is the one the page keeps. `match` tells the part's element from the
   * others of its tag. Else null.
   */
  adopt<T extends Element = HTMLElement>(
    parent: Node | null,
    tag: string,
    match?: (element: Element) => boolean,
  ): T | null
  /** The comment the server rendered right after an element `adopt` returned, which a view container on it expects there. */
  anchorOf(element: Element): Comment | null
  /**
   * A part that takes its host out of the document (`useHostPresence`) calls it with the host it renders.
   * A host the restore put back is the part's own when hydration found it. When Angular made the host
   * again (it does for a host the server took out inside a component), the copy the restore put back
   * next to it is left over, and goes.
   */
  claimHost(host: Element): void
}

/** Per application. Created by the first part; see the comment at the top of the file. */
export const SSR_STATE = new InjectionToken<SsrState>('BaseUiSsr', {
  providedIn: 'root',
  factory: createSsrState,
})

function createSsrState(): SsrState {
  // Angular's build defines `ngServerMode` (false in a browser bundle), so the server branches
  // below drop out of the client build, as they do in Angular's own code.
  const server =
    typeof ngServerMode !== 'undefined' ? ngServerMode : inject(PLATFORM_ID) === 'server'
  const doc = inject(DOCUMENT)
  const transferState = inject(TransferState)
  const hydrating = signal(false)
  let count = 0
  const serverParts: { attributes: TemplateAttributes; applied: AppliedProps }[] = []
  let clientParts: Record<number, PartRecord> = {}
  let serverScripts = new Map<Node, HTMLScriptElement[]>()
  let serverElements = new Map<Node, Element[]>()
  let serverAnchors = new WeakMap<Element, Comment>()
  let unclaimedHosts = new Set<Element>()
  const restoredScripts: HTMLScriptElement[] = []
  if (server) {
    const app = inject(ApplicationRef)
    transferState.onSerialize(RESTORE_KEY, () =>
      collectRestores(doc, app.components[0]?.location.nativeElement ?? null),
    )
    transferState.onSerialize(PARTS_KEY, () => {
      const out: Record<number, PartRecord> = {}
      serverParts.forEach(({ attributes, applied }, index) => {
        const record: PartRecord = {}
        if (attributes.names.length > 0) {
          record.n = attributes.names
        }
        if (attributes.bound?.length) {
          record.b = attributes.bound
        }
        if (applied.attributes.size > 0) {
          record.a = [...applied.attributes]
        }
        if (applied.classes.size > 0) {
          record.c = [...applied.classes]
        }
        if (applied.styles.size > 0) {
          record.s = [...applied.styles.keys()]
        }
        if (Object.keys(record).length > 0) {
          out[index] = record
        }
      })
      return out
    })
  } else if (transferState.hasKey(RESTORE_KEY)) {
    const restores = transferState.get(RESTORE_KEY, [])
    clientParts = transferState.get(PARTS_KEY, {})
    transferState.remove(RESTORE_KEY)
    transferState.remove(PARTS_KEY)
    // Angular's transfer state is the script `<APP_ID>-state`.
    const taken = restoreOnce(doc, doc.getElementById(`${inject(APP_ID)}-state`), restores)
    serverScripts = taken.scripts
    serverElements = taken.elements
    serverAnchors = taken.anchors
    unclaimedHosts = taken.hosts
    hydrating.set(true)
    afterNextRender(() => {
      for (const host of unclaimedHosts) host.remove()
      unclaimedHosts.clear()
      hydrating.set(false)
      serverScripts.clear()
      serverElements.clear()
      for (const script of restoredScripts.splice(0)) {
        script.remove()
      }
    })
  }
  return {
    server,
    hydrating: hydrating.asReadonly(),
    mounted: computed(() => !server && !hydrating()),
    registerPart(element, applied) {
      if (server) {
        const attributes: TemplateAttributes = { names: element.getAttributeNames() }
        serverParts.push({ attributes, applied })
        return attributes
      }
      if (!untracked(hydrating)) {
        return { names: element.getAttributeNames() }
      }
      const record = clientParts[count] ?? {}
      count += 1
      applied.attributes = new Set(record.a)
      applied.classes = new Set(record.c)
      // Written again: Angular puts the template's own `style` back on the elements it hydrates.
      applied.styles = new Map(record.s?.map((name) => [name, '']))
      return { names: record.n ?? [], bound: record.b ?? [] }
    },
    takeServerScript(parent) {
      const script = untracked(hydrating) ? serverScripts.get(parent)?.shift() : undefined
      if (!script) {
        return null
      }
      restoredScripts.push(script)
      return script
    },
    adopt<T extends Element>(
      parent: Node | null,
      tag: string,
      match?: (element: Element) => boolean,
    ) {
      if (!parent || !untracked(hydrating)) {
        return null
      }
      const fits = (element: Element) => element.localName === tag && (!match || match(element))
      const list = serverElements.get(parent)
      const at = list?.findIndex(fits) ?? -1
      let found: Element | undefined
      if (at >= 0) {
        found = list!.splice(at, 1)[0]
      } else if (adoptedParents.has(parent)) {
        found = Array.from((parent as Element).children).find(
          (element) => !takenChildren.has(element) && fits(element),
        )
      }
      if (!found) {
        return null
      }
      takenChildren.add(found)
      adoptedParents.add(found)
      return found as T
    },
    claimHost(host) {
      if (unclaimedHosts.delete(host) || serverDom.has(host)) {
        return
      }
      for (const copy of unclaimedHosts) {
        if (copy.parentNode === host.parentNode && copy.localName === host.localName) {
          copy.remove()
          unclaimedHosts.delete(copy)
          return
        }
      }
    },
    anchorOf(element) {
      const anchor = serverAnchors.get(element) ?? null
      serverAnchors.delete(element)
      return anchor
    },
  }
}

/** The application's server rendering state. Call from an injection context. */
export function injectSsrState(): SsrState {
  return inject(SSR_STATE)
}

/**
 * Upstream's `useFormatLocale`: the server cannot know the visitor's locale, so without a `locale`
 * values format with `en-US` on the server and in the render that hydrates, then with the runtime
 * locale. Call from an injection context.
 */
export function injectFormatLocale(
  locale: () => Intl.LocalesArgument | undefined,
): Signal<Intl.LocalesArgument | undefined> {
  const ssr = injectSsrState()
  return computed(() => locale() ?? (ssr.mounted() ? undefined : 'en-US'))
}

function isEmptyText(node: Node) {
  return node.nodeType === 3 && (node as Text).data === ''
}

/**
 * The position of `node` among its siblings as the parsed HTML has them: empty text nodes are not
 * serialized, and adjacent text nodes become one.
 */
function childPosition(node: Node): number {
  let position = 0
  let previousText = false
  for (let sibling = node.parentNode?.firstChild ?? null; sibling; sibling = sibling.nextSibling) {
    if (isEmptyText(sibling)) {
      continue
    }
    const text = sibling.nodeType === 3
    if (sibling === node) {
      return text && previousText ? position - 1 : position
    }
    if (!(text && previousText)) {
      position += 1
    }
    previousText = text
  }
  return position
}

function pathOf(node: Node, root: Node): number[] {
  const path: number[] = []
  for (let current: Node = node; current !== root && current.parentNode;) {
    path.unshift(childPosition(current))
    current = current.parentNode
  }
  return path
}

function nodeAt(root: Node | null, path: number[]): Node | null {
  let current: Node | null = root
  for (const position of path) {
    if (!current) {
      return null
    }
    let index = 0
    let previousText = false
    let found: Node | null = null
    for (let child: Node | null = current.firstChild; child; child = child.nextSibling) {
      if (isEmptyText(child)) {
        continue
      }
      const text = child.nodeType === 3
      if (text && previousText) {
        continue
      }
      previousText = text
      if (index === position) {
        found = child
        break
      }
      index += 1
    }
    current = found
  }
  return current
}

/** Whether `placeholder` is right before `host`, or before the other placeholders of `host` that are. */
function directlyBefore(placeholder: Node, host: Element) {
  for (let previous = host.previousSibling; previous; previous = previous.previousSibling) {
    if (previous === placeholder) {
      return true
    }
    if (placeholders.get(previous) !== host) {
      return false
    }
  }
  return false
}

/** Whether the text node before `node` (empty ones aside) is one a part added. */
function previousAddedText(node: Node) {
  let previous = node.previousSibling
  while (previous && isEmptyText(previous)) {
    previous = previous.previousSibling
  }
  return previous != null && previous.nodeType === 3 && addedNodes.has(previous)
}

/**
 * Lists, in document order, the changes that turn the server DOM into the templates' shape: those
 * under `root` by their path from it, then those outside it by their path from `<body>`.
 */
function collectRestores(doc: Document, root: Element | null): Restore[] {
  const body = doc.body
  if (!body) {
    return []
  }
  // A host that a part moved elsewhere (a popup moved into a viewport) goes back to its comment.
  const moved = new Set<Element>()
  const visit = (parent: Node, out: (node: Node) => void) => {
    for (let child = parent.firstChild; child; child = child.nextSibling) {
      out(child)
      visit(child, out)
    }
  }
  visit(body, (node) => {
    const host = placeholders.get(node)
    if (host?.isConnected && !directlyBefore(node, host)) {
      moved.add(host)
    }
  })
  /**
   * A host as its template has it: the hosts it holds that parts took out are back in place of
   * their comments, and the nodes parts added are left out. Its HTML puts it back on the client.
   * A host out of the document can hold the comments of other parts: a navigation menu root in
   * the content of another root's item (BN-275).
   */
  const templateShape = (node: Node): Node => copyShape(node, node.cloneNode(false))
  const copyShape = (node: Node, clone: Node): Node => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (moved.has(child as Element)) {
        continue
      }
      if (wrappers.has(child)) {
        copyShape(child, clone)
        continue
      }
      if (addedNodes.has(child)) {
        const host = placeholders.get(child)
        // Inside a host that is out of the document nothing is connected: a host still next to
        // its comment is a sibling the loop copies itself.
        if (host && (host.parentNode !== node || moved.has(host))) {
          clone.appendChild(templateShape(host))
        }
        continue
      }
      clone.appendChild(templateShape(child))
    }
    return clone
  }
  const restores: Restore[] = []
  const walk = (parent: Node, base: Node) => {
    const at = (child: Node): Restore =>
      base === body ? { p: pathOf(child, base), b: 1 } : { p: pathOf(child, base) }
    for (let child = parent.firstChild; child; child = child.nextSibling) {
      if (child === root) {
        continue
      }
      if (moved.has(child as Element)) {
        restores.push(at(child))
        continue
      }
      if (wrappers.has(child)) {
        restores.push({ ...at(child), u: 1 })
        walk(child, base)
        continue
      }
      if (addedNodes.has(child)) {
        // Added text right after added text is the same node once parsed: removing the first
        // removes it.
        if (child.nodeType === 3 && previousAddedText(child)) {
          continue
        }
        const host = placeholders.get(child)
        const html =
          host && (!host.isConnected || moved.has(host))
            ? (templateShape(host) as Element).outerHTML
            : undefined
        restores.push(html === undefined ? at(child) : { ...at(child), h: html })
        if (child.nodeType === 1) {
          walk(child, base)
        }
        continue
      }
      walk(child, base)
    }
  }
  if (root) {
    walk(root, root)
  }
  walk(body, body)
  return restores
}

/**
 * Applies the changes in reverse document order, so each path still points at its node. The root
 * element of the application whose transfer state is `state` is the one Angular marks with
 * `ng-version` beside it, in the island or the `<body>` that holds both.
 */
function applyRestores(
  doc: Document,
  state: Element | null,
  restores: Restore[],
  onRemoved: (node: Node, parent: Node) => void,
  onPut: (host: Element) => void,
) {
  const root = (state?.parentElement ?? doc.body)?.querySelector('[ng-version]')
  for (let i = restores.length - 1; i >= 0; i -= 1) {
    const restore = restores[i]
    const node = nodeAt((!restore.b && root) || doc.body, restore.p)
    if (!node?.parentNode) {
      continue
    }
    if (restore.u) {
      while (node.firstChild) {
        node.parentNode.insertBefore(node.firstChild, node)
      }
      node.parentNode.removeChild(node)
    } else if (restore.h === undefined) {
      onRemoved(node, node.parentNode)
      node.parentNode.removeChild(node)
    } else {
      const template = doc.createElement('template')
      template.innerHTML = restore.h
      for (const element of template.content.querySelectorAll('*')) serverDom.add(element)
      for (const host of template.content.children) onPut(host)
      node.parentNode.replaceChild(template.content, node)
    }
  }
}
