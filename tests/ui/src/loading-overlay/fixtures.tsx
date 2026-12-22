import * as React from 'react'
import * as LoadingOverlayModule from '@base-ui/react/loading-overlay'
import { Dialog } from '@base-ui/react/dialog'
import { afterEach, beforeEach, vi } from 'vitest'
import { screen } from '@mui/internal-test-utils'

/**
 * Shared by the Loading Overlay suite. The module is read through its namespace: an adapter without
 * the port gets the unported stub, which has no `LoadingOverlay`, and the suite skips (`ported`)
 * instead of failing to link.
 */
const namespace = LoadingOverlayModule as Record<string, any>

export const LoadingOverlay = namespace.LoadingOverlay
export const ported = LoadingOverlay != null

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryTestId = (id: string) => screen.queryByTestId(id)
export const root = (id = 'root') => byTestId(id)
export const content = (id = 'content') => byTestId(id)
export const overlay = (id = 'overlay') => queryTestId(id)
export const status = (id = 'root') => root(id).querySelector(':scope > [role="status"]')!
export const spoken = (id = 'root') => status(id).textContent!.trim()
/** Not rendered, or, for a custom element the page authors, hidden. */
export const gone = () => {
  const element = overlay()
  return element === null || (element.localName.includes('-') && element.hasAttribute('hidden'))
}
export const blocked = (id = 'content') => content(id).hasAttribute('inert')
export const street = () => byTestId('street') as HTMLInputElement
export const city = () => byTestId('city') as HTMLInputElement

/** The clock of the timers, the frames and `performance.now`, installed before the render. */
export function useOverlayClock() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'Date',
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
      ],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

/** An animation on `element` that ends when the test says so. */
export function animate(element: Element) {
  let end = () => {}
  const finished = new Promise<void>((resolve) => {
    end = resolve
  })
  ;(element as any).getAnimations = () => [{ finished }]
  return () => end()
}

export interface SceneProps {
  loading?: boolean
  rootProps?: Record<string, any>
  contentProps?: Record<string, any>
  overlayProps?: Record<string, any>
  streetRemoved?: boolean
}

export function Region({
  loading = false,
  rootProps = {},
  contentProps = {},
  overlayProps = {},
  streetRemoved = false,
}: SceneProps) {
  return (
    <LoadingOverlay.Root
      data-testid="root"
      loading={loading}
      style={{ position: 'relative', width: '300px' }}
      {...rootProps}
    >
      <LoadingOverlay.Content data-testid="content" {...contentProps}>
        {streetRemoved ? null : <input data-testid="street" aria-label="Street" />}
        <input data-testid="city" aria-label="City" />
        <button type="button">Save</button>
      </LoadingOverlay.Content>
      <LoadingOverlay.Overlay
        data-testid="overlay"
        style={{ position: 'absolute', inset: '0px' }}
        {...overlayProps}
      >
        Saving
        <button type="button" data-testid="cancel">
          Cancel
        </button>
      </LoadingOverlay.Overlay>
    </LoadingOverlay.Root>
  )
}

export function Scene(props: SceneProps) {
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <Region {...props} />
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export function Nested({ outer = false, inner = false }: { outer?: boolean; inner?: boolean }) {
  return (
    <LoadingOverlay.Root data-testid="outer-root" loading={outer}>
      <LoadingOverlay.Content data-testid="outer-content">
        <Region loading={inner} />
      </LoadingOverlay.Content>
      <LoadingOverlay.Overlay data-testid="outer-overlay">Loading page</LoadingOverlay.Overlay>
    </LoadingOverlay.Root>
  )
}

export function InDialog({ loading = false }: { loading?: boolean }) {
  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog" aria-label="Address">
          <Region loading={loading} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export interface Parts {
  content?: boolean
  overlay?: 'beside' | 'inside' | 'none'
}

export function Incomplete({ content: withContent = true, overlay: place = 'beside' }: Parts) {
  const veil = <LoadingOverlay.Overlay>Saving</LoadingOverlay.Overlay>
  return (
    <LoadingOverlay.Root data-testid="root" loading delay={0}>
      {withContent ? (
        <LoadingOverlay.Content data-testid="content">
          Addresses
          {place === 'inside' ? veil : null}
        </LoadingOverlay.Content>
      ) : (
        <div>Addresses</div>
      )}
      {place === 'beside' ? veil : null}
    </LoadingOverlay.Root>
  )
}

/** A region the server renders loading, and a button that toggles it once it runs. */
export function Toggled({ onBlockedChange }: { onBlockedChange?: (blocked: boolean) => void }) {
  const [loading, setLoading] = React.useState(true)
  return (
    <div>
      <button type="button" data-testid="toggle" onClick={() => setLoading((value) => !value)}>
        Toggle
      </button>
      <Region loading={loading} rootProps={{ onBlockedChange }} />
    </div>
  )
}
