import * as React from 'react'
import * as VisuallyHiddenModule from '@base-ui/react/visually-hidden'
import { screen } from '@mui/internal-test-utils'

/**
 * Shared by the Visually Hidden suite. Upstream has no public visually hidden component (its
 * `@hamur/ui-utils/visuallyHidden` objects are internal): decision 77
 * (`docs/design/log/visually-hidden.md`, rows 1 to 35) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `VisuallyHidden`, and the suite skips (`ported`) instead of failing to link.
 */
const namespace = VisuallyHiddenModule as Record<string, any>

export const VisuallyHidden = namespace.VisuallyHidden
export const ported = VisuallyHidden != null
export const visuallyHiddenStyle = namespace.visuallyHiddenStyle
export const visuallyHiddenCssText = namespace.visuallyHiddenCssText

/** Row 5, in its order. */
export const DECLARATIONS = [
  'clip-path: inset(50%)',
  'overflow: hidden',
  'white-space: nowrap',
  'border: 0',
  'padding: 0',
  'width: 1px',
  'height: 1px',
  'margin: -1px',
  'position: absolute',
]

export const EXPECTED_STYLE = {
  clipPath: 'inset(50%)',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  border: 0,
  padding: 0,
  width: '1px',
  height: '1px',
  margin: '-1px',
  position: 'absolute',
}

/** Not hidden by the part: row 5 has no offsets and no `clip`. */
export const ABSENT = ['top', 'right', 'bottom', 'left', 'inset', 'clip']

/** The text the engine serializes for `declarations`, so that engines that expand shorthands agree. */
export function serialize(declarations: string, overrides: Record<string, string> = {}) {
  const probe = document.createElement('div')
  probe.style.cssText = declarations
  for (const [name, value] of Object.entries(overrides)) {
    probe.style.setProperty(name, value)
  }
  return probe.style.cssText
}

export const EXPECTED_TEXT = serialize(`${DECLARATIONS.join('; ')};`)

export const hidden = () => screen.getByTestId('hidden')
export const byTestId = (id: string) => screen.getByTestId(id)

export function Hidden(props: Record<string, any>) {
  return <VisuallyHidden data-testid="hidden" {...props} />
}

export function IconButton() {
  return (
    <button type="button">
      <svg aria-hidden="true" width="16" height="16" focusable="false">
        <circle cx="8" cy="8" r="6" />
      </svg>
      <VisuallyHidden>Settings</VisuallyHidden>
    </button>
  )
}

export function MoreLink() {
  return (
    <a href="/posts/cats">
      Read more<VisuallyHidden>{' about cats'}</VisuallyHidden>
    </a>
  )
}

export function Labelled() {
  return (
    <div>
      <label htmlFor="query">
        <VisuallyHidden>Search the docs</VisuallyHidden>
      </label>
      <input id="query" />
    </div>
  )
}

export function Wrapped() {
  return (
    <label>
      <VisuallyHidden>Email address</VisuallyHidden>
      <input type="email" />
    </label>
  )
}

/** A block of visible text with the part after it, and the same block without the part. */
export function Pair() {
  const box = { display: 'inline-block', font: '16px sans-serif' } as const
  return (
    <div>
      <span data-testid="plain" style={box}>
        Visible text
      </span>
      <br />
      <span data-testid="with" style={box}>
        Visible text
        <VisuallyHidden data-testid="hidden">with hidden words that would be long</VisuallyHidden>
      </span>
    </div>
  )
}

/** The part just after a zero-width marker, in a line of text. */
export function Placed({ dir }: { dir: 'ltr' | 'rtl' }) {
  return (
    <div dir={dir} style={{ width: 300, font: '16px sans-serif', padding: 20 }}>
      Some words
      <span data-testid="marker" style={{ display: 'inline-block', width: 0, height: 0 }} />
      <VisuallyHidden data-testid="hidden">hidden words</VisuallyHidden>
      and more words
    </div>
  )
}

export const SIZE = 100

/**
 * A 100 by 100 scroll container, positioned (row 15), holding a spacer, a line as wide as the
 * container and, at its end, the part: the upstream utility's overflow cases.
 */
export function Scroller({
  scrollerDirection,
  contentDirection,
  positioned = true,
}: {
  scrollerDirection: 'ltr' | 'rtl'
  contentDirection: 'ltr' | 'rtl'
  positioned?: boolean
}) {
  return (
    <div
      data-testid="scroller"
      dir={scrollerDirection}
      style={{
        width: SIZE,
        height: SIZE,
        overflow: 'auto',
        position: positioned ? 'relative' : 'static',
      }}
    >
      <div data-testid="content" dir={contentDirection}>
        <div style={{ height: 280 }} />
        <span style={{ display: 'inline-block', width: '100%', height: 20 }} />
        <VisuallyHidden data-testid="hidden">hidden words</VisuallyHidden>
      </div>
    </div>
  )
}

export function Tall({ children }: { children: React.ReactNode }) {
  return <div style={{ paddingTop: 2000, height: 5000 }}>{children}</div>
}

export function Row() {
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <VisuallyHidden data-testid="hidden">
        <button type="button" data-testid="inside">
          Skip
        </button>
      </VisuallyHidden>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}
