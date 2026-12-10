import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Collapsible } from '../src/collapsible'

const frame = async () => {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  flush()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const trigger = (container: Element) => byId(container, 'trigger')!
const panel = (container: Element) => byId(container, 'panel')
const press = (element: Element) => {
  ;(element as HTMLElement).click()
  flush()
}
const className = (state: Collapsible.Root.State) => (state.open ? 'is-open' : 'is-closed')
const style = (state: Collapsible.Root.State) => ({ opacity: state.disabled ? 0.5 : 1 })

function Disclosure(props: Collapsible.Root.Props & { panelProps?: Collapsible.Panel.Props }) {
  return (
    <Collapsible.Root {...props}>
      <Collapsible.Trigger data-testid="trigger">Toggle</Collapsible.Trigger>
      <Collapsible.Panel data-testid="panel" {...props.panelProps}>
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
    const { container } = render(() => <Disclosure onOpenChange={onOpenChange} />)
    flush()
    expect(panel(container)).toBe(null)
    expect(trigger(container).getAttribute('aria-expanded')).toBe('false')
    expect(trigger(container).hasAttribute('aria-controls')).toBe(false)
    press(trigger(container))
    expect(calls[0][0]).toBe(true)
    expect(calls[0][1]).toBe('trigger-press')
    expect(calls[0][2]?.type).toBe('click')
    expect(trigger(container).getAttribute('aria-expanded')).toBe('true')
    expect(trigger(container).getAttribute('aria-controls')).toBe(panel(container)!.id)
    expect(trigger(container).hasAttribute('data-panel-open')).toBe(true)
    press(trigger(container))
    await frame()
    await frame()
    expect(calls.map((call) => call[0])).toEqual([true, false])
    expect(panel(container)).toBe(null)

    const canceling = render(() => <Disclosure onOpenChange={(_, details) => details.cancel()} />)
    flush()
    press(trigger(canceling.container))
    expect(trigger(canceling.container).getAttribute('aria-expanded')).toBe('false')
    expect(panel(canceling.container)).toBe(null)
  })

  it('follows a controlled `open` and starts from `defaultOpen`', () => {
    const onOpenChange = vi.fn()
    const [open, setOpen] = createSignal(false)
    const { container } = render(() => <Disclosure open={open()} onOpenChange={onOpenChange} />)
    flush()
    press(trigger(container))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(panel(container)).toBe(null)
    setOpen(true)
    flush()
    expect(panel(container)!.hasAttribute('data-open')).toBe(true)
    const initial = render(() => <Disclosure defaultOpen />)
    flush()
    expect(panel(initial.container)!.textContent).toBe('Contents')
    expect(trigger(initial.container).getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps a closed panel hidden in the DOM with `keepMounted`', async () => {
    const { container } = render(() => <Disclosure panelProps={{ keepMounted: true }} />)
    flush()
    expect(panel(container)!.hidden).toBe(true)
    expect(panel(container)!.hasAttribute('data-closed')).toBe(true)
    expect(trigger(container).getAttribute('aria-controls')).toBe(null)
    press(trigger(container))
    expect(panel(container)!.hidden).toBe(false)
    press(trigger(container))
    await frame()
    await frame()
    expect(panel(container)!.hidden).toBe(true)
  })

  it('hides until found, and opens on `beforematch` with the `none` reason', () => {
    const onOpenChange = vi.fn()
    const { container } = render(() => (
      <Disclosure onOpenChange={onOpenChange} panelProps={{ hiddenUntilFound: true }} />
    ))
    flush()
    expect(panel(container)!.getAttribute('hidden')).toBe('until-found')
    panel(container)!.dispatchEvent(new Event('beforematch'))
    flush()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('none')
    expect(panel(container)!.hasAttribute('hidden')).toBe(false)
    expect(panel(container)!.hasAttribute('data-open')).toBe(true)
  })

  it('marks the enter and the exit, and unmounts once the exit ends', async () => {
    const { container } = render(() => <Disclosure />)
    flush()
    press(trigger(container))
    expect(trigger(container).hasAttribute('data-starting-style')).toBe(true)
    await frame()
    await frame()
    expect(trigger(container).hasAttribute('data-starting-style')).toBe(false)
    expect(panel(container)!.hasAttribute('data-open')).toBe(true)
    press(trigger(container))
    expect(trigger(container).hasAttribute('data-panel-open')).toBe(false)
    await frame()
    await frame()
    expect(panel(container)).toBe(null)
    expect(trigger(container).hasAttribute('data-ending-style')).toBe(false)
  })

  it('writes the size variables on the panel, and stops the open keyframes of an initially open one', () => {
    const { container } = render(() => (
      <Disclosure defaultOpen panelProps={{ style: { 'animation-name': 'slide' } }} />
    ))
    flush()
    const inline = panel(container)!.style
    expect(inline.getPropertyValue('--collapsible-panel-height')).not.toBe('')
    expect(inline.getPropertyValue('--collapsible-panel-width')).not.toBe('')
    expect(inline.animationName).toBe('none')
  })

  it.each([
    { name: 'the Root', root: { disabled: true }, trigger: {} },
    { name: 'the Trigger', root: {}, trigger: { disabled: true } },
  ])('ignores presses when $name is disabled', (row) => {
    const onOpenChange = vi.fn()
    const { container } = render(() => (
      <Collapsible.Root {...row.root} onOpenChange={onOpenChange}>
        <Collapsible.Trigger data-testid="trigger" {...row.trigger} />
        <Collapsible.Panel data-testid="panel" />
      </Collapsible.Root>
    ))
    flush()
    expect(trigger(container).hasAttribute('data-disabled')).toBe(true)
    expect(trigger(container).hasAttribute('disabled')).toBe(true)
    press(trigger(container))
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(trigger(container).getAttribute('aria-expanded')).toBe('false')
  })

  it('renders a non-native trigger as a focusable button that opens on Enter', () => {
    const { container } = render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger
          data-testid="trigger"
          nativeButton={false}
          render={(props) => <span {...props} />}
        />
        <Collapsible.Panel data-testid="panel" />
      </Collapsible.Root>
    ))
    flush()
    const element = trigger(container)
    expect(element.tagName).toBe('SPAN')
    expect(element.getAttribute('role')).toBe('button')
    expect(element.getAttribute('tabindex')).toBe('0')
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    flush()
    expect(element.getAttribute('aria-expanded')).toBe('true')
  })

  it('passes the state to `render`, `className` and `style` functions of each part', () => {
    const { container } = render(() => (
      <Collapsible.Root defaultOpen disabled data-testid="root" className={className} style={style}>
        <Collapsible.Trigger
          data-testid="trigger"
          className={className}
          render={(props, state) => <button {...props} data-status={state.transitionStatus} />}
        />
        <Collapsible.Panel data-testid="panel" className={className} style={style} />
      </Collapsible.Root>
    ))
    flush()
    for (const id of ['root', 'trigger', 'panel']) {
      expect(byId(container, id)!.className).toBe('is-open')
    }
    expect(byId(container, 'root')!.style.opacity).toBe('0.5')
    expect(panel(container)!.style.opacity).toBe('0.5')
    expect(trigger(container).getAttribute('data-status')).toBe('idle')
  })

  it('takes callback and array refs on each part, and an author panel id over the generated one', () => {
    const root = vi.fn()
    const first = vi.fn()
    const second = vi.fn()
    const callback = vi.fn()
    const { container } = render(() => (
      <Collapsible.Root defaultOpen ref={root}>
        <Collapsible.Trigger ref={[first, second]} data-testid="trigger" />
        <Collapsible.Panel ref={callback} id="mine" data-testid="panel" />
      </Collapsible.Root>
    ))
    flush()
    expect(root.mock.calls[0][0]).toBeInstanceOf(HTMLElement)
    expect(first).toHaveBeenCalledWith(trigger(container))
    expect(second).toHaveBeenCalledWith(trigger(container))
    expect(callback).toHaveBeenCalledWith(panel(container))
    expect(panel(container)!.id).toBe('mine')
    expect(trigger(container).getAttribute('aria-controls')).toBe('mine')
  })

  it('gives an empty panel id the generated one', () => {
    const { container } = render(() => <Disclosure defaultOpen panelProps={{ id: '' }} />)
    flush()
    expect(panel(container)!.id).not.toBe('')
    expect(trigger(container).getAttribute('aria-controls')).toBe(panel(container)!.id)
  })

  it('throws outside a Root', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Collapsible.Trigger />)).toThrow(/CollapsibleRootContext is missing/)
    spy.mockRestore()
  })
})
