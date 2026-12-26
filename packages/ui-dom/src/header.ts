import {
  HEADER_DEFAULTS,
  HEADER_EXPANDED_HEIGHT,
  HEADER_ROW_ERROR,
  HEADER_ROW_SHIFT,
  HEADER_SCROLL_POLICIES,
  HEADER_STATIC_HEIGHT,
  REASONS,
  STICKY_AVAILABLE_HEIGHT,
  STICKY_OFFSET,
  createChangeEventDetails,
  createScrollDirectionState,
  getHeaderLayout,
  getHeaderPolicies,
  getHeaderWarnings,
  isHeaderRowCompact,
  reduceScrollDirection,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  HeaderPosition,
  HeaderScrollPolicy,
  ScrollDirectionState,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { error } from '@hamur/ui-utils/error'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { getLayers } from './popups/layers'
import type { PopupLayer } from './popups/layers'
import { Timeout } from './popups/timeout'
import { readScroll } from './scroll-direction'
import { stickyDocs } from './sticky'
import type { StickyStuckChangeDetails } from './sticky'
import { addStickyLayer } from './sticky-layers'

export type HeaderStuckChangeDetails = StickyStuckChangeDetails
export type HeaderRowHiddenChangeDetails = ChangeEventDetails<
  typeof REASONS.scroll | typeof REASONS.focusIn | typeof REASONS.none
>
export type HeaderRowCompactChangeDetails = ChangeEventDetails<
  typeof REASONS.scroll | typeof REASONS.none
>

const headerOptions = /* @__PURE__ */ defineOptions({
  scrollPadding: /* @__PURE__ */ opt.boolean({
    default: HEADER_DEFAULTS.scrollPadding,
    doc: 'Whether the scroll container gets `scroll-padding` for the header, hidden Rows included, so focus\nand anchors are not left under it. `false` leaves it to the app.',
  }),
  onStuckChange: /* @__PURE__ */ opt.callback<
    (stuck: boolean, eventDetails: HeaderStuckChangeDetails) => void
  >({ doc: 'Event handler called when the header starts or stops holding the top edge.' }),
})

const headerRowOptions = /* @__PURE__ */ defineOptions({
  scrollPolicy: /* @__PURE__ */ opt.enum(HEADER_SCROLL_POLICIES, {
    default: HEADER_DEFAULTS.scrollPolicy,
    doc: 'What the Row does while the page scrolls: `sticky` stays, `static` scrolls away with the page (the\nleading Rows only), `hide` moves out on the way down and comes back on the way up, and `compact`\nstays and gets `data-compact` once the page scrolled past it.',
  }),
  onHiddenChange: /* @__PURE__ */ opt.callback<
    (hidden: boolean, eventDetails: HeaderRowHiddenChangeDetails) => void
  >({ doc: 'Event handler called when a `hide` Row moves out or comes back.' }),
  onCompactChange: /* @__PURE__ */ opt.callback<
    (compact: boolean, eventDetails: HeaderRowCompactChangeDetails) => void
  >({ doc: 'Event handler called when a `compact` Row becomes compact or expands.' }),
})

export type HeaderOptions = ResolvedOptions<typeof headerOptions>
export type HeaderRowOptions = ResolvedOptions<typeof headerRowOptions>

export interface HeaderView {
  readonly stuck: boolean
  /** Each `null` until it is measured: a server renders no variable. */
  readonly offset: number | null
  readonly availableHeight: number | null
  readonly staticHeight: number | null
  /** `null` also while no Row is compact. */
  readonly expandedHeight: number | null
}

export interface HeaderRowView {
  readonly hidden: boolean
  readonly compact: boolean
  /** The px it is moved up by. */
  readonly shift: number
}

export interface HeaderApi {
  attach(element: Element): () => void
}

interface Change {
  reason: HeaderRowHiddenChangeDetails['reason']
  event?: Event | undefined
}

interface Row {
  readonly element: HTMLElement
  readonly policy: HeaderScrollPolicy
  readonly compact: boolean
  apply(view: HeaderRowView, change: Change): void
}

interface Root {
  readonly element: HTMLElement
  refresh(): void
}

interface ApiContext {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
}

const NONE: Change = { reason: REASONS.none }
/** The ms without a scroll after which the scroll of a jump has ended. */
const JUMP_END = 150
/** The ms a tap has for its click, which a browser can hold back to wait for a double tap. */
const TAP_END = 500
const SECTIONS = 'article,aside,main,nav,section'
// The trigger of a Sidebar's drawer has no mark but these, and is no trigger of its layer.
const OPEN_TRIGGER = '[data-popup-open],[aria-haspopup][aria-expanded="true"]'
const CURRENT_PAGE = '[aria-current="page"]'

const rows = new Set<Row>()
const roots = new Set<Root>()

const on = (flag: unknown) => (flag ? '' : undefined)
const px = (value: number) => `${Math.round(value * 100) / 100}px`

const inOrder = (a: Row, b: Row) =>
  // eslint-disable-next-line no-bitwise
  a.element.compareDocumentPosition(b.element) & 4 ? -1 : 1

function getPosition(element: Element): HeaderPosition {
  const { position } = ownerWindow(element).getComputedStyle(element)
  return position === 'sticky' || position === 'fixed' ? position : null
}

/** What `min-height` needs to give the element the border-box height `height`. */
function getMinHeight(element: Element, height: number) {
  const style = ownerWindow(element).getComputedStyle(element)
  if (style.boxSizing === 'border-box') return height
  const { paddingTop, paddingBottom, borderTopWidth, borderBottomWidth } = style
  return [paddingTop, paddingBottom, borderTopWidth, borderBottomWidth].reduce(
    (left, each) => left - (parseFloat(each) || 0),
    height,
  )
}

const isTransitioning = (element: Element) =>
  element
    .getAnimations?.({ subtree: true })
    .some((each) => (each as CSSTransition).transitionProperty !== undefined) ?? false

function hasOpenPopover(element: Element) {
  try {
    return element.querySelector(':popover-open') !== null
  } catch {
    // A browser without popovers does not know the selector.
    return false
  }
}

/** Whether focus or an open popup is in the header, a popup in a portal included. */
function isHeld(element: Element) {
  const doc = ownerDocument(element)
  if (contains(element, activeElement(doc))) return true
  const isOurs = (layer: PopupLayer | undefined): boolean =>
    layer !== undefined && (contains(element, layer.trigger()) || isOurs(layer.parent))
  return (
    getLayers(doc).some(isOurs) ||
    element.querySelector(OPEN_TRIGGER) !== null ||
    hasOpenPopover(element)
  )
}

const isMisplaced = (element: Element) =>
  element.parentElement !== null && closest(element.parentElement, SECTIONS) !== null

const isBanner = (element: Element) => {
  const role = element.getAttribute('role')
  return role === 'banner' || (role === null && element.localName === 'header')
}

const countBanners = (doc: Document) =>
  Array.from(doc.querySelectorAll('header,[role="banner"]')).filter(
    (each) => isBanner(each) && (each.hasAttribute('role') || !isMisplaced(each)),
  ).length

function createHeaderApi(context: ApiContext): HeaderApi {
  const { instance } = context
  const state = context.state as HeaderView
  const options = context.options as HeaderOptions
  const set = (key: keyof HeaderView, value: unknown) => {
    if (state[key] !== value) context.set(key, value)
  }
  return {
    attach(node) {
      const element = node as HTMLElement
      const doc = ownerDocument(element)
      const win = ownerWindow(element) as Window & typeof globalThis
      const checks = new Timeout()
      const jump = new Timeout()
      const released = new Timeout()
      const left = new Timeout()
      const heights = new WeakMap<Element, number>()
      const written = new Map<string, string>()
      let own: Row[] = []
      let isStale = true
      let scroll: ScrollDirectionState | null = null
      let current = element.querySelector(CURRENT_PAGE)
      /** The px of the Root that no Row fills. */
      let around = 0
      let isPressed = false
      /** Whether the static Rows stay, for the focus or the open popup in one of them. */
      let isStaticHeld = false
      let focused: Change | null = null

      // On the element too: a renderer may write the state after the paint.
      const write = (name: string, value: number | null) => {
        const next = value === null ? '' : px(value)
        if ((written.get(name) ?? '') === next) return false
        written.set(name, next)
        if (next) element.style.setProperty(name, next)
        else element.style.removeProperty(name)
        return true
      }

      const measureRow = (row: Row) => {
        const now = row.element.getBoundingClientRect().height
        const held = heights.get(row.element) ?? now
        const isSmaller =
          row.compact ||
          // Until a renderer has taken the attribute off, and while the Row grows back.
          row.element.hasAttribute('data-compact') ||
          (held > now && isTransitioning(row.element))
        const height = isSmaller ? held : now
        heights.set(row.element, height)
        return { height, current: now }
      }

      const sync = (change: Change, isShown = false) => {
        const position = getPosition(element)
        const policies = getHeaderPolicies(
          own.map((row) => row.policy),
          position,
        )
        const sizes = own.map((row, index) => ({ policy: policies[index], ...measureRow(row) }))
        const { staticHeight, size, difference } = getHeaderLayout(sizes, false)
        const leaving = isStaticHeld ? 0 : staticHeight
        if (write(HEADER_STATIC_HEIGHT, leaving)) {
          set('staticHeight', leaving)
          // The inset moved, and with it where the Root pins: read again once it is measured.
          layer.refreshSoon()
          return
        }

        const { scrollTop, maxScroll } = readScroll(layer.scroller)
        const start = (layer.getPinStart() ?? 0) + staticHeight - leaving
        const distance = scrollTop - start
        const input = { distance, max: maxScroll - start, size, showAtEnd: false }
        if (!policies.includes('hide')) scroll = null
        else if (!scroll || isShown || isHeld(element)) scroll = createScrollDirectionState(input)
        else scroll = reduceScrollDirection(scroll, input)

        const hidden = scroll?.hidden ?? false
        const { hiddenHeight, shifts } = getHeaderLayout(sizes, hidden)
        const compact = own.map(
          (row, index) =>
            policies[index] === 'compact' &&
            isHeaderRowCompact(row.compact, distance, sizes[index].height),
        )
        const total = staticHeight + size
        const isSmaller = difference > 0 || compact.includes(true)
        if (!isSmaller) write(HEADER_EXPANDED_HEIGHT, null)
        if (difference <= 0 && !written.get(HEADER_EXPANDED_HEIGHT)) {
          around = element.getBoundingClientRect().height - total
        }
        const expanded = around + total
        const expandedHeight = isSmaller ? getMinHeight(element, expanded) : null
        // Before a Row gets smaller, so the page never does.
        write(HEADER_EXPANDED_HEIGHT, expandedHeight)
        const { height } = element.getBoundingClientRect()
        set('expandedHeight', expandedHeight)
        own.forEach((row, index) =>
          row.apply(
            {
              hidden: hidden && policies[index] === 'hide',
              compact: compact[index],
              shift: shifts[index],
            },
            change,
          ),
        )
        layer.update({ reduced: hiddenHeight + Math.max(0, difference - (expanded - height)) })
      }
      const startJump = () => jump.start(JUMP_END, () => {})
      const show = (change: Change) => {
        if (scroll?.hidden) instance.batch(() => sync(change, true))
      }
      const holdStatic = () => {
        // Not during a press, which would lose its click to a Row that moves.
        if (isPressed) return
        const next = own.some((row) => row.policy === 'static' && isHeld(row.element))
        if (next === isStaticHeld) return
        isStaticHeld = next
        layer.refreshSoon()
      }

      const release = () => {
        if (!isPressed) return
        isPressed = false
        // After the click, which a Row that moves under the pointer would lose.
        released.start(0, () => {
          if (focused && contains(element, activeElement(doc))) show(focused)
          focused = null
          holdStatic()
        })
      }

      const observer = win.ResizeObserver
        ? new win.ResizeObserver(() => instance.batch(() => sync(NONE)))
        : undefined

      const collect = () => {
        isStale = false
        for (const row of own) observer?.unobserve(row.element)
        own = Array.from(rows).filter((row) => contains(element, row.element))
        own.sort(inOrder)
        for (const row of own) observer?.observe(row.element)
        if (process.env.NODE_ENV === 'production') return
        // A tick later, when what mounts with the Root is in the page.
        checks.start(0, () => {
          const facts = {
            policies: own.map((row) => row.policy),
            position: getPosition(element),
            misplaced: isBanner(element) && isMisplaced(element),
            banners: isBanner(element) ? countBanners(doc) : 0,
          }
          for (const message of getHeaderWarnings(facts)) warn(message)
        })
      }

      const layer = addStickyLayer(
        element,
        { side: 'top', scrollPadding: options.scrollPadding },
        (facts, { reason, event }) => {
          instance.batch(() => {
            set('offset', facts.offset)
            set('availableHeight', facts.availableHeight)
            if (facts.stuck !== state.stuck) {
              set('stuck', facts.stuck)
              options.onStuckChange?.(facts.stuck, createChangeEventDetails(reason, event, element))
            }
            if (isStale) collect()
            holdStatic()
            const isScroll = reason === REASONS.scroll
            const isJump = jump.isStarted()
            if (isJump && isScroll) startJump()
            sync({ reason: isScroll ? REASONS.scroll : REASONS.none, event }, isJump)
          })
        },
      )

      const root: Root = {
        element,
        refresh() {
          isStale = true
          layer.refreshSoon()
        },
      }
      roots.add(root)

      const changes = new win.MutationObserver(() => {
        // Rows that swap places keep their instances, so none of them tells.
        if (own.some((row, index) => index > 0 && inOrder(own[index - 1], row) > 0)) root.refresh()
        const next = element.querySelector(CURRENT_PAGE)
        if (next && next !== current) {
          startJump()
          show(NONE)
        }
        current = next
      })
      changes.observe(element, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['aria-current'],
      })

      const stops = [
        instance.watch((tracker) => {
          const { scrollPadding } = instance.view(tracker).options as HeaderOptions
          layer.update({ scrollPadding })
        }),
        addEventListener(element, 'pointerdown', () => {
          isPressed = true
          released.clear()
        }),
        addEventListener(
          win,
          'pointerup',
          ({ pointerType }) => {
            // The focus and the click of a tap come after it, in a later task.
            const isTap = pointerType === 'touch' || pointerType === 'pen'
            if (isPressed && isTap) released.start(TAP_END, release)
            else release()
          },
          true,
        ),
        ...(['pointercancel', 'click'] as const).map((type) =>
          addEventListener(win, type, release, true),
        ),
        addEventListener(element, 'focusin', (event) => {
          focused = { reason: REASONS.focusIn, event }
          if (!isPressed) show(focused)
          holdStatic()
        }),
        // A tick later, when the next element has the focus.
        addEventListener(element, 'focusout', () => left.start(0, holdStatic)),
        addEventListener(element, 'transitionend', () => instance.batch(() => sync(NONE))),
        // The scroll of the jump comes after it, and would hide the Rows again.
        addEventListener(win, 'hashchange', (event) => {
          startJump()
          show({ reason: REASONS.none, event })
        }),
      ]
      return () => {
        roots.delete(root)
        for (const stop of stops) stop()
        changes.disconnect()
        observer?.disconnect()
        checks.clear()
        jump.clear()
        released.clear()
        left.clear()
        layer.dispose()
        for (const name of written.keys()) element.style.removeProperty(name)
      }
    },
  }
}

const styleOf = ({ offset, availableHeight, staticHeight, expandedHeight }: HeaderView) => {
  const variables = [
    [STICKY_OFFSET, offset],
    [STICKY_AVAILABLE_HEIGHT, availableHeight],
    [HEADER_STATIC_HEIGHT, staticHeight],
    [HEADER_EXPANDED_HEIGHT, expandedHeight],
  ] as const
  const style = variables.flatMap(([name, value]) =>
    value === null ? [] : `${name}: ${px(value)};`,
  )
  return style.length ? style.join(' ') : undefined
}

/**
 * Header as a primitive: the banner, one Sticky layer at the top of its scroll container, whose CSS
 * pins it. It follows the scroll for its Rows (`headerRowPrimitive`), which it finds in the DOM.
 */
export const headerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'header',
  options: headerOptions,
  state: () => ({
    stuck: false,
    offset: null as number | null,
    availableHeight: null as number | null,
    staticHeight: null as number | null,
    expandedHeight: null as number | null,
  }),
  api: (context): HeaderApi => createHeaderApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-stuck': (state) => on(state.stuck),
        style: (state) => styleOf(state),
      },
      bind: (el, part) => part.api.attach(el),
      state: (state) => ({ stuck: state.stuck }),
    }),
  }),
})

export const headerTags = { root: 'header' } as const

function createHeaderRowApi(context: ApiContext): HeaderApi {
  const { instance } = context
  const state = context.state as HeaderRowView
  const options = context.options as HeaderRowOptions
  return {
    attach(node) {
      const element = node as HTMLElement
      const row: Row = {
        element,
        get policy() {
          return options.scrollPolicy
        },
        get compact() {
          return state.compact
        },
        apply({ hidden, compact, shift }, { reason, event }) {
          instance.batch(() => {
            if (shift !== state.shift) context.set('shift', shift)
            if (hidden !== state.hidden) {
              context.set('hidden', hidden)
              options.onHiddenChange?.(hidden, createChangeEventDetails(reason, event, element))
            }
            if (compact !== state.compact) {
              context.set('compact', compact)
              const cause = reason === REASONS.scroll ? reason : REASONS.none
              options.onCompactChange?.(compact, createChangeEventDetails(cause, event, element))
            }
          })
        },
      }
      // Every Root: some renderers have detached a Row before its cleanup, so none contains it.
      const refresh = () => {
        for (const root of roots) root.refresh()
      }
      rows.add(row)
      const stop = instance.watch((tracker) => {
        // Read for the tracker: another policy lays the Rows out again.
        void (instance.view(tracker).options as HeaderRowOptions).scrollPolicy
        refresh()
      })
      const checks = new Timeout()
      if (process.env.NODE_ENV !== 'production') {
        checks.start(0, () => {
          const isInside = Array.from(roots).some((root) => contains(root.element, element))
          if (!isInside) error(HEADER_ROW_ERROR)
        })
      }
      return () => {
        stop()
        checks.clear()
        rows.delete(row)
        refresh()
      }
    },
  }
}

/** One band of a Header: it holds its `scrollPolicy` and shows what the Root decided. */
export const headerRowPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'header-row',
  options: headerRowOptions,
  state: () => ({ hidden: false, compact: false, shift: 0 }),
  api: (context): HeaderApi => createHeaderRowApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-scroll-policy': (_, options) => options.scrollPolicy,
        'data-hidden': (state) => on(state.hidden),
        'data-shifted': (state) => on(state.shift > 0),
        'data-compact': (state) => on(state.compact),
        style: (state) =>
          state.shift > 0 ? `${HEADER_ROW_SHIFT}: ${px(state.shift)};` : undefined,
      },
      bind: (el, part) => part.api.attach(el),
      state: (state, options) => ({
        scrollPolicy: options.scrollPolicy,
        hidden: state.hidden,
        compact: state.compact,
      }),
    }),
  }),
})

export const headerRowTags = { root: 'div' } as const

const length = (description: string) => ({ description, type: 'length' })

const createHeaderDocs = () => ({
  component: 'Header',
  source: 'packages/ui-dom/src/header.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'HeaderRoot',
      description:
        'The banner of the page, pinned to the top by its CSS and stacked with the other sticky layers.\nRenders a `<header>` element.',
      options: true,
      attributes: {
        'data-stuck': 'Present while the header is shifted from its place to hold the top edge.',
      },
      cssVariables: {
        [HEADER_STATIC_HEIGHT]: length(
          'The height of the leading `static` Rows, `0px` while one of them holds focus or an open popup.\nSubtract it from `top` to let them scroll away.',
        ),
        [HEADER_EXPANDED_HEIGHT]: length(
          "The header's height with every Row expanded, set while a Row is compact. As the\n`min-block-size` it keeps the page from moving.",
        ),
        ...stickyDocs.parts.Sticky.cssVariables,
      },
    },
    Row: {
      slot: 'root',
      primitive: headerRowPrimitive,
      export: 'HeaderRow',
      description:
        'One band of the header, with its own answer to scrolling. A hidden Row stays in the tab order and\ncomes back when focus enters the header.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-scroll-policy': 'The `scrollPolicy`: `sticky`, `static`, `hide` or `compact`.',
        'data-hidden': 'Present while a `hide` Row is moved out.',
        'data-shifted':
          'Present while the Row is moved up: a hidden Row, or a visible one after a hidden one.',
        'data-compact': 'Present while a `compact` Row is compact.',
      },
      cssVariables: {
        [HEADER_ROW_SHIFT]: length(
          'How far up to move the Row: the hidden heights of it and the earlier Rows.',
        ),
      },
    },
  },
})

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const headerDocs = /* @__PURE__ */ createHeaderDocs()

export const headerTree: PartTree = {
  component: 'Header',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Row', props: { scrollPolicy: 'static' }, children: ['Free shipping'] },
      { part: 'Row', children: ['Shop'] },
      { part: 'Row', props: { scrollPolicy: 'hide' }, children: ['Departments'] },
    ],
  },
}
