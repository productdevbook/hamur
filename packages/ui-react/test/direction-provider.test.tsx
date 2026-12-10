import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CSPProvider } from '../src/csp-provider'
import { DirectionProvider, useDirection } from '../src/direction-provider'
import type { TextDirection } from '../src/direction-provider'
import { useCSPContext } from '../src/internals/csp-context/CSPContext'
import { useDirectionContext } from '../src/internals/direction-context/DirectionContext'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

async function hydrate(element: React.ReactElement) {
  const container = document.createElement('div')
  container.innerHTML = renderToString(element)
  const html = container.innerHTML
  document.body.append(container)
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  let root: ReturnType<typeof hydrateRoot> | undefined
  await act(async () => {
    root = hydrateRoot(container, element)
  })
  const logged = [...error.mock.calls, ...warn.mock.calls]
  error.mockRestore()
  warn.mockRestore()
  cleanups.push(() => {
    act(() => root!.unmount())
    container.remove()
  })
  return { html, logged, container }
}

function DirectionProbe() {
  const context = useDirectionContext()
  return (
    <span data-testid="direction" data-provided={context ? 'yes' : 'no'}>
      {useDirection()}
    </span>
  )
}

// Rendered once by its parent: only the provider's notification renders it again.
const MemoProbe = React.memo(DirectionProbe)

function CSPProbe() {
  const { nonce, disableStyleElements } = useCSPContext()
  return <span data-testid="csp">{`${nonce ?? '-'} ${String(disableStyleElements)}`}</span>
}
const MemoCSPProbe = React.memo(CSPProbe)

function IdProbe() {
  return <i id={React.useId()} />
}

const directionTree = (direction: TextDirection) => (
  <DirectionProvider direction={direction}>
    <MemoProbe />
  </DirectionProvider>
)

const cspTree = (nonce?: string, disableStyleElements?: boolean) => (
  <CSPProvider nonce={nonce} disableStyleElements={disableStyleElements}>
    <MemoCSPProbe />
  </CSPProvider>
)

const text = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`)!.textContent

describe('DirectionProvider: the idioms of the provider before the primitive', () => {
  it('reads ltr outside a provider and reports no provider', async () => {
    const { container } = await render(<DirectionProbe />)
    expect(text(container, 'direction')).toBe('ltr')
    expect(container.querySelector('[data-provided]')!.getAttribute('data-provided')).toBe('no')
  })

  it.each([
    { name: 'rtl', direction: 'rtl' as const, expected: 'rtl' },
    { name: 'ltr', direction: 'ltr' as const, expected: 'ltr' },
    { name: 'no direction', direction: undefined, expected: 'ltr' },
  ])('provides $name to its descendants', async ({ direction, expected }) => {
    const { container } = await render(
      <DirectionProvider direction={direction}>
        <DirectionProbe />
      </DirectionProvider>,
    )
    expect(text(container, 'direction')).toBe(expected)
    expect(container.querySelector('[data-provided]')!.getAttribute('data-provided')).toBe('yes')
  })

  it('renders no element of its own', async () => {
    const { container } = await render(
      <DirectionProvider direction="rtl">
        <b>child</b>
      </DirectionProvider>,
    )
    expect(container.innerHTML).toBe('<b>child</b>')
  })

  it('renders a memoized descendant again when its direction changes', async () => {
    const { container, rerender } = await render(directionTree('rtl'))
    expect(text(container, 'direction')).toBe('rtl')
    await rerender(directionTree('ltr'))
    expect(text(container, 'direction')).toBe('ltr')
    await rerender(directionTree('rtl'))
    expect(text(container, 'direction')).toBe('rtl')
  })

  it('replaces an outer provider, a missing direction reading ltr', async () => {
    const { container } = await render(
      <DirectionProvider direction="rtl">
        <DirectionProvider>
          <DirectionProbe />
        </DirectionProvider>
      </DirectionProvider>,
    )
    expect(text(container, 'direction')).toBe('ltr')
  })

  it('leaves the ids of its descendants as they are without it', () => {
    const bare = renderToString(
      <div>
        <IdProbe />
      </div>,
    )
    const provided = renderToString(
      <div>
        <DirectionProvider direction="rtl">
          <CSPProvider nonce="n">
            <IdProbe />
          </CSPProvider>
        </DirectionProvider>
      </div>,
    )
    expect(provided).toBe(bare)
  })

  it('renders the direction on the server and hydrates without a warning', async () => {
    const { html, logged } = await hydrate(
      <DirectionProvider direction="rtl">
        <DirectionProbe />
      </DirectionProvider>,
    )
    expect(html).toBe('<span data-testid="direction" data-provided="yes">rtl</span>')
    expect(logged).toEqual([])
  })

  it('keeps its direction through StrictMode', async () => {
    const { container } = await render(
      <React.StrictMode>
        <DirectionProvider direction="rtl">
          <MemoProbe />
        </DirectionProvider>
      </React.StrictMode>,
    )
    expect(text(container, 'direction')).toBe('rtl')
  })
})

describe('CSPProvider: the idioms of the provider before the primitive', () => {
  it('reads no nonce and style elements enabled outside a provider', async () => {
    const { container } = await render(<CSPProbe />)
    expect(text(container, 'csp')).toBe('- false')
  })

  it('provides its nonce and disableStyleElements, and a memoized descendant follows them', async () => {
    const { container, rerender } = await render(cspTree('a'))
    expect(text(container, 'csp')).toBe('a false')
    await rerender(cspTree('b', true))
    expect(text(container, 'csp')).toBe('b true')
    await rerender(cspTree(undefined, false))
    expect(text(container, 'csp')).toBe('- false')
  })

  it('replaces an outer provider as a whole', async () => {
    const { container } = await render(
      <CSPProvider nonce="outer" disableStyleElements>
        <CSPProvider>
          <CSPProbe />
        </CSPProvider>
      </CSPProvider>,
    )
    expect(text(container, 'csp')).toBe('- false')
  })

  it('renders the nonce on the server and hydrates without a warning', async () => {
    const { html, logged } = await hydrate(
      <CSPProvider nonce="n" disableStyleElements>
        <CSPProbe />
      </CSPProvider>,
    )
    expect(html).toBe('<span data-testid="csp">n true</span>')
    expect(logged).toEqual([])
  })
})
