import { getParentNode } from '@floating-ui/utils/dom'
import {
  SCROLL_EDGE_TOLERANCE_PX,
  SECTION_NAV_DEFAULTS,
  SECTION_NAV_INDICATOR_CSS_VARS,
  getMaxScrollOffset,
  getSectionNavEdges,
  getSectionNavIndicatorRenderState,
  getSectionNavLinkWarnings,
  getSectionNavScrollBehavior,
  getSectionNavWarnings,
} from '@hamur/ui-core'
import type { TabIndicatorGeometry } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { clamp } from '@hamur/ui-utils/clamp'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { getMeasuredGeometry, isSameGeometry } from './indicator-geometry'
import { INDICATOR_BOUND_EVENT } from './indicator-prehydration'
import { isRtl, moveLinkRowFocus } from './link-row'
import { getScrollIntoViewOffsets, scrollIntoViewIfNeeded } from './popups/compositeRoot'
import { tabbable } from './popups/tabbable'
import { Frame, Timeout } from './popups/timeout'
import { watchScroll } from './scroll-direction'
import { isScrollableX } from './scrollable'

const sectionNavOptions = /* @__PURE__ */ defineOptions({
  navigationKeys: /* @__PURE__ */ opt.boolean({
    default: SECTION_NAV_DEFAULTS.navigationKeys,
    doc: 'Whether Left, Right, Home and End move focus between the Links, and to the first focusable\nelement of an entry of the List without one. Every Link stays in the tab order.',
  }),
  scrollActiveIntoView: /* @__PURE__ */ opt.boolean({
    default: SECTION_NAV_DEFAULTS.scrollActiveIntoView,
    doc: 'Whether a List that scrolls sideways keeps the active Link in view: on mount, when another Link\nbecomes active, and on a resize unless focus is on another Link. It never scrolls the page.',
  }),
})

export type SectionNavOptions = ResolvedOptions<typeof sectionNavOptions>

export interface SectionNavIndicatorView {
  /** `null` until it is measured, and while no active Link is shown. */
  readonly geometry: TabIndicatorGeometry | null
  readonly resizing: boolean
}

export interface SectionNavView {
  readonly indicator: SectionNavIndicatorView
  readonly overflowStart: boolean
  readonly overflowEnd: boolean
}

export interface SectionNavItemView {
  readonly active: boolean
}

export interface SectionNavApi {
  /** The Root's element: the development checks. */
  attachRoot(element: Element): () => void
  /** The List's element: the Indicator's place, the edges and the scroll to the active Link. */
  attachList(element: Element): () => void
  /** The Indicator's element, which the List does not observe. */
  attachIndicator(element: Element): () => void
  /** The arrow keys, Home and End along the List. */
  rootKeyDown(event: KeyboardEvent, element: Element): void
}

interface ApiContext {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
}

interface Link {
  readonly element: HTMLElement
  active: boolean
}

const links = new Set<Link>()
const items = new Set<Element>()
const indicators = new Set<Element>()
const watchers = new Set<() => void>()
const lists = new WeakMap<AnyInstance, Element>()

const notify = () => {
  for (const watcher of Array.from(watchers)) watcher()
}

const on = (flag: unknown) => (flag ? '' : undefined)

const isHidden = (element: Element) => closest(element, '[hidden]') !== null

const activeLinksOf = (element: Element) =>
  Array.from(links).filter(
    (link) => link.active && contains(element, link.element) && !isHidden(link.element),
  )

/** The Items and what stands beside them (a More trigger), also when an element wraps the Items. */
const entriesOf = (parent: Element): Element[] =>
  Array.from(parent.children).flatMap((child) =>
    !items.has(child) && Array.from(items).some((item) => contains(child, item))
      ? entriesOf(child)
      : [child],
  )

/** What the keys focus in an entry: an Item's Link, else its first tabbable element. */
const targetOf = (entry: Element) => {
  const link = items.has(entry)
    ? Array.from(links).find(({ element }) => contains(entry, element))
    : undefined
  return link?.element ?? (tabbable(entry)[0] as HTMLElement | undefined) ?? null
}

const directionOf = (list: Element) => (isRtl(list) ? 'rtl' : 'ltr')

/** Whether `scrollIntoViewIfNeeded` would leave the row where it is. */
const isInView = (list: HTMLElement, link: HTMLElement) => {
  const { scrollLeft, scrollWidth, clientWidth } = list
  const direction = directionOf(list)
  const { left } = getScrollIntoViewOffsets(list, link, direction, 'horizontal')
  const max = getMaxScrollOffset(scrollWidth, clientWidth)
  const reached = direction === 'rtl' ? clamp(left, -max, 0) : clamp(left, 0, max)
  return Math.abs(reached - scrollLeft) <= SCROLL_EDGE_TOLERANCE_PX
}

/** What has focus in the row, a More trigger included, unless it is the active Link. */
const focusedBeside = (list: Element, link: Element) => {
  const focused = activeElement(ownerDocument(list)) as HTMLElement | null
  return focused !== list && contains(list, focused) && !contains(link, focused) ? focused : null
}

const hasLabel = (element: Element) =>
  Boolean(
    element.getAttribute('aria-label')?.trim() || element.getAttribute('aria-labelledby')?.trim(),
  )

const hasContentName = (element: Element) =>
  Boolean(element.textContent?.trim() || element.getAttribute('title')?.trim()) ||
  Array.from(element.querySelectorAll('[aria-label],[aria-labelledby],img[alt]')).some(
    (each) => hasLabel(each) || each.getAttribute('alt')?.trim(),
  )

function createRootApi(context: ApiContext): SectionNavApi {
  const { instance } = context
  const state = context.state as SectionNavView
  const options = context.options as SectionNavOptions
  const set = (key: keyof SectionNavView, value: unknown) => {
    if (state[key] !== value) context.set(key, value)
  }
  const publish = (geometry: TabIndicatorGeometry | null, resizing: boolean) => {
    const { indicator } = state
    if (isSameGeometry(indicator.geometry, geometry) && indicator.resizing === resizing) return
    set('indicator', { geometry, resizing })
  }
  return {
    attachRoot(root) {
      if (process.env.NODE_ENV === 'production') return () => {}
      const checks = new Timeout()
      // A tick later, when what mounts with the Root is in the page.
      const check = () =>
        checks.start(0, () => {
          const facts = { active: activeLinksOf(root).length, named: hasLabel(root) }
          for (const message of getSectionNavWarnings(facts)) warn(message)
        })
      watchers.add(check)
      check()
      return () => {
        watchers.delete(check)
        checks.clear()
      }
    },
    attachList(element) {
      const list = element as HTMLElement
      const win = ownerWindow(list) as Window & typeof globalThis
      const frame = new Frame()
      const observed = new Set<Element>()
      let isLive = true
      let isQueued = false
      let shown: HTMLElement | null = null
      let width = list.clientWidth
      let wasInView = false

      const readEdges = () => {
        const { scrollLeft, scrollWidth, clientWidth } = list
        const edges = isScrollableX(list)
          ? getSectionNavEdges({ scrollLeft, scrollWidth, clientWidth, rtl: isRtl(list) })
          : { start: false, end: false }
        set('overflowStart', edges.start)
        set('overflowEnd', edges.end)
      }

      let watchingDirection = false
      const update = () => {
        // A pending Suspense branch can bind the List before it has its final ancestors.
        if (!watchingDirection && list.isConnected) {
          watchingDirection = true
          let ancestor: Node = list
          while (ancestor !== (ancestor = getParentNode(ancestor))) {
            changes.observe(ancestor, { attributeFilter: ['dir', 'style', 'class'] })
          }
        }

        const link = activeLinksOf(list)[0]?.element ?? null
        const geometry = link && getMeasuredGeometry(link, list)
        const isChanged = link !== shown
        const isResized = list.clientWidth !== width
        const previous = state.indicator.geometry
        if (!geometry || !previous || isChanged) {
          frame.cancel()
          publish(geometry, false)
        } else if (!isSameGeometry(previous, geometry)) {
          publish(geometry, true)
          frame.request(() => publish(state.indicator.geometry, false))
        }

        if (geometry && link && options.scrollActiveIntoView && isScrollableX(list)) {
          const behavior = getSectionNavScrollBehavior({
            hadLink: shown !== null,
            changed: isChanged,
            resized: isResized,
            inView: wasInView,
          })
          if (behavior) {
            const target = (isResized && !isChanged && focusedBeside(list, link)) || link
            scrollIntoViewIfNeeded(list, target, directionOf(list), 'horizontal', behavior)
          }
        }
        shown = geometry ? link : null
        width = list.clientWidth
        wasInView = shown !== null && isInView(list, shown)
        readEdges()
      }

      const observer = win.ResizeObserver
        ? new win.ResizeObserver(() => instance.batch(update))
        : undefined
      const observe = () => {
        // Not the Indicator: placed in the observer's own callback, it would be reported too late.
        const entries = entriesOf(list).filter((entry) => !indicators.has(entry))
        const next = new Set<Element>([list, ...entries])
        for (const link of links) if (contains(list, link.element)) next.add(link.element)
        for (const each of Array.from(observed)) {
          if (next.has(each)) continue
          observed.delete(each)
          observer?.unobserve(each)
        }
        for (const each of next) {
          if (observed.has(each)) continue
          observed.add(each)
          observer?.observe(each)
        }
      }

      // A microtask later: between the two Links of one change none is active, and the slide would end.
      const schedule = () => {
        if (isQueued) return
        isQueued = true
        queueMicrotask(() => {
          isQueued = false
          if (!isLive || instance.destroyed) return
          observe()
          instance.batch(update)
        })
      }

      lists.set(instance, list)
      watchers.add(schedule)
      const changes = new win.MutationObserver(schedule)
      changes.observe(list, { childList: true, subtree: true, attributeFilter: ['dir'] })
      const stops = [
        instance.watch((tracker) => {
          // Read for the tracker: turned on, it scrolls to the Link at once.
          const view = instance.view(tracker).options as SectionNavOptions
          if (view.scrollActiveIntoView) wasInView = true
          schedule()
        }),
        watchScroll(list, () => {
          wasInView = shown !== null && isInView(list, shown)
          instance.batch(readEdges)
        }),
      ]
      return () => {
        isLive = false
        for (const stop of stops) stop()
        watchers.delete(schedule)
        changes.disconnect()
        observer?.disconnect()
        frame.cancel()
        if (lists.get(instance) === list) lists.delete(instance)
      }
    },
    attachIndicator(element) {
      indicators.add(element)
      const win = ownerWindow(element) as Window & typeof globalThis
      element.dispatchEvent(new win.Event(INDICATOR_BOUND_EVENT))
      return () => {
        indicators.delete(element)
      }
    },
    rootKeyDown(event, root) {
      if (!options.navigationKeys) return
      moveLinkRowFocus(event, root, () => entriesOf(lists.get(instance) ?? root).map(targetOf))
    },
  }
}

const indicatorOf = (state: SectionNavView) =>
  getSectionNavIndicatorRenderState(state.indicator.geometry)

/**
 * SectionNav as a primitive: the Root is the `nav` landmark, named by the app, the List its `ul` and
 * the Indicator an `li` with no role, placed over the active Link. While bound, the List measures the
 * active Link for the Indicator, tells the sides it overflows and keeps that Link in view when it
 * scrolls. The Items are `sectionNavItemPrimitive`, which the List finds in the DOM.
 */
export const sectionNavPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'section-nav',
  options: sectionNavOptions,
  state: () => ({
    indicator: { geometry: null, resizing: false } as SectionNavIndicatorView,
    overflowStart: false,
    overflowEnd: false,
  }),
  api: (context): SectionNavApi => createRootApi(context as never),
  slots: (slot) => ({
    root: slot({
      on: { keydown: (event, part) => part.api.rootKeyDown(event, part.el) },
      bind: (el, part) => part.api.attachRoot(el),
    }),
    list: slot({
      attrs: {
        'data-overflow-x-start': (state) => on(state.overflowStart),
        'data-overflow-x-end': (state) => on(state.overflowEnd),
      },
      bind: (el, part) => part.api.attachList(el),
      state: (state) => ({
        overflowXStart: state.overflowStart,
        overflowXEnd: state.overflowEnd,
      }),
    }),
    indicator: slot({
      props: {
        renderBeforeHydration: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to place the Indicator, and scroll the List to the active Link, from the server HTML\nbefore the page hydrates.',
        }),
      },
      attrs: {
        role: 'presentation',
        'aria-hidden': 'true',
        hidden: (state) => on(indicatorOf(state).hidden),
        'data-resizing': (state) => on(state.indicator.resizing),
        style: (state) => {
          const { style } = indicatorOf(state)
          return style
            ? Object.entries(style)
                .map(([name, length]) => `${name}:${length}`)
                .join(';')
            : undefined
        },
      },
      bind: (el, part) => part.api.attachIndicator(el),
      state: (state) => ({ resizing: state.indicator.resizing }),
    }),
  }),
})

export const sectionNavTags = {
  root: 'nav',
  list: 'ul',
  indicator: 'li',
} as const

export interface SectionNavItemApi {
  /** An Item's element, so the List tells it from what wraps it. */
  attachItem(element: Element): () => void
  /** A Link's element and its `active` prop; warns, a tick later, without `href` or a name. */
  attachLink(element: Element, part: PartContext): () => void
}

function createItemApi(context: {
  state: object
  set(key: string, value: unknown): void
}): SectionNavItemApi {
  const state = context.state as SectionNavItemView
  return {
    attachItem(element) {
      items.add(element)
      notify()
      return () => {
        items.delete(element)
        notify()
      }
    },
    attachLink(element, part) {
      const checks = new Timeout()
      const link: Link = { element: element as HTMLElement, active: false }
      links.add(link)
      const sync = () => {
        const active = Boolean(part.props.active)
        if (active !== state.active) context.set('active', active)
        if (active !== link.active) {
          link.active = active
          notify()
        }
        if (process.env.NODE_ENV === 'production') return
        checks.start(0, () => {
          const facts = {
            anchor: element.tagName === 'A',
            href: element.hasAttribute('href'),
            named: hasLabel(element) || hasContentName(element),
          }
          for (const message of getSectionNavLinkWarnings(facts)) warn(message)
        })
      }
      sync()
      notify()
      const stop = part.watchProps?.(sync)
      return () => {
        stop?.()
        checks.clear()
        links.delete(link)
        notify()
        if (state.active) context.set('active', false)
      }
    },
  }
}

const activeState = (state: SectionNavItemView) => ({ active: state.active })

/**
 * A SectionNav.Item as a primitive: the item (`li`) and its Link (`aria-current="page"` while
 * `active`, unless the app gives another value), both `data-active` with the Link.
 */
export const sectionNavItemPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'section-nav-item',
  state: () => ({ active: false }),
  api: (context): SectionNavItemApi => createItemApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: { 'data-active': (state) => on(state.active) },
      bind: (el, part) => part.api.attachItem(el),
      state: activeState,
    }),
    link: slot({
      props: {
        active: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the link is the current section: it gets `aria-current="page"`, the link and its Item get\n`data-active`, and the Indicator moves to it. An `aria-current` given to the link wins: `location`\nor `true` for a page below the section.',
        }),
        'aria-current': /* @__PURE__ */ opt.value<string | boolean>({ internal: true }),
      },
      attrs: {
        'aria-current': (_, __, props) => {
          const given = props['aria-current']
          if (given != null) return String(given)
          return props.active ? 'page' : undefined
        },
        'data-active': (_, __, props) => on(props.active),
      },
      bind: (el, part) => part.api.attachLink(el, part),
      state: (_, __, props) => ({ active: Boolean(props.active) }),
    }),
  }),
})

export const sectionNavItemTags = {
  root: 'li',
  link: 'a',
} as const

const ITEM_PART = sectionNavItemPrimitive
const ACTIVE = { 'data-active': 'Present when the Link is the current section.' }
const length = (description: string) => ({ description, type: 'length' })
const side = (name: string) =>
  length(`The distance from the ${name} of the List to the active Link.`)

const createSectionNavDocs = () => ({
  component: 'SectionNav',
  source: 'packages/ui-dom/src/section-nav.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'SectionNavRoot',
      description:
        'The navigation landmark of the sections. Name it with `aria-label` or `aria-labelledby`.\nRenders a `<nav>` element.',
      options: true,
    },
    List: {
      slot: 'list',
      export: 'SectionNavList',
      description:
        'The row of the Items. Give it `overflow-x: auto` to let it scroll, and a `position` for the\nIndicator.\nRenders a `<ul>` element.',
      attributes: {
        'data-overflow-x-start':
          'Present while the List scrolls and links are out of view on the start side.',
        'data-overflow-x-end':
          'Present while the List scrolls and links are out of view on the end side.',
      },
    },
    Item: {
      slot: 'root',
      primitive: ITEM_PART,
      export: 'SectionNavItem',
      description: 'One section, around its Link.\nRenders an `<li>` element.',
      attributes: ACTIVE,
    },
    Link: {
      slot: 'link',
      primitive: ITEM_PART,
      export: 'SectionNavLink',
      description:
        "The link to the section, named by its content, a counter included. Use `render` for a router's\nlink.\nRenders an `<a>` element.",
      attributes: ACTIVE,
    },
    Indicator: {
      slot: 'indicator',
      export: 'SectionNavIndicator',
      description:
        'A bar or a pill placed over the active Link, hidden from assistive technology. Put it last in the\nList and position it absolutely. It is `hidden` while no active Link is shown.\nRenders an `<li>` element.',
      attributes: {
        'data-resizing':
          'Present while a resize, not another active Link, moves it: turn its transition off.',
      },
      cssVariables: {
        [SECTION_NAV_INDICATOR_CSS_VARS.left]: side('left'),
        [SECTION_NAV_INDICATOR_CSS_VARS.right]: side('right'),
        [SECTION_NAV_INDICATOR_CSS_VARS.top]: side('top'),
        [SECTION_NAV_INDICATOR_CSS_VARS.bottom]: side('bottom'),
        [SECTION_NAV_INDICATOR_CSS_VARS.width]: length('The width of the active Link.'),
        [SECTION_NAV_INDICATOR_CSS_VARS.height]: length('The height of the active Link.'),
      },
    },
  },
})

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const sectionNavDocs = /* @__PURE__ */ createSectionNavDocs()

const section = (href: string, children: string[], active?: boolean) => ({
  part: 'Item',
  children: [{ part: 'Link', props: active ? { href, active } : { href }, children }],
})

export const sectionNavTree: PartTree = {
  component: 'SectionNav',
  root: {
    part: 'Root',
    options: true,
    props: { 'aria-label': 'Repository' },
    children: [
      {
        part: 'List',
        children: [
          section('#code', ['Code'], true),
          section('#issues', ['Issues 12']),
          section('#settings', ['Settings']),
          { part: 'Indicator', bind: { renderBeforeHydration: 'prehydrate' } },
        ],
      },
    ],
  },
}
