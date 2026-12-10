import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Accordion } from '../src/accordion'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const triggers = (container: Element) => [...container.querySelectorAll<HTMLElement>('button')]
const panels = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[role="region"]'),
]

const three = (
  rootProps: Record<string, unknown> = {},
  panelProps: Record<string, unknown> = {},
) => (
  <Accordion.Root {...rootProps}>
    <Accordion.Item value="a">
      <Accordion.Header>
        <Accordion.Trigger>A</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel {...panelProps}>PA</Accordion.Panel>
    </Accordion.Item>
    <Accordion.Item value="b">
      <Accordion.Header>
        <Accordion.Trigger>B</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel {...panelProps}>PB</Accordion.Panel>
    </Accordion.Item>
  </Accordion.Root>
)

describe('Accordion idioms', () => {
  it('opens and closes a panel with its trigger, with ARIA state and attributes', async () => {
    const { container } = render(() => three())
    await settle()
    const [a] = triggers(container)
    expect(a.getAttribute('aria-expanded')).toBe('false')
    expect(panels(container).length).toBe(0)
    a.click()
    await settle()
    expect(a.getAttribute('aria-expanded')).toBe('true')
    expect(a.hasAttribute('data-panel-open')).toBe(true)
    const [panel] = panels(container)
    expect(panel.textContent).toBe('PA')
    expect(a.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.getAttribute('aria-labelledby')).toBe(a.id)
    expect(panel.hasAttribute('data-open')).toBe(true)
    expect(container.querySelector('h3')?.hasAttribute('data-open')).toBe(true)
    expect(container.querySelector('[data-index="0"]')).not.toBeNull()
    a.click()
    await settle()
    expect(a.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes the other item unless multiple, and reports the value with its details', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => three({ onValueChange }))
    await settle()
    const [a, b] = triggers(container)
    a.click()
    await settle()
    b.click()
    await settle()
    expect(a.getAttribute('aria-expanded')).toBe('false')
    expect(b.getAttribute('aria-expanded')).toBe('true')
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toEqual(['b'])
    expect(details.reason).toBe('trigger-press')
    expect(details.event).toBeInstanceOf(Event)

    const multiple = render(() => three({ multiple: true }))
    await settle()
    const [ma, mb] = triggers(multiple.container)
    ma.click()
    await settle()
    mb.click()
    await settle()
    expect(ma.getAttribute('aria-expanded')).toBe('true')
    expect(mb.getAttribute('aria-expanded')).toBe('true')
  })

  it('follows a controlled value, and keeps it when the change is canceled', async () => {
    const [value, setValue] = createSignal<string[]>(['a'])
    const { container } = render(() => (
      <Accordion.Root value={value()}>
        <Accordion.Item value="a">
          <Accordion.Trigger>A</Accordion.Trigger>
          <Accordion.Panel>PA</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="b">
          <Accordion.Trigger>B</Accordion.Trigger>
          <Accordion.Panel>PB</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    await settle()
    const [a, b] = triggers(container)
    expect(a.getAttribute('aria-expanded')).toBe('true')
    b.click()
    await settle()
    expect(b.getAttribute('aria-expanded')).toBe('false')
    setValue(['b'])
    await settle()
    expect(b.getAttribute('aria-expanded')).toBe('true')
    expect(a.getAttribute('aria-expanded')).toBe('false')

    const canceled = render(() =>
      three({ defaultValue: [], onValueChange: (_: unknown, d: any) => d.cancel() }),
    )
    await settle()
    const [c] = triggers(canceled.container)
    c.click()
    await settle()
    expect(c.getAttribute('aria-expanded')).toBe('false')
  })

  it('runs the item onOpenChange, and cancels the item change', async () => {
    const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
    const { container } = render(() => (
      <Accordion.Root>
        <Accordion.Item value="a" onOpenChange={onOpenChange}>
          <Accordion.Trigger>A</Accordion.Trigger>
          <Accordion.Panel>PA</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    await settle()
    const [a] = triggers(container)
    a.click()
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.lastCall![0]).toBe(true)
    expect(a.getAttribute('aria-expanded')).toBe('false')
  })

  it('disables the root and an item, ignoring presses and writing data-disabled', async () => {
    const { container } = render(() => (
      <>
        <Accordion.Root disabled>
          <Accordion.Item value="a">
            <Accordion.Trigger>A</Accordion.Trigger>
            <Accordion.Panel>PA</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
        <Accordion.Root>
          <Accordion.Item value="b" disabled>
            <Accordion.Trigger>B</Accordion.Trigger>
            <Accordion.Panel>PB</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      </>
    ))
    await settle()
    const [a, b] = triggers(container)
    expect(container.firstElementChild?.hasAttribute('data-disabled')).toBe(true)
    expect(a.hasAttribute('data-disabled')).toBe(true)
    a.click()
    b.click()
    await settle()
    expect(a.getAttribute('aria-expanded')).toBe('false')
    expect(b.getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps a closed panel mounted with keepMounted, and hidden until found', async () => {
    const kept = render(() => three({ keepMounted: true }))
    await settle()
    expect(panels(kept.container).length).toBe(2)
    expect(panels(kept.container)[0].hasAttribute('hidden')).toBe(true)
    const found = render(() => three({ hiddenUntilFound: true }))
    await settle()
    expect(panels(found.container)[0].getAttribute('hidden')).toBe('until-found')
  })

  it('opens an item by defaultValue, with the size variables on its panel', async () => {
    const { container } = render(() => three({ defaultValue: ['b'] }))
    await settle()
    const [a, b] = triggers(container)
    expect(a.getAttribute('aria-expanded')).toBe('false')
    expect(b.getAttribute('aria-expanded')).toBe('true')
    const panel = panels(container)[0]
    expect(panel.style.getPropertyValue('--accordion-panel-height')).not.toBe('')
    expect(container.querySelector('[data-index="1"]')).not.toBeNull()
  })

  it('takes a generated item value, and an empty id as none', async () => {
    const { container } = render(() => (
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Trigger id="mine">A</Accordion.Trigger>
          <Accordion.Panel id="">PA</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="b">
          <Accordion.Trigger id="">B</Accordion.Trigger>
          <Accordion.Panel>PB</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    await settle()
    const [a, b] = triggers(container)
    expect(a.id).not.toBe('')
    expect(b.id).not.toBe('')
    a.click()
    b.click()
    await settle()
    const [pa] = panels(container)
    expect(pa.id).not.toBe('')
  })

  it('takes render, ref, className and style on the parts, and nativeButton false', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <Accordion.Root
        defaultValue={['a']}
        ref={(element) => (ref = element)}
        className={(state) => `r-${state.orientation}`}
        data-testid="root"
      >
        <Accordion.Item value="a" render={(props) => <section {...props} />}>
          <Accordion.Header render={(props) => <div {...props} />}>
            <Accordion.Trigger
              nativeButton={false}
              render={(props) => <span {...props} />}
              style={(state) => ({ '--open': state.open ? '1' : '0' })}
            >
              A
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>PA</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(ref).toBe(root)
    expect(root.className).toBe('r-vertical')
    expect(container.querySelector('section')).not.toBeNull()
    const trigger = container.querySelector('[aria-expanded]') as HTMLElement
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.getAttribute('role')).toBe('button')
    expect(trigger.style.getPropertyValue('--open')).toBe('1')
  })

  it('accepts orientation and loopFocus without arrow key navigation', async () => {
    const { container } = render(() => three({ orientation: 'horizontal', loopFocus: false }))
    await settle()
    expect(container.firstElementChild?.getAttribute('data-orientation')).toBe('horizontal')
    const [a, b] = triggers(container)
    a.focus()
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(document.activeElement).toBe(a)
    expect(b.getAttribute('tabindex')).not.toBe('-1')
  })
})
