import * as React from 'react'
import { afterEach, beforeEach } from 'vitest'
import { SectionNav } from '@base-ui/react/section-nav'
import * as OverflowListModule from '@base-ui/react/overflow-list'
import * as PopoverModule from '@base-ui/react/popover'
import * as CspModule from '@base-ui/react/csp-provider'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { frames, settle } from '../neutral/timing'

/**
 * Shared by the SectionNav suite. Upstream has no section navigation: the suite is the spec.
 *
 * Elements are found by `data-testid`: `root`, `list`, `indicator`, then `item-` and `link-` followed
 * by a section's id; in the More composition also `more-item`, `more` and `popup`.
 */

const named = (module: object, name: string) => (module as Record<string, any>)[name]
const OverflowList = named(OverflowListModule, 'OverflowList')
const Popover = named(PopoverModule, 'Popover')
const CSPProvider = named(CspModule, 'CSPProvider')

export const FEW = ['code', 'issues', 'settings']
export const MANY = [
  'code',
  'issues',
  'pulls',
  'actions',
  'projects',
  'wiki',
  'security',
  'settings',
]

const NAMES: Record<string, string> = {
  code: 'Code',
  issues: 'Issues',
  pulls: 'Pull requests',
  actions: 'Actions',
  projects: 'Projects',
  wiki: 'Wiki',
  security: 'Security',
  settings: 'Settings',
}

const CSS = `
  [data-testid="root"] { display: block; }
  [data-testid="list"] { display: flex; margin: 0; padding: 0; list-style: none; font: 16px/20px monospace; }
  [data-testid^="item-"], [data-testid="more-item"] { display: block; flex: none; }
  [data-testid^="link-"] { display: block; padding: 0 10px; white-space: nowrap; }
  [data-testid="indicator"] { display: block; position: absolute; height: 2px; bottom: 0; left: var(--active-link-left); width: var(--active-link-width); }
  [data-testid="list"] > [hidden], [data-testid="indicator"][hidden] { display: none; }
`

/** The layout every case reads; call it in the suite's `describe`. */
export function useStyles() {
  let style: HTMLStyleElement
  beforeEach(() => {
    style = document.createElement('style')
    style.textContent = CSS
    document.head.appendChild(style)
  })
  afterEach(() => {
    style.remove()
    window.scrollTo(0, 0)
  })
}

export interface NavProps {
  sections?: string[]
  /** The id of the current section; a list of ids makes several Links `active`. */
  active?: string | string[] | null
  /** Text appended to a section's Link, as a counter. */
  counts?: Record<string, string>
  /** The List scrolls sideways. */
  strip?: boolean
  /** The List has `position: relative`. */
  placed?: boolean
  width?: number
  indicator?: boolean
  /** An entry with a button and no Link, before the Indicator. */
  trigger?: boolean
  /** The Links have no content. */
  empty?: boolean
  rootProps?: Record<string, any>
  listProps?: Record<string, any>
  itemProps?: Record<string, any>
  linkProps?: Record<string, any>
  indicatorProps?: Record<string, any>
}

const activeList = (active: string | string[] | null) =>
  Array.isArray(active) ? active : active ? [active] : []

const listStyle = (strip: boolean, placed: boolean) => ({
  ...(strip ? { overflowX: 'auto' as const } : {}),
  ...(placed ? { position: 'relative' as const } : {}),
})

/** A named Root, a List of Links and the Indicator. */
export function Nav(props: NavProps) {
  const {
    sections = FEW,
    active = 'code',
    counts = {},
    strip = false,
    placed = true,
    width = 600,
    indicator = true,
    trigger = false,
  } = props
  return (
    <SectionNav.Root
      data-testid="root"
      aria-label="Repository"
      style={{ width: `${width}px` }}
      {...props.rootProps}
    >
      <SectionNav.List data-testid="list" style={listStyle(strip, placed)} {...props.listProps}>
        {sections.map((id) => (
          <SectionNav.Item key={id} data-testid={`item-${id}`} {...props.itemProps}>
            <SectionNav.Link
              data-testid={`link-${id}`}
              href={`#${id}`}
              active={activeList(active).includes(id)}
              {...props.linkProps}
            >
              {props.empty ? null : `${NAMES[id]}${counts[id] ?? ''}`}
            </SectionNav.Link>
          </SectionNav.Item>
        ))}
        {trigger ? (
          <li data-testid="more-item">
            <button type="button" data-testid="more">
              More
            </button>
          </li>
        ) : null}
        {indicator ? (
          <SectionNav.Indicator data-testid="indicator" {...props.indicatorProps} />
        ) : null}
      </SectionNav.List>
    </SectionNav.Root>
  )
}

export interface MoreProps {
  sections?: string[]
  active?: string | null
  /** Whether the current section is pinned. */
  pin?: boolean
  width?: number
  maxVisibleItems?: number
  renderBeforeHydration?: boolean
}

// Fixed widths, so that how many sections fit does not depend on the browser's font.
const FIXED = {
  width: '80px',
  boxSizing: 'border-box' as const,
  overflow: 'hidden' as const,
}
const TRIGGER = { width: '40px', boxSizing: 'border-box' as const, padding: 0 }

/** The More composition: an Overflow List on the List and the Items, a Popover of the hidden links. */
export function More(props: MoreProps) {
  const {
    sections = MANY,
    active = 'code',
    pin = true,
    width = 600,
    maxVisibleItems,
    renderBeforeHydration,
  } = props
  return (
    <SectionNav.Root data-testid="root" aria-label="Repository" style={{ width: `${width}px` }}>
      <OverflowList.Root
        maxVisibleItems={maxVisibleItems}
        renderBeforeHydration={renderBeforeHydration}
        render={<SectionNav.List data-testid="list" style={{ position: 'relative' }} />}
      >
        {sections.map((id) => (
          <OverflowList.Item
            key={id}
            value={id}
            pinned={pin && active === id}
            data-testid={`item-${id}`}
            render={<SectionNav.Item />}
          >
            <SectionNav.Link
              data-testid={`link-${id}`}
              href={`#${id}`}
              active={active === id}
              style={FIXED}
            >
              {NAMES[id]}
            </SectionNav.Link>
          </OverflowList.Item>
        ))}
        <OverflowList.Indicator data-testid="more-item" render={<li />}>
          {(state: { label: string }) => (
            <Popover.Root>
              <Popover.Trigger data-testid="more" aria-label={state.label} style={TRIGGER}>
                More
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="popup">
                    <ul>
                      <OverflowList.HiddenItems>
                        {(entry: { value: string }) => (
                          <li key={entry.value}>
                            <a href={`#${entry.value}`}>{NAMES[entry.value]}</a>
                          </li>
                        )}
                      </OverflowList.HiddenItems>
                    </ul>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          )}
        </OverflowList.Indicator>
        <SectionNav.Indicator
          data-testid="indicator"
          renderBeforeHydration={renderBeforeHydration}
        />
      </OverflowList.Root>
    </SectionNav.Root>
  )
}

export const isWeb = globalThis.customElements?.get('hamur-section-nav') != null

/** Web components have no `render`: the Overflow List stands between the List and its Items. */
export function NestedMore(props: MoreProps) {
  const { sections = MANY, active = 'code', width = 600 } = props
  return (
    <SectionNav.Root data-testid="root" aria-label="Repository" style={{ width: `${width}px` }}>
      <SectionNav.List data-testid="list" style={{ display: 'flex', position: 'relative' }}>
        <OverflowList.Root
          style={{ display: 'flex', flex: '1 1 0', minWidth: 0, overflow: 'hidden' }}
        >
          {sections.map((id) => (
            <OverflowList.Item
              key={id}
              value={id}
              pinned={active === id}
              data-testid={`item-${id}`}
              style={{ display: 'block', flex: 'none' }}
            >
              <SectionNav.Item>
                <SectionNav.Link
                  data-testid={`link-${id}`}
                  href={`#${id}`}
                  active={active === id}
                  style={FIXED}
                >
                  {NAMES[id]}
                </SectionNav.Link>
              </SectionNav.Item>
            </OverflowList.Item>
          ))}
          <OverflowList.Indicator
            data-testid="more-item"
            style={{ display: 'block', flex: 'none' }}
          >
            <button type="button" data-testid="more" style={TRIGGER}>
              More
            </button>
          </OverflowList.Indicator>
        </OverflowList.Root>
        <SectionNav.Indicator data-testid="indicator" />
      </SectionNav.List>
    </SectionNav.Root>
  )
}

export function Provided(props: NavProps & { nonce: string }) {
  const { nonce, ...nav } = props
  return (
    <CSPProvider nonce={nonce}>
      <Nav {...nav} />
    </CSPProvider>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = () => byTestId('root')
export const list = () => byTestId('list')
export const indicator = () => byTestId('indicator')
export const item = (id: string) => byTestId(`item-${id}`)
export const link = (id: string) => byTestId(`link-${id}`)

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

/** A `keydown` on the element; resolves to whether it was left unprevented. */
export async function press(element: Element, key: string, init: Record<string, unknown> = {}) {
  return (await fireEvent.keyDown(element, { key, ...init })) as boolean
}

/** The names of the `aria-*` attributes and `role` an element has. */
export function ariaAttributes(element: Element) {
  return element.getAttributeNames().filter((name) => name === 'role' || name.startsWith('aria-'))
}

/** Lets the measuring microtask, the observers, the scroll and the renderer's flush finish. */
export async function layout() {
  await settle()
  await frames(3)
  await settle()
}

export function expectOver(bar: HTMLElement, target: HTMLElement, expect: (value: unknown) => any) {
  const own = bar.getBoundingClientRect()
  const other = target.getBoundingClientRect()
  expect(bar.hidden).toBe(false)
  expect(other.width).toBeGreaterThan(0)
  expect(Math.abs(own.width - other.width)).toBeLessThan(1)
  expect(Math.abs(own.left - other.left)).toBeLessThan(1)
}

export function isInView(scroller: HTMLElement, target: HTMLElement) {
  const outer = scroller.getBoundingClientRect()
  const inner = target.getBoundingClientRect()
  return inner.left >= outer.left - 1 && inner.right <= outer.right + 1
}

export const edges = () => [
  list().hasAttribute('data-overflow-x-start'),
  list().hasAttribute('data-overflow-x-end'),
]

/** Records an attribute-derived value of the element after each batch of attribute writes. */
export function record<Value>(element: Element, read: () => Value) {
  const seen: Value[] = []
  const observer = new MutationObserver(() => seen.push(read()))
  observer.observe(element, { attributes: true })
  return { seen, stop: () => observer.disconnect() }
}
