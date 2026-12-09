import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Collapsible } from '../src/collapsible'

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

const frame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const trigger = (container: Element) => byId(container, 'trigger')!
const panel = (container: Element) => byId(container, 'panel')
const press = (element: Element) => act(async () => (element as HTMLElement).click())
const style = (state: Collapsible.Root.State) => ({ opacity: state.disabled ? 0.5 : 1 })

function Disclosure({
  panelProps,
  ...props
}: Collapsible.Root.Props & { panelProps?: Collapsible.Panel.Props }) {
  return (
    <Collapsible.Root {...props}>
      <Collapsible.Trigger data-testid="trigger">Toggle</Collapsible.Trigger>
      <Collapsible.Panel data-testid="panel" {...panelProps}>
        Contents
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}

describe('Collapsible: the idioms of the Collapsible before the primitive', () => {
  it('opens and closes on a press, reporting the press and its event, and a cancel keeps it', async () => {
    const calls: [boolean, string, Event | undefined][] = []
    const onOpenChange = vi.fn((open: boolean, details: Collapsible.Root.ChangeEventDetails) =>
      calls.push([open, details.reason, details.event]),
    )
    const { container } = await render(<Disclosure onOpenChange={onOpenChange} />)
    expect(panel(container)).toBe(null)
    expect(trigger(container).getAttribute('aria-expanded')).toBe('false')
    expect(trigger(container).hasAttribute('aria-controls')).toBe(false)
    await press(trigger(container))
    expect(calls[0][0]).toBe(true)
    expect(calls[0][1]).toBe('trigger-press')
    expect(calls[0][2]?.type).toBe('click')
    expect(trigger(container).getAttribute('aria-expanded')).toBe('true')
    expect(trigger(container).getAttribute('aria-controls')).toBe(panel(container)!.id)
    expect(trigger(container).hasAttribute('data-panel-open')).toBe(true)
    await press(trigger(container))
    await frame()
    await frame()
    expect(calls.map((call) => call[0])).toEqual([true, false])
    expect(panel(container)).toBe(null)

    const canceling = await render(<Disclosure onOpenChange={(_, details) => details.cancel()} />)
    await press(trigger(canceling.container))
    expect(trigger(canceling.container).getAttribute('aria-expanded')).toBe('false')
    expect(panel(canceling.container)).toBe(null)
  })

  it('follows a controlled `open` and starts from `defaultOpen`', async () => {
    const onOpenChange = vi.fn()
    const { container, rerender } = await render(
      <Disclosure open={false} onOpenChange={onOpenChange} />,
    )
    await press(trigger(container))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(panel(container)).toBe(null)
    await rerender(<Disclosure open onOpenChange={onOpenChange} />)
    expect(panel(container)!.hasAttribute('data-open')).toBe(true)
    const initial = await render(<Disclosure defaultOpen />)
    expect(panel(initial.container)!.textContent).toBe('Contents')
    expect(trigger(initial.container).getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps a closed panel hidden in the DOM with `keepMounted`', async () => {
    const { container } = await render(<Disclosure panelProps={{ keepMounted: true }} />)
    expect(panel(container)!.hidden).toBe(true)
    expect(panel(container)!.hasAttribute('data-closed')).toBe(true)
    expect(trigger(container).getAttribute('aria-controls')).toBe(null)
    await press(trigger(container))
    expect(panel(container)!.hidden).toBe(false)
    await press(trigger(container))
    await frame()
    await frame()
    expect(panel(container)!.hidden).toBe(true)
  })

  it('hides until found, and opens on `beforematch` with the `none` reason', async () => {
    const onOpenChange = vi.fn()
    const { container } = await render(
      <Disclosure onOpenChange={onOpenChange} panelProps={{ hiddenUntilFound: true }} />,
    )
    expect(panel(container)!.getAttribute('hidden')).toBe('until-found')
    await act(async () => {
      panel(container)!.dispatchEvent(new Event('beforematch'))
    })
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('none')
    expect(panel(container)!.hasAttribute('hidden')).toBe(false)
    expect(panel(container)!.hasAttribute('data-open')).toBe(true)
  })

  it('marks the enter and the exit, and unmounts once the exit ends', async () => {
    const { container } = await render(<Disclosure />)
    await press(trigger(container))
    expect(trigger(container).hasAttribute('data-starting-style')).toBe(true)
    await frame()
    await frame()
    expect(trigger(container).hasAttribute('data-starting-style')).toBe(false)
    expect(panel(container)!.hasAttribute('data-open')).toBe(true)
    await press(trigger(container))
    expect(trigger(container).hasAttribute('data-panel-open')).toBe(false)
    await frame()
    await frame()
    expect(panel(container)).toBe(null)
    expect(trigger(container).hasAttribute('data-ending-style')).toBe(false)
  })

  it('writes the size variables on the panel, and stops the open keyframes of an initially open one', async () => {
    const { container } = await render(
      <Disclosure defaultOpen panelProps={{ style: { animationName: 'slide' } }} />,
    )
    const inline = panel(container)!.style
    expect(inline.getPropertyValue('--collapsible-panel-height')).not.toBe('')
    expect(inline.getPropertyValue('--collapsible-panel-width')).not.toBe('')
    expect(inline.animationName).toBe('none')
  })

  it.each([
    { name: 'the Root', root: { disabled: true }, trigger: {} },
    { name: 'the Trigger', root: {}, trigger: { disabled: true } },
  ])('ignores presses when $name is disabled', async (row) => {
    const onOpenChange = vi.fn()
    const { container } = await render(
      <Collapsible.Root {...row.root} onOpenChange={onOpenChange}>
        <Collapsible.Trigger data-testid="trigger" {...row.trigger} />
        <Collapsible.Panel data-testid="panel" />
      </Collapsible.Root>,
    )
    expect(trigger(container).hasAttribute('data-disabled')).toBe(true)
    expect(trigger(container).hasAttribute('disabled')).toBe(true)
    await press(trigger(container))
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(trigger(container).getAttribute('aria-expanded')).toBe('false')
  })

  it('renders a non-native trigger as a focusable button that opens on Enter', async () => {
    const { container } = await render(
      <Collapsible.Root>
        <Collapsible.Trigger data-testid="trigger" nativeButton={false} render={<span />} />
        <Collapsible.Panel data-testid="panel" />
      </Collapsible.Root>,
    )
    const element = trigger(container)
    expect(element.tagName).toBe('SPAN')
    expect(element.getAttribute('role')).toBe('button')
    expect(element.getAttribute('tabindex')).toBe('0')
    await act(async () => {
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(element.getAttribute('aria-expanded')).toBe('true')
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const seen: unknown[] = []
    const className = (state: Collapsible.Root.State) => {
      seen.push(state)
      return state.open ? 'is-open' : 'is-closed'
    }
    const { container } = await render(
      <Collapsible.Root defaultOpen disabled data-testid="root" className={className} style={style}>
        <Collapsible.Trigger
          data-testid="trigger"
          className={className}
          render={(props, state) => <button {...props} data-status={state.transitionStatus} />}
        />
        <Collapsible.Panel data-testid="panel" className={className} style={style} />
      </Collapsible.Root>,
    )
    for (const part of ['root', 'trigger', 'panel']) {
      expect(byId(container, part)!.className).toBe('is-open')
    }
    expect(byId(container, 'root')!.style.opacity).toBe('0.5')
    expect(panel(container)!.style.opacity).toBe('0.5')
    expect(trigger(container).getAttribute('data-status')).toBe('idle')
    expect(seen).toContainEqual({ open: true, disabled: true, transitionStatus: 'idle' })
  })

  it('sets object and callback refs on each part', async () => {
    const root = React.createRef<HTMLDivElement>()
    const panelRef = React.createRef<HTMLDivElement>()
    const called: (HTMLElement | null)[] = []
    await render(
      <Collapsible.Root ref={root} defaultOpen>
        <Collapsible.Trigger ref={(el: HTMLElement | null) => called.push(el)} />
        <Collapsible.Panel ref={panelRef} />
      </Collapsible.Root>,
    )
    expect(root.current?.tagName).toBe('DIV')
    expect(called[0]?.tagName).toBe('BUTTON')
    expect(panelRef.current?.tagName).toBe('DIV')
  })

  it('renders on the server, and hydrates with no warning and the panel named', async () => {
    const element = <Disclosure defaultOpen panelProps={{ keepMounted: true }} />
    const html = renderToString(element)
    expect(html).toContain('aria-expanded="true"')
    expect(html).toContain('--collapsible-panel-height:auto')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    expect(trigger(container).getAttribute('aria-controls')).toBe(panel(container)!.id)
    act(() => root!.unmount())
    container.remove()
  })
})
