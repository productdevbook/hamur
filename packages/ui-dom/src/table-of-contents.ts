import { getComputedStyle, isShadowRoot } from '@floating-ui/utils/dom'
import {
  REASONS,
  TABLE_OF_CONTENTS_DEFAULTS,
  getTableOfContentsDuplicateWarning,
  getTableOfContentsLabels,
  getTableOfContentsTargetWarning,
  getTableOfContentsValue,
  isSkipNavLinkActivation,
  resolveScrollInset,
} from '@hamur/ui-core'
import type { TableOfContentsLabels } from '@hamur/ui-core'
import { defineOptions, definePrimitive, linked, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeDetails,
  Context,
  Linked,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { warn } from '@hamur/ui-utils/warn'
import { trackActiveSection } from './active-section'
import type { ActiveSectionTarget, ActiveSectionTracker } from './active-section'
import { isFocusable } from './popups/tabbable'
import { Timeout } from './popups/timeout'
import { addTemporaryTabIndex, isFocused } from './temporary-focus'

export type TableOfContentsChangeReason =
  | typeof REASONS.scroll
  | typeof REASONS.linkPress
  | typeof REASONS.hashChange
  | typeof REASONS.initial

export type TableOfContentsChangeDetails = ChangeDetails<TableOfContentsChangeReason>

const tableOfContentsOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<string | null, TableOfContentsChangeReason>({
    controlled: true,
    default: TABLE_OF_CONTENTS_DEFAULTS.value,
    reasons: [REASONS.scroll, REASONS.linkPress, REASONS.hashChange, REASONS.initial],
    doc: 'The `id` of the current section, or `null` while no Link has a section in the page. The\nserver marks the default one.',
  }),
  focusTarget: /* @__PURE__ */ opt.boolean({
    default: TABLE_OF_CONTENTS_DEFAULTS.focusTarget,
    doc: 'Whether a section that cannot take focus gets `tabindex="-1"` when its Link is pressed, until it\nloses focus, so the browser moves focus to it.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<TableOfContentsLabels>>({
    doc: 'The texts of the table of contents: `root`, the landmark\'s name when it has no `aria-label` or\n`aria-labelledby` ("On this page").',
  }),
})

export type TableOfContentsOptions = ResolvedOptions<typeof tableOfContentsOptions>

export interface TableOfContentsView {
  readonly value: string | null
}

export interface TableOfContentsApi {
  /** The Root's element (its `bind`): follows the scroll, the hash and the current Link. */
  attachRoot(element: Element): () => void
  /** A Link's element: one of the sections to follow; returns the detach. */
  attachLink(element: Element): () => void
  /** A Link's `href` changed. */
  refresh(): void
  /** A click on a Link: its section is current before the browser scrolls to it. */
  pressLink(event: MouseEvent, element: Element): void
}

/** The ms after which a section that is still missing is reported: headings can mount late. */
const MISSING_TIMEOUT = 1000

const on = (flag: unknown) => (flag ? '' : undefined)
const isHovering = (event: PointerEvent) => event.pointerType !== 'touch'

function findSection(link: Element, id: string) {
  const root = link.getRootNode()
  const doc = ownerDocument(link)
  const own = isShadowRoot(root) ? root.getElementById(id) : null
  return own ?? doc.getElementById(id)
}

/** The `id` a Link points to in this page. */
function getLinkValue(link: Element) {
  const href = link.getAttribute('href')
  const value = getTableOfContentsValue(href)
  // A bare fragment is this page's, also under a `<base href>` that sends the browser elsewhere.
  if (value === null || href!.startsWith('#')) return value
  const doc = ownerDocument(link)
  const page = doc.URL.split('#')[0]
  try {
    return new URL(href!, doc.baseURI).href.split('#')[0] === page ? value : null
  } catch {
    return null
  }
}

const opensElsewhere = (link: Element) =>
  link.hasAttribute('download') || !/^(?:_self)?$/i.test(link.getAttribute('target') ?? '')

interface TableOfContentsRuntime {
  readonly links: Set<Element>
  readonly checks: Timeout
  tracker: ActiveSectionTracker | undefined
  releaseFocus: (() => void) | undefined
}

const runtimes = new WeakMap<AnyInstance, TableOfContentsRuntime>()
/** The Links and the tracker of a Root, kept across a rebuilt api (StrictMode). */
function runtimeOf(instance: AnyInstance) {
  let runtime = runtimes.get(instance)
  if (!runtime) {
    runtime = {
      links: new Set(),
      checks: new Timeout(),
      tracker: undefined,
      releaseFocus: undefined,
    }
    runtimes.set(instance, runtime)
  }
  return runtime
}

function createRootApi(context: Context<typeof tableOfContentsOptions, {}>): TableOfContentsApi {
  const { instance, state, options } = context
  const runtime = runtimeOf(instance)
  const { links, checks } = runtime

  const getSections = () => {
    const sections = new Map<string, { link: Element; element: Element | null }>()
    for (const link of links) {
      const id = getLinkValue(link)
      if (id !== null && !sections.has(id))
        sections.set(id, { link, element: findSection(link, id) })
    }
    return sections
  }
  const getTargets = () => {
    const targets: ActiveSectionTarget[] = []
    for (const [id, { element }] of getSections()) if (element) targets.push({ id, element })
    return targets
  }

  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(MISSING_TIMEOUT, () => {
      const seen = new Set<string>()
      for (const link of links) {
        const id = getLinkValue(link)
        if (id === null) continue
        if (seen.has(id)) warn(getTableOfContentsDuplicateWarning(id))
        else if (!findSection(link, id)) warn(getTableOfContentsTargetWarning(id))
        seen.add(id)
      }
    })
  }

  return {
    attachRoot(element) {
      const root = element as HTMLElement
      const doc = ownerDocument(root)
      const win = ownerWindow(root)
      let isPointed = false

      // Its own scroll box only: `scrollIntoView` would stop a scroll of the page.
      const showCurrent = (value: string | null) => {
        const link = value === null ? undefined : getSections().get(value)?.link
        const isUsed = isPointed || contains(root, activeElement(doc))
        if (!link || isUsed || root.scrollHeight <= root.clientHeight) return
        const style = getComputedStyle(root)
        if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') return
        const size = root.clientHeight
        const start = root.getBoundingClientRect().top + root.clientTop
        const { top, bottom } = link.getBoundingClientRect()
        const before = top - start - resolveScrollInset(style.scrollPaddingTop, size)
        const after = bottom - start - size + resolveScrollInset(style.scrollPaddingBottom, size)
        if (before < 0) root.scrollTop += before
        else if (after > 0) root.scrollTop += Math.min(after, before)
      }

      const spy = trackActiveSection(root, {
        getTargets,
        onChange(value, { reason, event, trigger }) {
          if (value !== state.value) context.change('value', value, { reason, event, trigger })
        },
        onPinSettled() {
          // A router that takes the click over leaves the section without the focus.
          runtime.releaseFocus?.()
          runtime.releaseFocus = undefined
        },
      })
      const followHash = (reason: 'initial' | 'hash-change', event?: Event) => {
        const id = getTableOfContentsValue(win.location.hash)
        if (id !== null && getTargets().some((target) => target.id === id)) {
          spy.pin(id, { reason, event })
        } else spy.release({ reason, event })
      }
      const handleHash = (event: Event) => followHash(REASONS.hashChange, event)

      // In a frame: some renderers bind the Links after the Root.
      const first = new AnimationFrame()
      first.request(() => {
        runtime.tracker = spy
        followHash(REASONS.initial)
        spy.refresh()
        showCurrent(state.value)
      })
      check()

      const stops = [
        instance.watch((reader) =>
          showCurrent((instance.view(reader).state as TableOfContentsView).value),
        ),
        addEventListener(win, 'hashchange', handleHash),
        addEventListener(win, 'popstate', handleHash),
        addEventListener(root, 'pointerenter', (event) => {
          isPointed = isHovering(event)
        }),
        addEventListener(root, 'pointerleave', () => {
          isPointed = false
        }),
      ]
      return () => {
        for (const stop of stops) stop()
        first.cancel()
        checks.clear()
        spy.dispose()
        if (runtime.tracker === spy) runtime.tracker = undefined
      }
    },
    attachLink(element) {
      links.add(element)
      runtime.tracker?.refreshSoon()
      if (runtime.tracker) check()
      return () => {
        links.delete(element)
        runtime.tracker?.refreshSoon()
      }
    },
    refresh() {
      runtime.tracker?.refreshSoon()
      if (runtime.tracker) check()
    },
    pressLink(event, element) {
      if (!isSkipNavLinkActivation(event) || opensElsewhere(element)) return
      const id = getLinkValue(element)
      const target = id === null ? null : findSection(element, id)
      if (id === null || !target) return
      if (options.focusTarget && !target.hasAttribute('tabindex') && !isFocusable(target)) {
        runtime.releaseFocus?.()
        const remove = addTemporaryTabIndex(target as HTMLElement)
        runtime.releaseFocus = () => {
          if (!isFocused(target)) remove()
        }
      }
      // The browser finds no fragment inside a shadow root, so nothing may scroll there.
      const isReachable = target.getRootNode() === ownerDocument(target)
      runtime.tracker?.pin(id, { reason: REASONS.linkPress, event, trigger: element }, isReachable)
    },
  }
}

/**
 * TableOfContents as a primitive: the Root is the navigation landmark named by `labels.root` unless
 * given `aria-label` or `aria-labelledby`, and the List its `ul`. While bound, the Root keeps
 * `value` at the section the reader is in (`trackActiveSection`) and the current Link in view in its
 * own scroll box. It never prevents a click and never scrolls the page. The Items are
 * `tableOfContentsItemPrimitive`.
 */
export const tableOfContentsPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'table-of-contents',
  options: tableOfContentsOptions,
  api: (context): TableOfContentsApi => createRootApi(context as never),
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (_, options, props) =>
          props['aria-label'] ??
          (props['aria-labelledby'] != null
            ? undefined
            : getTableOfContentsLabels(options.labels).root),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: (state) => ({ value: state.value }),
    }),
    list: slot({}),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const tableOfContentsTags = {
  root: 'nav',
  list: 'ul',
} as const

export interface TableOfContentsItemView {
  readonly root: Linked<typeof tableOfContentsPrimitive> | undefined
  /** The `id` its Link points to in this page; `undefined` until the Link is bound. */
  readonly target: string | null | undefined
}

export interface TableOfContentsItemApi {
  attachLink(element: Element, part: PartContext): () => void
  pressLink(event: MouseEvent, element: Element): void
}

const isCurrent = (state: TableOfContentsItemView, target = state.target) =>
  target != null && state.root?.state.value === target

const isLinkCurrent = (state: TableOfContentsItemView, { href }: { href?: string | undefined }) =>
  isCurrent(state, state.target === undefined ? getTableOfContentsValue(href) : state.target)

const viewOf = (state: unknown) => state as TableOfContentsItemView

/**
 * A TableOfContents.Item as a primitive: the item (`li`) and its Link, both `data-active` while the
 * Root's `value` is the section the Link points to; the Link then has `aria-current="location"`. The
 * renderer gives the item its Root's instance (`root`). An Item nested in another's List is an
 * instance of its own.
 */
export const tableOfContentsItemPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'table-of-contents-item',
  options: /* @__PURE__ */ defineOptions({
    root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  }),
  state: (options) => ({
    root: {
      ...linked<typeof tableOfContentsPrimitive>(),
      initial: options.root,
    } as unknown as ReturnType<typeof linked<typeof tableOfContentsPrimitive>>,
    target: undefined as string | null | undefined,
  }),
  api: (context): TableOfContentsItemApi => {
    const rootApi = () => viewOf(context.state).root?.instance.api as TableOfContentsApi | undefined
    return {
      attachLink(element, part) {
        const sync = () => {
          const target = getLinkValue(element)
          if (target === context.state.target) return
          context.set('target', target)
          rootApi()?.refresh()
        }
        sync()
        const release = rootApi()?.attachLink(element)
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
          context.set('target', undefined)
        }
      },
      pressLink: (event, element) => rootApi()?.pressLink(event, element),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: { 'data-active': (state) => on(isCurrent(viewOf(state))) },
      state: (state) => ({ active: isCurrent(viewOf(state)) }),
    }),
    link: slot({
      props: {
        href: /* @__PURE__ */ opt.string({
          required: true,
          doc: 'The section the link goes to: `#` and its `id`, or a URL with that fragment, which is followed\nwhile it is the current page.',
        }),
      },
      attrs: {
        href: (_, __, props) => props.href,
        'aria-current': (state, _, props) =>
          isLinkCurrent(viewOf(state), props) ? 'location' : undefined,
        'data-active': (state, _, props) => on(isLinkCurrent(viewOf(state), props)),
      },
      on: { click: (event, part) => part.api.pressLink(event, part.el) },
      bind: (el, part) => part.api.attachLink(el, part),
      state: (state, _, props) => ({ active: isLinkCurrent(viewOf(state), props) }),
    }),
  }),
})

export const tableOfContentsItemTags = {
  root: 'li',
  link: 'a',
} as const

const ACTIVE = { 'data-active': 'Present when the Link goes to the current section.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const tableOfContentsDocs = {
  component: 'TableOfContents',
  source: 'packages/ui-dom/src/table-of-contents.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'TableOfContentsRoot',
      description:
        'The navigation landmark with the links to the sections of the page. It follows the scroll, and\nkeeps the current Link in view when it scrolls itself.\nRenders a `<nav>` element.',
      options: true,
    },
    List: {
      slot: 'list',
      export: 'TableOfContentsList',
      description:
        'A list of Items. One inside an Item holds the sections below its own.\nRenders a `<ul>` element.',
    },
    Item: {
      slot: 'root',
      primitive: tableOfContentsItemPrimitive,
      export: 'TableOfContentsItem',
      description:
        'One section: its Link, and a List of the sections below it.\nRenders an `<li>` element.',
      attributes: ACTIVE,
    },
    Link: {
      slot: 'link',
      primitive: tableOfContentsItemPrimitive,
      export: 'TableOfContentsLink',
      description:
        'The link to a section, `aria-current="location"` while it is the current one. The browser\nfollows it: the page scrolls as its CSS says.\nRenders an `<a>` element.',
      attributes: ACTIVE,
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const tableOfContentsSamples = {
  value: [null, 'usage'],
  defaultValue: [undefined, 'options'],
  labels: [undefined, { root: 'Contents' }],
}

const section = (id: string, label: string, children: PartTree['root'][] = []) => ({
  part: 'Item',
  children: [{ part: 'Link', props: { href: `#${id}` }, children: [label] }, ...children],
})

export const tableOfContentsTree: PartTree = {
  component: 'TableOfContents',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'List',
        children: [
          section('install', 'Install', [
            { part: 'List', children: [section('options', 'Options')] },
          ]),
          section('usage', 'Usage'),
        ],
      },
    ],
  },
}
