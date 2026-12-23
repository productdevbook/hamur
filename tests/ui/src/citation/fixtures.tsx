import * as React from 'react'
import { vi } from 'vitest'
import * as CitationModule from '@base-ui/react/citation'
import { Dialog } from '@base-ui/react/dialog'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * Shared by the Citation suite. The module is read through its namespace: an adapter without the
 * port gets the unported stub, which has no `Citation`, and the suite skips (`ported`).
 *
 * `Scene` renders a button "Before", a paragraph with a Trigger of one source (`one`), a Trigger of
 * three (`many`) and any markers the test adds, a button "After", the popup with a page per source
 * and the list with a back link per entry.
 */
const namespace = CitationModule as Record<string, any>

export const Citation = namespace.Citation
export const ported = Citation != null

export interface Source {
  id: string
  title: string
}

export const SOURCES: Source[] = [
  { id: 'alpha', title: 'Alpha report' },
  { id: 'beta', title: 'Beta survey' },
  { id: 'gamma', title: 'Gamma notes' },
]

export interface SceneProps {
  rootProps?: Record<string, any>
  oneProps?: Record<string, any>
  manyProps?: Record<string, any>
  popupProps?: Record<string, any>
  listLinkProps?: Record<string, any>
  /** Rendered in the paragraph after the two Triggers. */
  markers?: React.ReactNode
  backLinks?: (source: Source) => React.ReactNode
  sources?: Source[]
  name?: string
}

export function Cited(props: SceneProps) {
  const { sources = SOURCES, name = '' } = props
  return (
    <Citation.Root sources={sources} {...props.rootProps}>
      <p>
        Claim. <Citation.Trigger data-testid={`${name}one`} sources="alpha" {...props.oneProps} />{' '}
        Another.{' '}
        <Citation.Trigger
          data-testid={`${name}many`}
          sources={['gamma', 'alpha', 'beta']}
          {...props.manyProps}
        />{' '}
        {props.markers}
      </p>
      <button type="button" data-testid={`${name}after`}>
        After
      </button>
      <Citation.Portal>
        <Citation.Positioner data-testid={`${name}positioner`}>
          <Citation.Popup data-testid={`${name}popup`} {...props.popupProps}>
            <Citation.Title data-testid={`${name}title`} />
            <Citation.Previous data-testid={`${name}previous`}>Prev</Citation.Previous>
            <Citation.Next data-testid={`${name}next`}>Next</Citation.Next>
            <Citation.Status data-testid={`${name}status`} />
            {sources.map((source) => (
              <Citation.Page
                key={source.id}
                source={source.id}
                data-testid={`${name}page-${source.id}`}
              >
                {source.title}
              </Citation.Page>
            ))}
            <Citation.ListLink data-testid={`${name}list-link`} {...props.listLinkProps} />
            <Citation.Close data-testid={`${name}close`}>Close</Citation.Close>
          </Citation.Popup>
        </Citation.Positioner>
      </Citation.Portal>
      <Citation.List data-testid={`${name}list`}>
        {sources.map((source) => (
          <Citation.ListItem
            key={source.id}
            source={source.id}
            data-testid={`${name}entry-${source.id}`}
          >
            {source.title}
            {props.backLinks ? (
              props.backLinks(source)
            ) : (
              <Citation.BackLink data-testid={`${name}back-${source.id}`} />
            )}
          </Citation.ListItem>
        ))}
      </Citation.List>
    </Citation.Root>
  )
}

export function Scene(props: SceneProps) {
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <Cited {...props} />
    </div>
  )
}

export interface Controls {
  /** Set while the fixture renders. */
  setSources?: (sources: Source[]) => void
  setMany?: (shown: boolean) => void
}

/** A stream: the sources and the markers change after the first render. */
export function Streaming(props: { controls: Controls; initial: Source[]; rootProps?: object }) {
  const { controls } = props
  const [sources, setSources] = React.useState(props.initial)
  const [many, setMany] = React.useState(true)
  controls.setSources = setSources
  controls.setMany = setMany
  return (
    <Citation.Root sources={sources} {...props.rootProps}>
      <p>
        <Citation.Trigger data-testid="one" sources="alpha" />
        <Citation.Trigger data-testid="late" sources="beta" />
        {many ? <Citation.Trigger data-testid="many" sources={['alpha', 'beta']} /> : null}
        <Citation.NoteRef data-testid="note" source="beta" />
      </p>
      <Citation.Portal>
        <Citation.Positioner>
          <Citation.Popup data-testid="popup">
            <Citation.Title data-testid="title" />
          </Citation.Popup>
        </Citation.Positioner>
      </Citation.Portal>
    </Citation.Root>
  )
}

export function InDialog() {
  return (
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog" aria-label="Report">
          <Cited />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryTestId = (id: string) => screen.queryByTestId(id)

export async function press(user: { click(element: Element): Promise<void> }, id: string) {
  await user.click(byTestId(id))
}

export async function waitForOpen(id = 'popup') {
  await waitFor(() => {
    expect(queryTestId(id)).not.toBe(null)
  })
}

export async function waitForClosed(id = 'popup') {
  await waitFor(() => {
    expect(queryTestId(id)).toBe(null)
  })
}

export async function hover(element: HTMLElement) {
  await act(async () => {
    fireEvent.pointerEnter(element, { pointerType: 'mouse' })
    fireEvent.mouseEnter(element)
    fireEvent.mouseMove(element)
  })
}

/** A click with its default held, so a plain link does not move the test page. */
export async function clickLink(element: Element, init: MouseEventInit = {}) {
  const followed = { value: false }
  const hold = (event: Event) => {
    followed.value = !event.defaultPrevented
    event.preventDefault()
  }
  window.addEventListener('click', hold)
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ...init }),
    )
  })
  window.removeEventListener('click', hold)
  return followed.value
}

export function trackWarnings() {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  return () => warn.mock.calls.map((call) => String(call[0]))
}
